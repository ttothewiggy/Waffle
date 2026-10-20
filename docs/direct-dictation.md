# Editing and dictation update — 21 October 2026

Four strengths: Spell check (only spelling and paragraph breaks); Clean up dictation (also removes accidental stutters, repeated starts and meaningless fillers); Improve flow (light phrasing/grammar changes); Rewrite (a full retelling preserving all meaningful details). Deliberate repetition, dialect, names, feelings and uncertainty are protected. All modes keep the existing draft review and original-version retention. Prompt instructions guide a generative model, so exact adherence still needs testing with representative writing; automated tests do not prove model output quality.

Labels, descriptions and prompt parameters live in `lib/ai/prompts.ts`; the server adds the common preservation rules before each mode instruction. Existing tidy/flow/rewrite identifiers remain accepted for older clients.

Dictation now opens and starts automatically once access and recovery checks complete. Browser microphone permission may still be required. Stop (or the normal time limit) transcribes and appends below the existing writing, then closes. This sends audio to OpenAI automatically; the recorder explains this. No AI polish is automatically applied.

Interrupted and recovered recordings require an explicit retry instead of silently sending. Failed transcription keeps audio; a failed diary save keeps the transcript and offers a save retry without another transcription. Closing during recording stops and saves recovery without sending. A browser that refuses automatic microphone startup still offers Start recording. The ten-minute/size guards and local recovery stay in place.

Test on a phone: first-use microphone permission, second recording, stop and append, cancelled recording, screen lock, interrupted internet and reopening a draft. Real microphone/paid provider tests have not been run. No new settings, packages or database migrations are needed. Deploy client and server together and update installed PWAs.
