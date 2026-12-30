import { DEFAULT_HTTP_AUTH } from "@/request/auth";
import { createKvRow, ensureTrailingKvRow } from "@/request/kv";
import {
  DEFAULT_HTTP_DRAFT,
  DEFAULT_SOCKET_DRAFT,
  normalizeHttpDraft,
  normalizeSocketDraft,
} from "@/request/store";
import {
  HTTP_METHODS,
  type HttpAuth,
  type HttpDraft,
  type HttpMethod,
  type KvRow,
  type SocketDraft,
} from "@/request/types";
import { createId } from "./types";
import {
  nextSiblingCopyName,
  siblingNameTaken,
  type CollectionNode,
} from "./collection";
import { envFromPairs, type EnvVar } from "./env";

export const POSTMAN_V21_SCHEMA =
  "https://schema.postman.com/json/collection/v2.1.0/collection.json";

const REJECT_VERSION =
  "Foxman only imports Postman Collection v2.1 JSON. Collection v1 and v2.0 are not supported.";
const REJECT_UNKNOWN =
  "This JSON is not a Postman Collection v2.1 or a Postman environment export.";

export type PostmanCollectionImport = {
  kind: "collection";
  name: string;
  description: string;
  tree: CollectionNode[];
  env: EnvVar[];
};

export type PostmanEnvironmentImport = {
  kind: "environment";
  name: string;
  env: EnvVar[];
};

export type PostmanImportSuccess =
  | PostmanCollectionImport
  | PostmanEnvironmentImport;

export type PostmanImportResult =
  | { ok: true; value: PostmanImportSuccess }
  | { ok: false; error: string };

type InheritAuth = HttpAuth | null;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function descriptionText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const record = asRecord(value);
  if (record && typeof record.content === "string") return record.content.trim();
  return "";
}

function isDisabled(value: Record<string, unknown>): boolean {
  return value.disabled === true || value.enabled === false;
}

function uniqueName(siblings: CollectionNode[], name: string): string {
  const base = name.trim() || "Untitled";
  if (!siblingNameTaken(siblings, base)) return base;
  return nextSiblingCopyName(siblings, base);
}

function kvFromPostman(rows: unknown): KvRow[] {
  const mapped: KvRow[] = [];
  for (const entry of asArray(rows)) {
    const item = asRecord(entry);
    if (!item) continue;
    const key = asString(item.key ?? item.name).trim();
    const value = asString(item.value);
    if (!key && !value) continue;
    mapped.push(
      createKvRow({
        key,
        value,
        enabled: !isDisabled(item),
      }),
    );
  }
  return ensureTrailingKvRow(mapped);
}

function methodFrom(value: unknown): HttpMethod {
  const method = asString(value).trim().toUpperCase();
  return HTTP_METHODS.includes(method as HttpMethod)
    ? (method as HttpMethod)
    : "GET";
}

function schemaString(info: Record<string, unknown> | null): string {
  if (!info) return "";
  return asString(info.schema).trim();
}

export function isPostmanV21Schema(schema: string): boolean {
  const value = schema.trim().toLowerCase();
  if (!value) return false;
  if (value.includes("v2.1.0")) return true;
  if (/\/collection\/v2\.1(\.\d+)?(\/|$)/.test(value)) return true;
  return false;
}

function looksLikeV1(root: Record<string, unknown>): boolean {
  return Array.isArray(root.requests) && !asRecord(root.info);
}

function looksLikeEnvironment(root: Record<string, unknown>): boolean {
  if (asRecord(root.info) && schemaString(asRecord(root.info))) return false;
  if (!Array.isArray(root.values)) return false;
  if (root._postman_variable_scope === "environment") return true;
  return root.values.some((entry) => {
    const item = asRecord(entry);
    return Boolean(item && (typeof item.key === "string" || item.key === ""));
  });
}

function authField(
  entries: unknown,
  key: string,
): string {
  for (const entry of asArray(entries)) {
    const item = asRecord(entry);
    if (!item) continue;
    if (asString(item.key) === key) return asString(item.value);
  }
  return "";
}

