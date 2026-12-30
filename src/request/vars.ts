export type EnvVar = {
  id: string;
  enabled: boolean;
  key: string;
  value: string;
};

const VAR_TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;

export function createEnvVar(partial?: Partial<EnvVar>): EnvVar {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    enabled: partial?.enabled ?? true,
    key: partial?.key ?? "",
    value: partial?.value ?? "",
  };
}

export function enabledEnvMap(vars: EnvVar[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of vars) {
    if (!row.enabled) continue;
    const key = row.key.trim();
    if (!key || map.has(key)) continue;
    map.set(key, row.value);
  }
  return map;
}

export function interpolateVars(
  text: string,
  vars: EnvVar[],
): { text: string; unresolved: string[] } {
  const map = enabledEnvMap(vars);
  const unresolved: string[] = [];
  const next = text.replace(VAR_TOKEN, (match, rawName: string) => {
    const name = rawName.trim();
    if (!name) return match;
    if (!map.has(name)) {
      if (!unresolved.includes(name)) unresolved.push(name);
      return match;
    }
    return map.get(name) ?? "";
  });
  return { text: next, unresolved };
}

export function unresolvedVarError(names: string[]): string {
  if (names.length === 1) return `Unresolved variable {{${names[0]}}}.`;
  return `Unresolved variables: ${names.map((name) => `{{${name}}}`).join(", ")}.`;
}

function collectUnresolved(text: string, vars: EnvVar[], into: string[]) {
  for (const name of interpolateVars(text, vars).unresolved) {
    if (!into.includes(name)) into.push(name);
  }
}

export function interpolateText(text: string, vars: EnvVar[]): string {
  return interpolateVars(text, vars).text;
}

export function collectDraftUnresolved(
  values: string[],
  vars: EnvVar[],
): string[] {
  const unresolved: string[] = [];
  for (const value of values) collectUnresolved(value, vars, unresolved);
  return unresolved;
}
