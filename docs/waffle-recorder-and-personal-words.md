# Waffle recorder and personal words

## Recorder

The recorder is a compact, non-modal dock. The journal stays visible. Two warm rails and 25 vertical ribs display recent microphone RMS volume sampled locally every 100 ms. Audio is never played back through the analyser. Reduced-motion preferences show a static waffle weave instead. If Web Audio is unavailable, recording can continue with a clear unavailable-meter note. The analyser and its timer are closed on stop, interruption, failure or unmount through the recorder lifecycle.

The ordinary path shows recording status, day, timer, Stop and add, close, and a short information disclosure. Recovery playback/download/discard live in a disclosure shown only for unfinished audio. Existing automatic start, transcript append, failure retry, account checks and audio recovery remain. Closing keeps recovery and does not transcribe. Account changes remount the recorder so one account's live state is not shown in another.

## Personal words

Settings → Personal words accepts up to 20 preferred spellings, optional common mishearings and short context. Example entries (not prepopulated): Fonchi / Chonchi / my wife; Elodie / Melody / my daughter, not music.

Lists are stored in this browser under separate account keys; they are not synced between devices or included in journal backups. They persist after sign-out on this trusted device, like recording drafts. Users can remove all entries and save to clear the list. No database migration or environment setting is needed.

Saved words are sent to OpenAI with each transcription/polishing request. Transcription uses its prompt field; polishing supplies reference data separately from the journal. Server-side validation bounds count and field lengths. Reference text is treated as data, not instructions. Neither path performs blind replacements. Hints explicitly preserve ordinary word meanings and leave ambiguous references unchanged. Model adherence is probabilistic; check real examples such as 'Elodie enjoyed the melody' before trusting a name correction.

The four polishing strengths are unchanged. Existing original-version review/restore remains available. The transcription model remains gpt-4o-mini-transcribe. ChatGPT's public Dictation FAQ does not identify its precise backend model, so this update does not claim parity with paid ChatGPT dictation.

## Validation / device checks

Automated checks cover account-scoped keys, vocabulary bounds, both provider request shapes, unchanged ordinary text handling, RMS measurements, audio-context cleanup and the existing direct-dictation recovery flow. Provider calls and microphone hardware are mocked; they do not demonstrate actual name-recognition accuracy. Test on a phone: quiet/loud speech, reduced motion, microphone permission, stop and append, screen lock, recovery, and the name/music examples. Browser visual preview could not be launched in this task's restricted environment; check the dock at phone and desktop widths locally.

Sources: https://developers.openai.com/api/docs/guides/speech-to-text and https://help.openai.com/en/articles/12168547-voice-dictation-faq.
