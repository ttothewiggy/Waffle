# Waffle

A mobile-first journal built with Next.js, React and TypeScript, with device-local writing and optional Supabase account sync.

## Your editable project

This copy lives at `/Users/alexevans/Projects/Waffle`. Open this folder in your editor. Work here going forward; the original copy in the ChatGPT project directory is separate and will not automatically receive edits. Git history is preserved.

## Run

Node 20.9+; `npm ci`, then `npm run dev`. Open the Local URL printed in the terminal (http://localhost:3001). The development server uses polling to avoid macOS file-watcher limits. For a production preview, run `npm run build` then `npm start`. `npm run build` produces a Next.js server deployment plus a generated offline worker. Vercel must use the Next.js preset and its default output directory, not `out/`. `npm test` checks persistence; `npm run typecheck` checks types.

## Phone / PWA

Open the deployed HTTPS URL in Android Chrome and use Install app / Add to Home screen. Once the initial page and offline cache have loaded, the app shell can open offline. A development LAN HTTP URL does not support service workers or full PWA installation. Authentication on private hosting may require connectivity before reaching the app on a fresh device.

## Data

Text and photo Blobs are stored together in IndexedDB on this browser origin. Save feedback follows transaction completion. Wait for “Saved on this device” before closing. Device-only entries are not encrypted or synced. Account sync is available after the Supabase setup below; it is not end-to-end encrypted. Backups are manual: use Backup & restore under Your journal. Browser storage can be cleared or evicted. Private browsing may not retain entries. Keep an exported backup of valuable memories. Multiple simultaneous editing tabs are not supported (last write wins).

See docs/v0.1.md for scope, model, visual direction and module boundaries. See docs/v0.2.md for backup/restore and dedicated transcription setup. Accounts and cloud sync are implemented for private testing; see [cloud setup](docs/cloud-sync.md). Billing, end-to-end encryption and PDF export are not implemented.

## After moving or renaming the folder

Stop the development server before moving the project. If it was moved while running, stop it and remove the generated `.next` directory, then run `npm run dev` from the new folder. This rebuilds cached absolute paths; journal data in the browser is unaffected. Development uses port 3001. Run only one development server for this project.

## Dictation setup

See [account AI and recording setup](docs/account-ai-and-recording.md). Keep the server-only `OPENAI_API_KEY` and existing Supabase settings, then redeploy. All signed-in users with confirmed emails can transcribe without typing a private code. Recordings target ten minutes, keep a size guard and request a screen wake lock; unfinished audio is recoverable on the same device. Live transcription needs an internet connection.

## Everyday journal controls

Export & backup now has its own navigation item. Delete day moves an entry and its photos to Recently deleted, where you can restore it even after reopening; backups include active days only. Use the arrows beneath photos to reorder them. A− / A+ adjusts writing size and remembers the preference on this browser. The full product direction is in [the roadmap](docs/roadmap.md).

### Inline writing, book pages and AI polish

The **Write** view is one continuous text editor, followed by photos with optional captions (up to 500 characters). **Book** has editable text pages and photo pages at the end. Text saves while typing; page boundaries stay steady while focused and reflow when you leave the field. Page count responds to screen width and writing size. PDF export is still planned.

**Polish with AI** offers Spell check, Clean up dictation, Improve flow and Rewrite. All four add paragraphs; the first two preserve wording closely. Prompts and option descriptions are in `lib/ai/prompts.ts`. Use your confirmed, signed-in account, as for dictation. Review the draft before applying; **Before AI editing** below the document lets you inspect/restore saved originals. The existing `OPENAI_API_KEY` powers both routes; No user-ID approval list is needed; future confirmed accounts can use AI automatically. No new OpenAI key is required. Restart the local server after changing environment variables; redeploy Vercel after pushing these changes. Only the selected day's text is sent for polishing, and only on request. No live journal content is used by automated tests.

Backups include inline layouts and original versions (format v2); older v1 backups remain importable.

### September 2026 interface refinement

The home screen is a journal overview with short previews, photo thumbnails and a calendar. Open a day for a full-screen entry; its small menu contains existing tools, previous versions and reading options. Prose defaults to 16px. Settings holds text-size and whole-diary options. Export permanently exposes JSON backup/restore; PDF export remains planned. Dated entries use URL fragments so reload and browser-back navigation retain context. Storage and backup formats are unchanged.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` before publishing. Lint tooling requires Node 20.19+, 22.13+, or 24+.

The final visual pass restores a walnut shell, responsive parchment frame and corner bookmark. Bottom navigation stays visible in entries; Dictate and Add photos are both available below the content. Text size can be set from 8px to 22px in the existing reading controls (16px default). Supporting browsers resize content around the keyboard.

## Account sync

See [Supabase setup and private-test checklist](docs/cloud-sync.md). Run the checked-in SQL migration, configure authentication URLs/email delivery and add the public environment variables before deploying. Account journals have separate device caches; copying an old journal into an account is explicit. Conflict resolution preserves both versions until the user chooses. Milestone 4 privacy hardening is not complete; the setup guide lists remaining work.

## Signup notifications

Optional owner alerts via Resend are available. Follow [signup notification setup](docs/signup-notifications.md) to deploy and activate the Supabase background job.

Dictation starts when opened after account/recovery checks. Stop transcribes and appends directly to the diary. See [direct dictation and editing modes](docs/direct-dictation.md) for recovery behaviour and testing.

The compact [waffle recorder and Personal words](docs/waffle-recorder-and-personal-words.md) add live microphone feedback and contextual spelling hints. Personal word lists are device-local and sent with AI requests.
