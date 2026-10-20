"use client";
import { useEffect, useRef, useState } from "react";
import AiAccess, { useAiAccess } from "./AiAccess";
import { aiHeaders } from "@/lib/ai/session";
import { editingModes, type EditingMode } from "@/lib/ai/prompts";
import { useJournalAccount } from "./CloudAccount";
import { readVocabulary } from "@/lib/preferences/vocabulary";
import { X } from "lucide-react";
export default function AiDialog({
  text,
  close,
  apply,
}: {
  text: string;
  close: () => void;
  apply: (text: string) => Promise<void>;
}) {
  const access = useAiAccess();
  const { account } = useJournalAccount();
  const dialog = useRef<HTMLDialogElement>(null),
    request = useRef<AbortController | null>(null);
  const [wordCount, setWordCount] = useState<number | null>(null);
  const [wordNotice, setWordNotice] = useState("");
  const [mode, setMode] = useState<EditingMode>("spellcheck"),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    try { setWordCount(readVocabulary(account?.id).length); }
    catch { setWordNotice('Could not read Personal words. Check and save the list in Settings on this device.'); }
    return () => request.current?.abort();
  }, []);
  function dismiss() {
    if (busy && draft) return;
    if (
      draft &&
      !window.confirm("Discard this draft? Your original stays unchanged.")
    )
      return;
    request.current?.abort();
    close();
  }
  async function generate() {
    if (!access.allowed) return;
    setBusy(true);
    setError("");
    setWordNotice("");
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 65000);
    try {
      const vocabulary = readVocabulary(account?.id);
      setWordCount(vocabulary.length);
      const response = await fetch("/api/rewrite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await aiHeaders()),
        },
        body: JSON.stringify({ text, mode, vocabulary }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Could not create a draft.");
      if (typeof result.text !== "string")
        throw new Error("No draft returned.");
      setDraft(result.text);
      if (vocabulary.length && result.personalWordsUsed !== vocabulary.length)
        setWordNotice('This server did not confirm your Personal words. Update the deployment before relying on name corrections. Your draft is still available to review.');
      else if (vocabulary.length)
        setWordNotice(`The server included ${result.personalWordsUsed} personal word${result.personalWordsUsed === 1 ? '' : 's'} as spelling references. Check the names before applying.`);
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "AbortError"
          ? e.message
          : "The request timed out or was cancelled. Your original is unchanged.",
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="journal-dialog ai-dialog"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <button
        className="dialog-close"
        onClick={dismiss}
        aria-label="Close AI editing"
      >
        <X />
      </button>
      <div className="eyebrow">STILL YOUR WORDS</div>
      <h2>A little polish.</h2>
      <p>
        Choose how much help you’d like. Creating a draft sends this day’s text
        to OpenAI. Photos and other days stay here. Your original is kept when
        you apply a draft, including its formatting. The new draft starts as
        plain text; you can format it afterwards.
      </p>
      <p className="dialog-note" role="status">
        {wordCount === null ? 'Checking Personal words…' : wordCount === 0
          ? 'No saved Personal words on this device for this account. Add them in Settings and choose Save personal words before polishing.'
          : `Using ${wordCount} saved personal word${wordCount === 1 ? '' : 's'} from this device.`}
      </p>
      {wordNotice && <p className="dialog-note" role="status">{wordNotice}</p>}
      {!draft ? (
        <>
          <label className="ai-field">
            Editing style
            <select
              value={mode}
              disabled={busy}
              onChange={(e) => setMode(e.target.value as EditingMode)}
            >
              {Object.entries(editingModes).map(([id, option]) =>
                <option key={id} value={id}>{option.label}</option>)}
            </select>
          </label>
          <p>{editingModes[mode].description}</p>
          <AiAccess access={access} close={close} />
          <p>{text.length.toLocaleString()} / 20,000 characters</p>
          <button
            className="primary"
            disabled={busy || !access.allowed || text.length > 20000}
            onClick={() => void generate()}
          >
            {busy ? "Polishing your words…" : "Create a draft"}
          </button>
        </>
      ) : (
        <>
          <details>
            <summary>Read the original</summary>
            <p className="original-text">{text}</p>
          </details>
          <label className="ai-field">
            Review and edit your draft
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={busy}
            />
          </label>
          <p>
            Check the details before applying. Your photos and captions stay at
            the end of the entry.
          </p>
          <div className="dialog-actions">
            <button className="secondary" disabled={busy} onClick={dismiss}>
              Keep original
            </button>
            <button
              className="primary"
              disabled={busy || !draft.trim()}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await apply(draft);
                  close();
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Could not save this draft. It is still here; retry.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Use this version
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="photo-error">
          {error}
        </p>
      )}
    </dialog>
  );
}
