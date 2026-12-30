import { DEFAULT_HTTP_AUTH, normalizeHttpAuth } from "./auth";
import { createKvRow, ensureTrailingKvRow } from "./kv";
import type {
  AppView,
  HttpBodyMode,
  HttpDraft,
  HttpSettings,
  SocketDraft,
  SocketMessageMode,
} from "./types";
import { HTTP_BODY_MODES, HTTP_METHODS } from "./types";

const HTTP_KEY = "foxman-http-draft";
const SOCKET_KEY = "foxman-socket-draft";
const VIEW_KEY = "foxman-app-view";
const SCRATCH_ENV_KEY = "foxman-scratch-env-project";

export const DEFAULT_HTTP_SETTINGS: HttpSettings = {
  timeoutMs: 30_000,
  followRedirects: true,
  validateSsl: true,
  sendCookies: true,
};

export const DEFAULT_HTTP_DRAFT: HttpDraft = {
  method: "GET",
  url: "http://localhost:4545/",
  params: [createKvRow({ id: "param-empty" })],
  headers: [
    createKvRow({
      id: "header-accept",
      key: "Accept",
      value: "application/json",
    }),
    createKvRow({ id: "header-empty" }),
  ],
  bodyMode: "none",
  body: "",
  urlencoded: [createKvRow({ id: "urlencoded-empty" })],
  form: [createKvRow({ id: "form-empty" })],
  auth: { ...DEFAULT_HTTP_AUTH },
  settings: { ...DEFAULT_HTTP_SETTINGS },
};

export const DEFAULT_SOCKET_DRAFT: SocketDraft = {
  url: "ws://localhost:4545/",
  params: [createKvRow({ id: "ws-param-empty" })],
  headers: [createKvRow({ id: "ws-header-empty" })],
  message: "",
  messageMode: "text",
  subprotocols: "",
};

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function loadKv(rows: unknown, fallback: HttpDraft["params"]) {
  return ensureTrailingKvRow(
    Array.isArray(rows) && rows.length ? (rows as HttpDraft["params"]) : fallback,
  );
}

function loadBodyMode(value: unknown): HttpBodyMode {
  return HTTP_BODY_MODES.includes(value as HttpBodyMode)
    ? (value as HttpBodyMode)
    : "none";
}

export function normalizeTimeoutMs(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return DEFAULT_HTTP_SETTINGS.timeoutMs;
  return Math.min(300_000, Math.max(1, Math.round(parsed)));
}

export function normalizeHttpSettings(
  value: Partial<HttpSettings> | undefined,
): HttpSettings {
  return {
    timeoutMs: normalizeTimeoutMs(value?.timeoutMs ?? DEFAULT_HTTP_SETTINGS.timeoutMs),
    followRedirects: value?.followRedirects !== false,
    validateSsl: value?.validateSsl !== false,
    sendCookies: value?.sendCookies !== false,
  };
}

export function normalizeHttpDraft(stored: unknown): HttpDraft {
  if (!stored || typeof stored !== "object") {
    return structuredClone(DEFAULT_HTTP_DRAFT);
  }
  const value = stored as Partial<HttpDraft>;
  const method = HTTP_METHODS.includes(value.method as HttpDraft["method"])
    ? (value.method as HttpDraft["method"])
    : DEFAULT_HTTP_DRAFT.method;
  return {
    method,
    url: typeof value.url === "string" ? value.url : DEFAULT_HTTP_DRAFT.url,
    params: loadKv(value.params, DEFAULT_HTTP_DRAFT.params),
    headers: loadKv(value.headers, DEFAULT_HTTP_DRAFT.headers),
    bodyMode: loadBodyMode(value.bodyMode),
    body: typeof value.body === "string" ? value.body : "",
    urlencoded: loadKv(value.urlencoded, DEFAULT_HTTP_DRAFT.urlencoded),
    form: loadKv(value.form, DEFAULT_HTTP_DRAFT.form),
    auth: normalizeHttpAuth(value.auth),
    settings: normalizeHttpSettings(value.settings),
  };
}

export function loadHttpDraft(): HttpDraft {
  return normalizeHttpDraft(readJson<Partial<HttpDraft>>(HTTP_KEY));
}

export function saveHttpDraft(draft: HttpDraft) {
  localStorage.setItem(HTTP_KEY, JSON.stringify(draft));
}

function loadMessageMode(value: unknown): SocketMessageMode {
  return value === "json" ? "json" : "text";
}

export function normalizeSocketDraft(stored: unknown): SocketDraft {
  if (!stored || typeof stored !== "object") {
    return structuredClone(DEFAULT_SOCKET_DRAFT);
  }
  const value = stored as Partial<SocketDraft>;
  return {
    url: typeof value.url === "string" ? value.url : DEFAULT_SOCKET_DRAFT.url,
    params: loadKv(value.params, DEFAULT_SOCKET_DRAFT.params),
    headers: loadKv(value.headers, DEFAULT_SOCKET_DRAFT.headers),
    message: typeof value.message === "string" ? value.message : "",
    messageMode: loadMessageMode(value.messageMode),
    subprotocols:
      typeof value.subprotocols === "string" ? value.subprotocols : "",
  };
}

export function loadSocketDraft(): SocketDraft {
  return normalizeSocketDraft(readJson<Partial<SocketDraft>>(SOCKET_KEY));
}

export function saveSocketDraft(draft: SocketDraft) {
  localStorage.setItem(SOCKET_KEY, JSON.stringify(draft));
}

export function loadAppView(): AppView {
  const stored = localStorage.getItem(VIEW_KEY);
  return stored === "http" || stored === "socket" || stored === "mock"
    ? stored
    : "projects";
}

export function saveAppView(view: AppView) {
  localStorage.setItem(VIEW_KEY, view);
}

export function loadScratchEnvProjectId(): string | null {
  const stored = localStorage.getItem(SCRATCH_ENV_KEY);
  return stored && stored.trim() ? stored : null;
}

export function saveScratchEnvProjectId(id: string | null) {
  if (!id) localStorage.removeItem(SCRATCH_ENV_KEY);
  else localStorage.setItem(SCRATCH_ENV_KEY, id);
}

export function parseSubprotocols(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
