import { validateVocabulary } from "../preferences/vocabulary";
import { editingModes as modes, polishingInstructions } from "./prompts";
import { authorizeAi, type AiEnvironment } from "./access";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const MAX_TEXT = 20000;
export async function rewriteRequest(
  request: Request,
  env: AiEnvironment,
  fetcher: typeof fetch = fetch,
  authFetcher: typeof fetch = fetch,
) {
  const denied = await authorizeAi(request, env, authFetcher);
  if (denied) return denied;
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "Expected journal text." }, 415);
  let body;
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "No text received." }, 400);
    let size = 0;
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 160000) {
        await reader.cancel();
        return json({ error: "This entry is too long for AI editing." }, 413);
      }
      chunks.push(new Uint8Array(value));
    }
    body = JSON.parse(await new Blob(chunks).text());
  } catch {
    return json({ error: "Could not read this request." }, 400);
  }
  if (
    !body ||
    typeof body.text !== "string" ||
    !body.text.trim() ||
    body.text.length > MAX_TEXT ||
    !Object.hasOwn(modes, body.mode)
  )
    return json(
      { error: "Choose an editing style and an entry of 1–20,000 characters." },
      400,
    );
  let words;
  try { words = validateVocabulary(body.vocabulary); }
  catch { return json({ error: 'Personal words are invalid. Check them in Settings.' }, 400); }
  try {
    const response = await fetcher("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        store: false,
        max_output_tokens: 12000,
        instructions: polishingInstructions(body.mode as keyof typeof modes, words.length > 0),
        input: words.length ? JSON.stringify({ journal: body.text, personalVocabulary: words }) : body.text,
      }),
    });
    if (!response.ok)
      return json(
        {
          error:
            response.status === 429
              ? "The AI service is busy or its quota is exhausted. Try again later."
              : "AI editing failed. Your original is unchanged; try again.",
        },
        502,
      );
    const result = await response.json();
    if (result.status !== "completed" || !Array.isArray(result.output))
      return json(
        { error: "The draft was incomplete. Your original is unchanged." },
        502,
      );
    const text = result.output
      .filter((item: { type: string }) => item.type === "message")
      .flatMap(
        (item: { content?: { type: string; text?: string }[] }) =>
          item.content || [],
      )
      .filter(
        (item: { type: string; text?: string }) =>
          item.type === "output_text" && typeof item.text === "string",
      )
      .map((item: { text: string }) => item.text)
      .join("\n")
      .trim();
    if (!text || text.length > 60000)
      return json(
        { error: "No usable draft returned. Your original is unchanged." },
        502,
      );
    return json({ text, personalWordsUsed: words.length });
  } catch {
    return json(
      {
        error:
          "Could not reach AI editing. Your original is unchanged; try again.",
      },
      502,
    );
  }
}
