import type { HeaderPair, KvRow } from "./types";

export function createKvRow(partial?: Partial<KvRow>): KvRow {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    enabled: partial?.enabled ?? true,
    key: partial?.key ?? "",
    value: partial?.value ?? "",
  };
}

export function ensureTrailingKvRow(rows: KvRow[]): KvRow[] {
  const last = rows[rows.length - 1];
  if (!last || last.key.trim() || last.value.trim()) {
    return [...rows, createKvRow()];
  }
  return rows;
}

export function enabledPairs(rows: KvRow[]): HeaderPair[] {
  return rows
    .filter((row) => row.enabled && row.key.trim())
    .map((row) => ({ name: row.key.trim(), value: row.value }));
}

export function filledKvCount(rows: KvRow[]): number {
  return rows.filter((row) => row.enabled && row.key.trim()).length;
}
