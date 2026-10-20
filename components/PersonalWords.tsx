"use client";
import { useEffect, useState } from 'react';
import { readVocabulary, saveVocabulary, MAX_PERSONAL_WORDS, type PersonalWord } from '@/lib/preferences/vocabulary';
export default function PersonalWords({ accountId }: { accountId?: string }) {
  const [words, setWords] = useState<PersonalWord[]>([]);
  const [ready, setReady] = useState(false), [message, setMessage] = useState('');
  useEffect(() => {
    try { setWords(readVocabulary(accountId)); }
    catch { setMessage('Could not load personal words. Saving a new list will replace the unreadable copy.'); }
    setReady(true);
  }, [accountId]);
  function change(index: number, field: keyof PersonalWord, value: string) {
    setWords(current => current.map((word, i) => i === index ? { ...word, [field]: value } : word)); setMessage('Unsaved changes');
  }
  return <section className="personal-words">
    <h2>Personal words</h2>
    <p>Help Waffle recognise your people and places. Context helps it tell a name from an everyday word.</p>
    <p className="personal-words-note">Saved for this account on this device only—not synced or included in journal backups. Your saved list is sent to OpenAI with dictation and polishing requests. These are hints, not guaranteed corrections.</p>
    {words.map((word, i) => <fieldset key={i}>
      <legend>Word {i + 1}</legend>
      <label>Correct spelling<input value={word.name} maxLength={80} placeholder="Elodie" onChange={e => change(i, 'name', e.target.value)} /></label>
      <label>Often heard as<input value={word.heard} maxLength={100} placeholder="Melody" onChange={e => change(i, 'heard', e.target.value)} /></label>
      <label>Context<input value={word.context} maxLength={160} placeholder="My daughter; not a musical melody" onChange={e => change(i, 'context', e.target.value)} /></label>
      <button className="secondary" onClick={() => { setWords(words.filter((_, n) => n !== i)); setMessage('Unsaved changes'); }}>Remove word {i + 1}</button>
    </fieldset>)}
    <div className="dialog-actions">
      <button className="secondary" disabled={!ready || words.length >= MAX_PERSONAL_WORDS} onClick={() => { setWords([...words, { name: '', heard: '', context: '' }]); setMessage('Unsaved changes'); }}>Add a word</button>
      <button className="primary" disabled={!ready} onClick={() => {
        try { saveVocabulary(accountId, words); setMessage('Personal words saved on this device.'); }
        catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save personal words.'); }
      }}>Save personal words</button>
    </div>
    <p role="status">{message}</p>
  </section>;
}
