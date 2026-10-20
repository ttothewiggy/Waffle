"use client";
import { useEffect, useRef, useState } from 'react';
import { Mic, Square, X, Download, Info } from 'lucide-react';
import WaffleWave from './WaffleWave';
import { readVocabulary } from '@/lib/preferences/vocabulary';
import { useJournalAccount } from './CloudAccount';
import AiAccess, { useAiAccess } from './AiAccess';
import { aiHeaders } from '@/lib/ai/session';
import { JournalRecorder, type RecordedAudio } from '@/lib/transcription/recorder';
import { MAX_AUDIO_BYTES, MAX_RECORDING_SECONDS } from '@/lib/transcription/limits';
import { recordingDrafts } from '@/lib/transcription/draft';
type Phase = 'loading' | 'idle' | 'starting' | 'recording' | 'recorded' | 'sending' | 'review' | 'adding';
export default function DictationDialog({ date, close, append }: {
  date: string; close: () => void; append: (text: string) => Promise<void>;
}) {
  const { account } = useJournalAccount();
  const access = useAiAccess();
  const key = `${account?.id || 'device'}:${date}`;
  const panel = useRef<HTMLElement>(null), recorder = useRef<JournalRecorder | null>(null);
  const mounted = useRef(true), controller = useRef<AbortController | null>(null);
  const draftId = useRef(''), saving = useRef(Promise.resolve()), discarded = useRef(false), action = useRef(false);
  const autoStarted = useRef(false), autoSend = useRef(false);
  const recoverySaved = useRef(false), added = useRef(false), closing = useRef(false);
  const [levels, setLevels] = useState<number[]>(Array(25).fill(0));
  const [meterAvailable, setMeterAvailable] = useState(true);
  const [phase, setPhase] = useState<Phase>('loading');
  const [audio, setAudio] = useState<Blob | null>(null), [url, setUrl] = useState(''), [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState(''), [awake, setAwake] = useState(false), [supported, setSupported] = useState(false);
  const latest = useRef({ audio, seconds, transcript }); latest.current = { audio, seconds, transcript };
  function persist(value: { audio: Blob; seconds: number; transcript: string }) {
    if (!value.audio.size || discarded.current) return;
    const id = draftId.current;
    saving.current = saving.current.catch(() => {}).then(async () => {
      if (discarded.current) return;
      try { await recordingDrafts.save({ ...value, key, id, at: new Date().toISOString() }); recoverySaved.current = true; if (mounted.current) setStorageError(''); }
      catch { recoverySaved.current = false; if (mounted.current) setStorageError('Could not save a recovery copy. Keep this window open and download the audio before leaving.'); }
    });
  }
  useEffect(() => {
    mounted.current = true;
    setSupported(!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
    void recordingDrafts.read(key).then(draft => {
      if (!mounted.current) return;
      if (draft) {
        autoStarted.current = true;
        recoverySaved.current = true; draftId.current = draft.id; setAudio(draft.audio); setSeconds(draft.seconds); setTranscript(draft.transcript);
        setPhase(draft.transcript ? 'review' : 'recorded');
        setNotice('Recovered your unfinished recording from this device. Play it back before transcribing.');
      } else setPhase('idle');
    }).catch(() => { if (mounted.current) { setStorageError('Recovery storage is unavailable. Keep this window open until you finish.'); setPhase('idle'); } });
    return () => {
      mounted.current = false; void recorder.current?.stop('hidden'); controller.current?.abort();
    };
  }, [key]);
  useEffect(() => {
    if (!audio) { setUrl(''); return; }
    const value = URL.createObjectURL(audio); setUrl(value); return () => URL.revokeObjectURL(value);
  }, [audio]);
  useEffect(() => {
    if (!audio || phase === 'loading' || discarded.current) return;
    const timer = setTimeout(() => persist({ audio, seconds, transcript }), 350);
    return () => clearTimeout(timer);
  }, [audio, transcript, seconds, phase]);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (phase === 'recording' || phase === 'starting' || storageError) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard);
  }, [phase, storageError]);
  // Wait for account verification and recovery lookup; never replace a recovered draft.
  useEffect(() => {
    if (phase === 'idle' && supported && access.allowed && !autoStarted.current && !closing.current) {
      autoStarted.current = true;
      void start();
    }
  }, [phase, supported, access.allowed]);
  useEffect(() => {
    if (phase === 'recorded' && autoSend.current && !closing.current && audio && audio.size <= MAX_AUDIO_BYTES) {
      autoSend.current = false;
      void transcribe();
    }
  }, [phase, audio]);
  async function saveWords(words: string) {
    if (!words.trim()) throw new Error('No speech was found. Your recording is still here; retry or record again.');
    setPhase('adding');
    if (!added.current) { await append(words.trim()); added.current = true; }
    discarded.current = true;
    await saving.current;
    await recordingDrafts.remove(key, draftId.current);
    close();
  }
  async function retrySave() {
    if (action.current) return;
    action.current = true; setError('');
    try { await saveWords(transcript); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save your words. Please retry.'); setPhase('review'); }
    finally { action.current = false; }
  }
  async function start() {
    if (!access.allowed || action.current) return;
    if (audio && !window.confirm('Replace your previous recording? Download it first if you want to keep it.')) return;
    action.current = true; discarded.current = false; draftId.current = crypto.randomUUID();
    recoverySaved.current = false; added.current = false;
    setError(''); setNotice(''); setAwake(false); setLevels(Array(25).fill(0)); setMeterAvailable(true); setPhase('starting');
    const retain = (value: RecordedAudio) => persist({ ...value, transcript: '' });
    const r = new JournalRecorder({
      level: value => { if (mounted.current) { setMeterAvailable(value !== null); if (value !== null) setLevels(old => [...old.slice(1), value]); } },
      tick: value => { if (mounted.current) setSeconds(value); },
      awake: held => { if (mounted.current) setAwake(held); },
      checkpoint: retain,
      ready: value => {
        retain(value);
        if (!mounted.current || discarded.current) return;
        autoSend.current = !closing.current && ['finished', 'limit', 'size'].includes(value.reason);
        latest.current = { audio: value.audio, seconds: value.seconds, transcript: '' };
        setSeconds(value.seconds); setAudio(value.audio); setPhase(value.audio.size ? 'recorded' : 'idle');
        if (!value.audio.size) setError('No audio was captured. Check microphone access and try again.');
        else setNotice(value.reason === 'hidden' ? 'Recording stopped when Waffle left the screen. The captured audio is here—play it back, then transcribe or download it.'
          : value.reason === 'interrupted' ? 'The microphone was interrupted. We kept the audio received so far; check playback before transcribing.'
          : value.reason === 'limit' ? 'Your ten-minute recording is ready.'
          : value.reason === 'size' ? 'This browser reached the audio size limit. Your recording is here; shorter recordings may be needed on this device.' : 'Recording ready.');
      },
    });
    recorder.current = r;
    try { await r.start(); if (mounted.current) { setAudio(null); setTranscript(''); setSeconds(0); setPhase('recording'); } }
    catch (e) {
      if (mounted.current) { setError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Allow microphone access in your browser settings, then try again.' : e instanceof Error ? e.message : 'Could not start recording.'); setPhase(audio ? 'recorded' : 'idle'); }
    } finally { action.current = false; }
  }
  async function transcribe() {
    if (!audio || !access.allowed || audio.size > MAX_AUDIO_BYTES || action.current) return;
    action.current = true; setError(''); setPhase('sending');
    let capturedText = '';
    const c = new AbortController(); controller.current = c;
    const timeout = setTimeout(() => c.abort(), 65000);
    try {
      const form = new FormData(); form.set('audio', audio, audio.type.includes('mp4') ? 'waffle.m4a' : 'waffle.webm');
      form.set('vocabulary', JSON.stringify(readVocabulary(account?.id)));
      const response = await fetch('/api/transcribe', { method: 'POST', headers: await aiHeaders(), body: form, signal: c.signal });
      const result = await response.json().catch(() => ({ error: 'Could not read the transcription response. Your audio is still here.' }));
      if (!response.ok) throw new Error(result.error || 'Transcription failed.');
      if (typeof result.text !== 'string' || !result.text.trim()) throw new Error('No transcript returned.');
      if (c.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      capturedText = result.text;
      if (mounted.current && !closing.current && !c.signal.aborted) {
        setTranscript(result.text); latest.current = { audio, seconds, transcript: result.text };
        persist({ audio, seconds, transcript: result.text });
        await saving.current;
        if (mounted.current && !closing.current) await saveWords(result.text);
      }
    } catch (e) {
      if (mounted.current) { setError(e instanceof Error && e.name !== 'AbortError' ? e.message : 'Transcription timed out or was cancelled. Your recording is saved here; you can retry.'); setPhase(capturedText ? 'review' : 'recorded'); }
    } finally { clearTimeout(timeout); action.current = false; }
  }
  async function dismiss() {
    if (phase === 'adding' || closing.current) return false;
    if (phase === 'recording' && !window.confirm('Stop recording and keep it on this device for later?')) return false;
    closing.current = true;
    controller.current?.abort();
    if (phase === 'starting') { close(); return true; }
    await recorder.current?.stop();
    const value = latest.current;
    if (value.audio) persist({ ...value, audio: value.audio });
    await saving.current;
    if (value.audio && !recoverySaved.current) {
      setError('Your recording could not be saved for later. Download it and discard this copy, or finish transcribing before closing.');
      closing.current = false; return false;
    }
    close(); return true;
  }
  async function discard() {
    if (action.current || !window.confirm('Discard this recording and transcript from this device?')) return;
    action.current = true;
    try {
    discarded.current = true;
    await saving.current; await recordingDrafts.remove(key, draftId.current);
    setAudio(null); setTranscript(''); setNotice(''); setPhase('idle');
    } finally { action.current = false; }
  }
  const status = phase === 'loading' ? 'Getting ready…' : phase === 'recording' ? 'Waffling…'
    : phase === 'starting' ? 'Allow your microphone…' : phase === 'sending' ? 'Putting it into words…'
    : phase === 'adding' ? 'Saving your words…' : phase === 'review' ? 'Ready to save' : audio ? 'Recording kept' : 'Ready when you are';
  return <section ref={panel} className="dictation-dock" aria-label="Voice recording" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); void dismiss(); } }}>
    <div className="dictation-dock-heading">
      <div><strong role="status">{status}</strong><span className="dictation-day">{date}</span></div>
      <span className="dictation-timer" aria-label={`${seconds} seconds recorded`}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      <button className="dictation-icon" onClick={() => void dismiss()} aria-label="Close dictation" title="Close and keep recording for later" disabled={phase === 'adding'}><X size={20} /></button>
    </div>
    <div className="dictation-dock-main">
      <WaffleWave levels={levels} active={phase === 'recording' && meterAvailable} />
      {phase === 'recording' && <button className="dictation-finish" onClick={() => void recorder.current?.stop()}><Square size={16} fill="currentColor" />Stop and add</button>}
      {supported && phase === 'idle' && <button className="dictation-finish" disabled={!access.allowed} onClick={() => void start()}><Mic size={18} />Record</button>}
    </div>
    <AiAccess access={access} close={dismiss} />
    {!supported && phase !== 'loading' && <p role="alert">Recording isn’t supported in this browser.</p>}
    {phase === 'recording' && !awake && <p className="dictation-hint">Keep Waffle on screen while recording.</p>}
    {phase === 'recording' && !meterAvailable && <p className="dictation-hint">Recording is running; the sound display isn’t available.</p>}
    {phase === 'recorded' && <button className="primary" disabled={!access.allowed || !audio?.size || audio.size > MAX_AUDIO_BYTES} onClick={() => void transcribe()}>Transcribe and add to diary</button>}
    {phase === 'review' && <button className="primary" disabled={!transcript.trim()} onClick={() => void retrySave()}>Retry adding to diary</button>}
    {phase === 'sending' && <button className="secondary" onClick={() => controller.current?.abort()}>Cancel transcription</button>}
    {audio && audio.size > MAX_AUDIO_BYTES && <p role="alert" className="dialog-error">Too large to upload. Download your recording below, then try a shorter one.</p>}
    {(phase === 'recorded' || phase === 'review') && url && <details className="dictation-details">
      <summary>Recording & recovery</summary>
      <audio className="recording-player" controls src={url} />
      <div className="dialog-actions"><a className="secondary" href={url} download={`waffle-${date}.${audio?.type.includes('mp4') ? 'm4a' : 'webm'}`}><Download size={16} />Download</a>
      {phase === 'recorded' && <button className="secondary" disabled={!access.allowed} onClick={() => void start()}>Record again</button>}
      <button className="secondary" onClick={() => void discard().catch(() => setError('Could not remove this recording. Please retry.'))}>Discard recording</button></div>
      {notice && <p>{notice}</p>}
    </details>}
    {storageError && <p className="dialog-error" role="alert">{storageError}</p>}
    {error && <p className="dialog-error" role="alert">{error}</p>}
    <div className="dictation-footer"><span>Stop → transcribe → saved</span><details className="dictation-info"><summary aria-label="About recording"><Info size={16} /></summary>
      <p>Up to {MAX_RECORDING_SECONDS / 60} minutes. Stop sends audio and your saved personal words to OpenAI, then adds text to this day. Closing keeps unfinished audio on this device. Recovery audio isn’t synced.</p>
    </details></div>
  </section>;
}
