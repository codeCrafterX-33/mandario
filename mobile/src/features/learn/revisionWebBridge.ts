// The reader is inline, not a signed-in webpage. Only the public illustration
// origin is shared; API requests and the account session stay in native.
export const REVISION_DOCUMENT_ORIGIN = "https://mandario-revision.invalid";

export function isRevisionDocument(url: string) {
  return url === "about:blank" || url === REVISION_DOCUMENT_ORIGIN || url === REVISION_DOCUMENT_ORIGIN + "/";
}

export function publicRevisionAssetOrigin(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /^[a-z0-9.-]+$/i.test(parsed.hostname) && !parsed.username && !parsed.password ? parsed.origin : null;
  } catch { return null; }
}

export function buildRevisionMount(payload: object) {
  const literal = JSON.stringify(payload).replace(/[<\u2028\u2029]/g, c =>
    c === "<" ? "\\u003c" : c === "\u2028" ? "\\u2028" : "\\u2029");
  return `window.MandarioRevision.mount(${literal});true;`;
}

export type IncomingRevisionMessage =
  | { type: "ready" | "back" | "practice" | "notes" | "error" }
  | { type: "reading"; active: boolean }
  | { type: "bookmark"; value: string | null }
  | { type: "speak"; text: string };

const standalone = new Set(["ready", "back", "practice", "notes", "error"]);

export function decodeRevisionMessage(source: string): IncomingRevisionMessage | null {
  if (source.length > 4096) return null;
  try {
    const value: unknown = JSON.parse(source);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const data = value as Record<string, unknown>;
    const keys = Object.keys(data);
    if (keys.length === 1 && typeof data.type === "string" && standalone.has(data.type)) {
      return { type: data.type as "ready" | "back" | "practice" | "notes" | "error" };
    }
    if (data.type === "reading" && keys.length === 2 && typeof data.active === "boolean") {
      return { type: "reading", active: data.active };
    }
    if (data.type === "bookmark" && keys.length === 2) {
      if (data.value === null) return { type: "bookmark", value: null };
      if (typeof data.value === "string" && /^web:\d{1,7}(?:\.\d{1,18})?$/.test(data.value)) {
        return { type: "bookmark", value: data.value };
      }
    }
    if (data.type === "speak" && keys.length === 2 && typeof data.text === "string") {
      const text = data.text.trim();
      if (text && text.length <= 512) return { type: "speak", text };
    }
  } catch { /* The document bridge never treats unknown messages as actions. */ }
  return null;
}
