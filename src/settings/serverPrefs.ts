const STORAGE_KEY = "foxman-server-prefs";

export type ServerPrefs = {
  /** Listen address used by every mock project. */
  host: string;
};

/** Ports under 1024 are privileged on macOS/Linux. */
export const SERVER_PORT_MIN = 1024;
export const SERVER_PORT_MAX = 65535;
export const DEFAULT_MOCK_PORT = 4545;

export const DEFAULT_SERVER_PREFS: ServerPrefs = {
  host: "0.0.0.0",
};

export function isValidPort(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= SERVER_PORT_MIN &&
    value <= SERVER_PORT_MAX
  );
}

export function normalizeBindHost(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    if (trimmed.includes("://")) {
      return new URL(trimmed).hostname;
    }
  } catch {
    return "";
  }
  return trimmed.replace(/^\[|\]$/g, "");
}

export function isValidBindHost(value: string): boolean {
  const host = normalizeBindHost(value);
  if (!host || host.length > 253) return false;
  if (host === "localhost" || host === "0.0.0.0" || host === "::") return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return host.split(".").every((part) => Number(part) <= 255);
  }
  return /^[a-zA-Z0-9.-]+$/.test(host);
}

export function displayBindHost(host: string): string {
  const normalized = normalizeBindHost(host) || DEFAULT_SERVER_PREFS.host;
  if (normalized === "0.0.0.0" || normalized === "::") return "localhost";
  return normalized;
}

export function serverBaseUrl(host: string, port: number): string {
  return `http://${displayBindHost(host)}:${port}`;
}

export function loadServerPrefs(): ServerPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SERVER_PREFS };
    const parsed = JSON.parse(raw) as Partial<ServerPrefs> & { port?: number };
    const host = isValidBindHost(parsed.host ?? "")
      ? normalizeBindHost(parsed.host ?? "")
      : DEFAULT_SERVER_PREFS.host;
    return { host };
  } catch {
    return { ...DEFAULT_SERVER_PREFS };
  }
}

export function saveServerPrefs(prefs: ServerPrefs) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ host: normalizeBindHost(prefs.host) || DEFAULT_SERVER_PREFS.host }),
  );
}
