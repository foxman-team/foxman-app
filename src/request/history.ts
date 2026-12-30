import { HTTP_METHODS, type HttpDraft, type HttpHistoryItem, type HttpMethod } from "./types";

const HISTORY_KEY = "foxman-http-history";
const HISTORY_LIMIT = 40;

function readHistory(): HttpHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HttpHistoryItem[];
    return Array.isArray(parsed) ? parsed.filter(isHistoryItem) : [];
  } catch {
    return [];
  }
}

function isHistoryItem(value: HttpHistoryItem): boolean {
  return Boolean(
    value &&
      typeof value.id === "string" &&
      HTTP_METHODS.includes(value.method as HttpMethod) &&
      typeof value.url === "string" &&
      value.draft,
  );
}

export function loadHttpHistory(): HttpHistoryItem[] {
  return readHistory();
}

export function saveHttpHistory(items: HttpHistoryItem[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, HISTORY_LIMIT)));
}

export function pushHttpHistory(
  item: Omit<HttpHistoryItem, "id" | "at">,
): HttpHistoryItem[] {
  const next: HttpHistoryItem = {
    ...item,
    id: crypto.randomUUID(),
    at: Date.now(),
    draft: structuredClone(item.draft),
  };
  const items = [next, ...readHistory()].slice(0, HISTORY_LIMIT);
  saveHttpHistory(items);
  return items;
}

export function clearHttpHistory() {
  localStorage.removeItem(HISTORY_KEY);
}

export function restoreHttpDraft(item: HttpHistoryItem): HttpDraft {
  return structuredClone(item.draft);
}
