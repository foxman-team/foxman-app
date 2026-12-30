import { createKvRow } from "./kv";
import type { HttpAuth, HttpDraft, KvRow } from "./types";

export const DEFAULT_HTTP_AUTH: HttpAuth = {
  type: "none",
  token: "",
  username: "",
  password: "",
  apiKeyName: "X-API-Key",
  apiKeyValue: "",
  apiKeyIn: "header",
};

export function normalizeHttpAuth(value: Partial<HttpAuth> | undefined): HttpAuth {
  const type =
    value?.type === "bearer" ||
    value?.type === "basic" ||
    value?.type === "apikey"
      ? value.type
      : "none";
  return {
    type,
    token: typeof value?.token === "string" ? value.token : "",
    username: typeof value?.username === "string" ? value.username : "",
    password: typeof value?.password === "string" ? value.password : "",
    apiKeyName:
      typeof value?.apiKeyName === "string" && value.apiKeyName.trim()
        ? value.apiKeyName
        : DEFAULT_HTTP_AUTH.apiKeyName,
    apiKeyValue: typeof value?.apiKeyValue === "string" ? value.apiKeyValue : "",
    apiKeyIn: value?.apiKeyIn === "query" ? "query" : "header",
  };
}

export function encodeBasicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function hasHeader(rows: KvRow[], name: string): boolean {
  const needle = name.toLowerCase();
  return rows.some((row) => row.enabled && row.key.trim().toLowerCase() === needle);
}

function hasParam(rows: KvRow[], name: string): boolean {
  return rows.some((row) => row.enabled && row.key.trim() === name);
}

function upsertHeader(rows: KvRow[], name: string, value: string): KvRow[] {
  if (hasHeader(rows, name)) return rows;
  const next = rows.filter((row) => row.key.trim() || row.value.trim());
  return [...next, createKvRow({ key: name, value }), createKvRow()];
}

function upsertParam(rows: KvRow[], name: string, value: string): KvRow[] {
  if (hasParam(rows, name)) return rows;
  const next = rows.filter((row) => row.key.trim() || row.value.trim());
  return [...next, createKvRow({ key: name, value }), createKvRow()];
}

/** Apply auth onto a copy of headers/params. Explicit user rows win. */
export function applyHttpAuth(draft: HttpDraft): {
  headers: KvRow[];
  params: KvRow[];
} {
  const auth = draft.auth;
  let headers = draft.headers;
  let params = draft.params;

  if (auth.type === "bearer" && auth.token.trim()) {
    headers = upsertHeader(headers, "Authorization", `Bearer ${auth.token.trim()}`);
  } else if (auth.type === "basic" && (auth.username || auth.password)) {
    headers = upsertHeader(
      headers,
      "Authorization",
      `Basic ${encodeBasicAuth(auth.username, auth.password)}`,
    );
  } else if (auth.type === "apikey" && auth.apiKeyName.trim() && auth.apiKeyValue) {
    if (auth.apiKeyIn === "query") {
      params = upsertParam(params, auth.apiKeyName.trim(), auth.apiKeyValue);
    } else {
      headers = upsertHeader(headers, auth.apiKeyName.trim(), auth.apiKeyValue);
    }
  }

  return { headers, params };
}

export function authIsConfigured(auth: HttpAuth): boolean {
  if (auth.type === "bearer") return Boolean(auth.token.trim());
  if (auth.type === "basic") return Boolean(auth.username || auth.password);
  if (auth.type === "apikey") {
    return Boolean(auth.apiKeyName.trim() && auth.apiKeyValue);
  }
  return false;
}
