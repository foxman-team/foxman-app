import type { KvRow } from "./types";
import { enabledPairs } from "./kv";

export function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSocketUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "ws:" || parsed.protocol === "wss:";
  } catch {
    return false;
  }
}

export function applyQueryParams(rawUrl: string, params: KvRow[]): string {
  const url = new URL(rawUrl.trim());
  for (const pair of enabledPairs(params)) {
    url.searchParams.append(pair.name, pair.value);
  }
  return url.toString();
}

export function splitUrlQuery(rawUrl: string): { base: string; params: KvRow[] } {
  const url = new URL(rawUrl.trim());
  const params: KvRow[] = [];
  url.searchParams.forEach((value, key) => {
    params.push({
      id: crypto.randomUUID(),
      enabled: true,
      key,
      value,
    });
  });
  url.search = "";
  return { base: url.toString(), params };
}
