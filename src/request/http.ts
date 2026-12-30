import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "@/lib/utils";
import { applyHttpAuth } from "./auth";
import {
  formParts,
  requestBodyText,
  validateHttpBody,
  withBodyContentType,
} from "./body";
import { cookieHeaderForUrl } from "./cookies";
import { enabledPairs } from "./kv";
import { normalizeTimeoutMs } from "./store";
import type { HttpDraft, HttpResponse } from "./types";
import { applyQueryParams, isHttpUrl } from "./url";

export function validateHttpDraft(draft: HttpDraft): string | null {
  if (!draft.url.trim()) return "Enter a request URL.";
  const composed = composeHttpUrl(draft);
  if (!composed) return "Enter a valid URL.";
  if (!isHttpUrl(composed)) return "URL must start with http:// or https://.";
  return validateHttpBody(draft);
}

export function composeHttpUrl(draft: HttpDraft): string | null {
  try {
    const authed = applyHttpAuth(draft);
    return applyQueryParams(draft.url, authed.params);
  } catch {
    return null;
  }
}

export function requestHeaders(draft: HttpDraft) {
  const authed = applyHttpAuth(draft);
  const headers = withBodyContentType(
    enabledPairs(authed.headers),
    draft.bodyMode,
  );
  if (draft.settings.sendCookies) {
    const cookie = cookieHeaderForUrl(composeHttpUrl(draft) ?? draft.url);
    if (cookie && !headers.some((item) => item.name.toLowerCase() === "cookie")) {
      headers.push({ name: "Cookie", value: cookie });
    }
  }
  return headers;
}

function abortError() {
  return new DOMException("Request cancelled.", "AbortError");
}

async function sendWithFetch(
  draft: HttpDraft,
  signal?: AbortSignal,
): Promise<HttpResponse> {
  const url = composeHttpUrl(draft);
  if (!url) throw new Error("Enter a valid URL.");
  const headers = requestHeaders(draft);
  const started = performance.now();
  const timeout = AbortSignal.timeout(normalizeTimeoutMs(draft.settings.timeoutMs));
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let body: BodyInit | undefined;
  if (draft.bodyMode === "form") {
    const form = new FormData();
    for (const part of formParts(draft)) form.append(part.name, part.value);
    body = form;
  } else {
    body = requestBodyText(draft) ?? undefined;
  }

  const response = await fetch(url, {
    method: draft.method,
    headers:
      draft.bodyMode === "form"
        ? Object.fromEntries(
            headers
              .filter((item) => item.name.toLowerCase() !== "content-type")
              .map((item) => [item.name, item.value]),
          )
        : Object.fromEntries(headers.map((item) => [item.name, item.value])),
    body,
    redirect: draft.settings.followRedirects ? "follow" : "manual",
    signal: combined,
  });
  if (!draft.settings.followRedirects && (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400))) {
    const text = response.type === "opaqueredirect" ? "" : await response.text();
    return {
      status: response.status || 302,
      statusText: response.statusText || "Redirect",
      headers: [...response.headers.entries()].map(([name, value]) => ({
        name,
        value,
      })),
      body: text,
      durationMs: Math.round(performance.now() - started),
      sizeBytes: new TextEncoder().encode(text).length,
      truncated: false,
    };
  }
  const text = await response.text();
  return {
    status: response.status,
    statusText: response.statusText,
    headers: [...response.headers.entries()].map(([name, value]) => ({
      name,
      value,
    })),
    body: text,
    durationMs: Math.round(performance.now() - started),
    sizeBytes: new TextEncoder().encode(text).length,
    truncated: false,
  };
}

export async function sendHttpRequest(
  draft: HttpDraft,
  options?: { id?: string; signal?: AbortSignal },
): Promise<HttpResponse> {
  const error = validateHttpDraft(draft);
  if (error) throw new Error(error);

  if (options?.signal?.aborted) throw abortError();

  if (isTauriRuntime()) {
    return invoke<HttpResponse>("http_request", {
      payload: {
        id: options?.id ?? null,
        method: draft.method,
        url: composeHttpUrl(draft),
        headers: requestHeaders(draft),
        body: requestBodyText(draft),
        bodyMode: draft.bodyMode,
        multipart: draft.bodyMode === "form" ? formParts(draft) : null,
        timeoutMs: normalizeTimeoutMs(draft.settings.timeoutMs),
        followRedirects: draft.settings.followRedirects,
        validateSsl: draft.settings.validateSsl,
      },
    });
  }

  try {
    return await sendWithFetch(draft, options?.signal);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request cancelled.");
    }
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error("Request timed out.");
    }
    throw err;
  }
}

export async function cancelHttpRequest(id: string) {
  if (isTauriRuntime()) {
    await invoke("http_cancel", { id });
  }
}
