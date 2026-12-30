import { createEnvVar, type EnvVar } from "@/request/vars";

export type { EnvVar };

export function emptyEnv(): EnvVar[] {
  return [];
}

export function cloneEnv(vars: EnvVar[]): EnvVar[] {
  return vars.map((row) => ({ ...row, id: createEnvVar().id }));
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

export function normalizeEnv(raw: unknown): EnvVar[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const rows: EnvVar[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const key = asString(item.key).trim();
    if (!key && !asString(item.value)) continue;
    const id =
      typeof item.id === "string" && item.id && !seen.has(item.id)
        ? item.id
        : createEnvVar().id;
    seen.add(id);
    const enabled =
      item.enabled === false || item.disabled === true ? false : true;
    rows.push({
      id,
      enabled,
      key,
      value: asString(item.value),
    });
  }
  return rows;
}

export function envFromPairs(
  pairs: Array<{ key: string; value: string; enabled?: boolean }>,
): EnvVar[] {
  return pairs
    .filter((pair) => pair.key.trim())
    .map((pair) =>
      createEnvVar({
        key: pair.key.trim(),
        value: pair.value,
        enabled: pair.enabled !== false,
      }),
    );
}

export function mergeEnv(existing: EnvVar[], incoming: EnvVar[]): EnvVar[] {
  const next = existing.map((row) => ({ ...row }));
  for (const row of incoming) {
    const key = row.key.trim();
    if (!key) continue;
    const index = next.findIndex((item) => item.key.trim() === key);
    if (index >= 0) {
      next[index] = {
        ...next[index]!,
        value: row.value,
        enabled: row.enabled,
      };
    } else {
      next.push({ ...row, id: createEnvVar().id, key });
    }
  }
  return next;
}

export function persistableEnv(rows: EnvVar[]): EnvVar[] {
  return rows
    .map((row) => ({
      ...row,
      key: row.key.trim(),
    }))
    .filter((row) => row.key || row.value.trim());
}

export function duplicateEnvKeys(rows: EnvVar[]): string[] {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) continue;
    if (seen.has(key) && !dupes.includes(key)) dupes.push(key);
    seen.add(key);
  }
  return dupes;
}
