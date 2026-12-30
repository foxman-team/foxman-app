export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export type HeaderPair = {
  name: string;
  value: string;
};

export type KvRow = {
  id: string;
  enabled: boolean;
  key: string;
  value: string;
};

export type HttpBodyMode = "none" | "json" | "text" | "urlencoded" | "form";

export const HTTP_BODY_MODES: HttpBodyMode[] = [
  "none",
  "json",
  "text",
  "urlencoded",
  "form",
];

export type HttpAuthType = "none" | "bearer" | "basic" | "apikey";

export type HttpAuthAddTo = "header" | "query";

export type HttpAuth = {
  type: HttpAuthType;
  token: string;
  username: string;
  password: string;
  apiKeyName: string;
  apiKeyValue: string;
  apiKeyIn: HttpAuthAddTo;
};

export type HttpSettings = {
  timeoutMs: number;
  followRedirects: boolean;
  validateSsl: boolean;
  sendCookies: boolean;
};

export type HttpDraft = {
  method: HttpMethod;
  url: string;
  params: KvRow[];
  headers: KvRow[];
  bodyMode: HttpBodyMode;
  body: string;
  urlencoded: KvRow[];
  form: KvRow[];
  auth: HttpAuth;
  settings: HttpSettings;
};

export type HttpResponse = {
  status: number;
  statusText: string;
  headers: HeaderPair[];
  body: string;
  durationMs: number;
  sizeBytes: number;
  truncated: boolean;
};

export type HttpHistoryItem = {
  id: string;
  at: number;
  method: HttpMethod;
  url: string;
  status: number | null;
  durationMs: number | null;
  error: string;
  draft: HttpDraft;
};

export type CookieRecord = {
  id: string;
  name: string;
  value: string;
  domain: string;
  path: string;
  expiresAt: number | null;
  secure: boolean;
};

export type SocketMessageMode = "text" | "json";

export type SocketDraft = {
  url: string;
  params: KvRow[];
  headers: KvRow[];
  message: string;
  messageMode: SocketMessageMode;
  subprotocols: string;
};

export type SocketLogKind = "sent" | "received" | "system" | "error";

export type SocketLogEntry = {
  id: string;
  kind: SocketLogKind;
  text: string;
  at: number;
};

export type AppView = "projects" | "mock" | "http" | "socket";