export function authFromPostman(raw: unknown, inherited: InheritAuth): HttpAuth {
  if (!raw) return inherited ? { ...inherited } : { ...DEFAULT_HTTP_AUTH };
  const record = asRecord(raw);
  if (!record) return inherited ? { ...inherited } : { ...DEFAULT_HTTP_AUTH };
  const type = asString(record.type).trim().toLowerCase();
  if (!type || type === "inherit") {
    return inherited ? { ...inherited } : { ...DEFAULT_HTTP_AUTH };
  }
  if (type === "noauth" || type === "none") return { ...DEFAULT_HTTP_AUTH };
  if (type === "bearer") {
    return {
      ...DEFAULT_HTTP_AUTH,
      type: "bearer",
      token: authField(record.bearer, "token"),
    };
  }
  if (type === "basic") {
    return {
      ...DEFAULT_HTTP_AUTH,
      type: "basic",
      username: authField(record.basic, "username"),
      password: authField(record.basic, "password"),
    };
  }
  if (type === "apikey") {
    const location = authField(record.apikey, "in").toLowerCase();
    return {
      ...DEFAULT_HTTP_AUTH,
      type: "apikey",
      apiKeyName: authField(record.apikey, "key") || DEFAULT_HTTP_AUTH.apiKeyName,
      apiKeyValue: authField(record.apikey, "value"),
      apiKeyIn: location === "query" ? "query" : "header",
    };
  }
  return inherited && type === "inherit"
    ? { ...inherited }
    : { ...DEFAULT_HTTP_AUTH };
}

function splitRawUrl(raw: string): { base: string; params: KvRow[] } {
  const trimmed = raw.trim();
  const q = trimmed.indexOf("?");
  if (q < 0) return { base: trimmed, params: [] };
  const base = trimmed.slice(0, q);
  const search = trimmed.slice(q + 1);
  const params: KvRow[] = [];
  if (!search) return { base, params };
  for (const part of search.split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const key = decodeLoose(eq < 0 ? part : part.slice(0, eq));
    const value = decodeLoose(eq < 0 ? "" : part.slice(eq + 1));
    params.push(createKvRow({ key, value, enabled: true }));
  }
  return { base, params };
}

