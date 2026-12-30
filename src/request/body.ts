import { enabledPairs } from "./kv";
import type { HeaderPair, HttpBodyMode, HttpDraft } from "./types";

export function encodeUrlencoded(draft: HttpDraft): string {
  return enabledPairs(draft.urlencoded)
    .map(
      (pair) =>
        `${encodeURIComponent(pair.name)}=${encodeURIComponent(pair.value)}`,
    )
    .join("&");
}

export function formParts(draft: HttpDraft): HeaderPair[] {
  return enabledPairs(draft.form);
}

export function hasHeader(headers: HeaderPair[], name: string): boolean {
  const needle = name.toLowerCase();
  return headers.some((item) => item.name.toLowerCase() === needle);
}

export function contentTypeForBody(mode: HttpBodyMode): string | null {
  if (mode === "json") return "application/json";
  if (mode === "text") return "text/plain";
  if (mode === "urlencoded") return "application/x-www-form-urlencoded";
  return null;
}

export function requestBodyText(draft: HttpDraft): string | null {
  if (draft.bodyMode === "none" || draft.bodyMode === "form") return null;
  if (draft.bodyMode === "urlencoded") {
    const encoded = encodeUrlencoded(draft);
    return encoded || null;
  }
  return draft.body ? draft.body : null;
}

export function validateHttpBody(draft: HttpDraft): string | null {
  if (draft.bodyMode === "json" && draft.body.trim()) {
    try {
      JSON.parse(draft.body);
    } catch {
      return "Enter valid JSON.";
    }
  }
  return null;
}

export function withBodyContentType(
  headers: HeaderPair[],
  mode: HttpBodyMode,
): HeaderPair[] {
  const contentType = contentTypeForBody(mode);
  if (!contentType || hasHeader(headers, "content-type")) return headers;
  if (mode === "json" || mode === "text" || mode === "urlencoded") {
    return [...headers, { name: "Content-Type", value: contentType }];
  }
  return headers;
}