function decodeLoose(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function applyPathVars(url: string, variables: unknown): string {
  let next = url;
  for (const entry of asArray(variables)) {
    const item = asRecord(entry);
    if (!item) continue;
    const key = asString(item.key).trim();
    if (!key) continue;
    const value = asString(item.value);
    if (!value) continue;
    next = next.split(`:${key}`).join(value);
  }
  return next;
}

function urlParts(url: unknown): {
  raw: string;
  params: KvRow[];
  protocol: string;
} {
  if (typeof url === "string") {
    const split = splitRawUrl(url);
    return {
      raw: split.base,
      params: split.params,
      protocol: protocolOf(split.base),
    };
  }
  const record = asRecord(url);
  if (!record) return { raw: "", params: [], protocol: "" };
  const query = asArray(record.query);
  const params = query.length
    ? kvFromPostman(query).filter((row) => row.key || row.value)
    : [];
  let raw = asString(record.raw).trim();
  if (!raw) raw = reconstructUrl(record);
  raw = applyPathVars(raw, record.variable);
  if (query.length) {
    const split = splitRawUrl(raw);
    return {
      raw: split.base,
      params,
      protocol: asString(record.protocol) || protocolOf(split.base),
    };
  }
  const split = splitRawUrl(raw);
  return {
    raw: split.base,
    params: split.params,
    protocol: asString(record.protocol) || protocolOf(split.base),
  };
}

function reconstructUrl(record: Record<string, unknown>): string {
  const protocol = asString(record.protocol).trim();
  const host = Array.isArray(record.host)
    ? record.host.map(asString).filter(Boolean).join(".")
    : asString(record.host);
  const path = Array.isArray(record.path)
    ? record.path.map(asString).filter(Boolean).join("/")
    : asString(record.path);
  const authHost = host;
  let base = "";
  if (protocol && authHost) base = `${protocol}://${authHost}`;
  else if (authHost) base = authHost;
  if (path) base = base ? `${base.replace(/\/$/, "")}/${path}` : `/${path}`;
  return base;
}

function protocolOf(url: string): string {
  const match = url.trim().match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  return match?.[1]?.toLowerCase() ?? "";
}

function isSocketRequest(
  item: Record<string, unknown>,
  request: Record<string, unknown> | null,
  url: string,
  protocol: string,
): boolean {
  const type = asString(item.type).toLowerCase();
  if (type === "websocket" || type === "ws") return true;
  const proto = protocol.toLowerCase();
  if (proto === "ws" || proto === "wss") return true;
  if (request) {
    const requestProto = asString(request.protocol).toLowerCase();
    if (requestProto === "ws" || requestProto === "wss" || requestProto === "websocket") {
      return true;
    }
  }
  return /^wss?:\/\//i.test(url.trim());
}

function looksLikeJson(value: string): boolean {
  const trimmed = value.trim();
  return (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  );
}

function mapBody(request: Record<string, unknown>): Pick<
  HttpDraft,
  "bodyMode" | "body" | "urlencoded" | "form"
> {
  const body = asRecord(request.body);
  if (!body) {
    return {
      bodyMode: "none",
      body: "",
      urlencoded: ensureTrailingKvRow([]),
      form: ensureTrailingKvRow([]),
    };
  }
  const mode = asString(body.mode).toLowerCase();
  if (mode === "urlencoded") {
    return {
      bodyMode: "urlencoded",
      body: "",
      urlencoded: kvFromPostman(body.urlencoded),
      form: ensureTrailingKvRow([]),
    };
  }
  if (mode === "formdata") {
    const rows: KvRow[] = [];
    for (const entry of asArray(body.formdata)) {
      const item = asRecord(entry);
      if (!item) continue;
      const type = asString(item.type).toLowerCase();
      const key = asString(item.key).trim();
      const value =
        type === "file"
          ? asString(item.src) || asString(item.value)
          : asString(item.value);
      if (!key && !value) continue;
      rows.push(createKvRow({ key, value, enabled: !isDisabled(item) }));
    }
    return {
      bodyMode: "form",
      body: "",
      urlencoded: ensureTrailingKvRow([]),
      form: ensureTrailingKvRow(rows),
    };
  }
  if (mode === "graphql") {
    const graphql = asRecord(body.graphql);
    const payload = graphql
      ? JSON.stringify(
          {
            query: asString(graphql.query),
            variables: graphql.variables ?? {},
          },
          null,
          2,
        )
      : asString(body.raw);
    return {
      bodyMode: "text",
      body: payload,
      urlencoded: ensureTrailingKvRow([]),
      form: ensureTrailingKvRow([]),
    };
  }
  if (mode === "file") {
    const file = asRecord(body.file);
    return {
      bodyMode: "text",
      body: asString(file?.src) || asString(body.raw),
      urlencoded: ensureTrailingKvRow([]),
      form: ensureTrailingKvRow([]),
    };
  }
  const raw = asString(body.raw);
  if (!raw && mode !== "raw") {
    return {
      bodyMode: "none",
      body: "",
      urlencoded: ensureTrailingKvRow([]),
      form: ensureTrailingKvRow([]),
    };
  }
  const options = asRecord(body.options);
  const rawOpts = options ? asRecord(options.raw) : null;
  const language = asString(rawOpts?.language).toLowerCase();
  const json = language === "json" || (!language && looksLikeJson(raw));
  return {
    bodyMode: json ? "json" : "text",
    body: raw,
    urlencoded: ensureTrailingKvRow([]),
    form: ensureTrailingKvRow([]),
  };
}

function requestRecord(item: Record<string, unknown>): Record<string, unknown> | null {
  if (typeof item.request === "string") {
    return { url: item.request, method: "GET", header: [] };
  }
  return asRecord(item.request);
}

function mapHttpDraft(
  item: Record<string, unknown>,
  request: Record<string, unknown>,
  inherited: InheritAuth,
): HttpDraft {
  const parts = urlParts(request.url);
  const body = mapBody(request);
  return normalizeHttpDraft({
    ...DEFAULT_HTTP_DRAFT,
    method: methodFrom(request.method),
    url: parts.raw,
    params: ensureTrailingKvRow(parts.params),
    headers: kvFromPostman(request.header),
    ...body,
    auth: authFromPostman(request.auth ?? item.auth, inherited),
  });
}

function mapSocketDraft(
  request: Record<string, unknown>,
): SocketDraft {
  const parts = urlParts(request.url);
  return normalizeSocketDraft({
    ...DEFAULT_SOCKET_DRAFT,
    url: parts.raw,
    params: ensureTrailingKvRow(parts.params),
    headers: kvFromPostman(request.header),
    subprotocols: headerValue(request.header, "Sec-WebSocket-Protocol"),
  });
}

function headerValue(headers: unknown, name: string): string {
  const needle = name.toLowerCase();
  for (const entry of asArray(headers)) {
    const item = asRecord(entry);
    if (!item || isDisabled(item)) continue;
    if (asString(item.key).trim().toLowerCase() === needle) {
      return asString(item.value);
    }
  }
  return "";
}

function mapItems(
  items: unknown,
  inherited: InheritAuth,
  siblings: CollectionNode[] = [],
): CollectionNode[] {
  const nodes: CollectionNode[] = [];
  const current = [...siblings];
  for (const entry of asArray(items)) {
    const item = asRecord(entry);
    if (!item) continue;
    const name = uniqueName(current, asString(item.name) || "Untitled");
    const children = item.item;
    const isFolder = Array.isArray(children);
    if (isFolder) {
      const folderAuth = authFromPostman(item.auth, inherited);
      const folder: CollectionNode = {
        id: createId(),
        kind: "folder",
        name,
        children: mapItems(children, folderAuth),
      };
      nodes.push(folder);
      current.push(folder);
      continue;
    }
    const request = requestRecord(item);
    if (!request) continue;
    const parts = urlParts(request.url);
    if (isSocketRequest(item, request, parts.raw, parts.protocol)) {
      const node: CollectionNode = {
        id: createId(),
        kind: "socket",
        name,
        draft: mapSocketDraft(request),
      };
      nodes.push(node);
      current.push(node);
      continue;
    }
    const node: CollectionNode = {
      id: createId(),
      kind: "http",
      name,
      draft: mapHttpDraft(item, request, inherited),
    };
    nodes.push(node);
    current.push(node);
  }
  return nodes;
}

function envFromPostmanVariables(raw: unknown): EnvVar[] {
  const pairs: Array<{ key: string; value: string; enabled?: boolean }> = [];
  for (const entry of asArray(raw)) {
    const item = asRecord(entry);
    if (!item) continue;
    const key = asString(item.key).trim();
    if (!key) continue;
    pairs.push({
      key,
      value: asString(item.value),
      enabled: !isDisabled(item),
    });
  }
  return envFromPairs(pairs);
}

function parseEnvironment(root: Record<string, unknown>): PostmanImportResult {
  return {
    ok: true,
    value: {
      kind: "environment",
      name: asString(root.name).trim() || "Imported environment",
      env: envFromPostmanVariables(root.values),
    },
  };
}

function parseCollection(root: Record<string, unknown>): PostmanImportResult {
  const info = asRecord(root.info);
  const schema = schemaString(info);
  if (!isPostmanV21Schema(schema)) {
    return { ok: false, error: REJECT_VERSION };
  }
  const inherited = authFromPostman(root.auth, null);
  return {
    ok: true,
    value: {
      kind: "collection",
      name: asString(info?.name).trim() || "Imported collection",
      description: descriptionText(info?.description),
      tree: mapItems(root.item, inherited.type === "none" ? null : inherited),
      env: envFromPostmanVariables(root.variable),
    },
  };
}

export function parsePostmanJson(raw: string): PostmanImportResult {
  const trimmed = raw.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { ok: false, error: "Paste or choose a Postman JSON file." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const root = asRecord(parsed);
  if (!root) return { ok: false, error: REJECT_UNKNOWN };
  if (looksLikeV1(root)) return { ok: false, error: REJECT_VERSION };
  if (looksLikeEnvironment(root)) return parseEnvironment(root);
  if (asRecord(root.info) || Array.isArray(root.item)) {
    return parseCollection(root);
  }
  return { ok: false, error: REJECT_UNKNOWN };
}

export function appendImportedTree(
  existing: CollectionNode[],
  imported: CollectionNode[],
): CollectionNode[] {
  const next = [...existing];
  for (const node of imported) {
    const name = uniqueName(next, node.name);
    next.push(name === node.name ? node : { ...node, name });
  }
  return next;
}
