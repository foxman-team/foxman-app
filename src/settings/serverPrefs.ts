const STORAGE_KEY = "foxman-server-prefs";

export type ServerPrefs = {
  /** Port the local mock server listens on. */
  port: number;
};

/** Ports under 1024 are privileged on macOS/Linux. */
export const SERVER_PORT_MIN = 1024;
export const SERVER_PORT_MAX = 65535;

export const DEFAULT_SERVER_PREFS: ServerPrefs = {
  port: 4545,
};

export function isValidPort(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= SERVER_PORT_MIN &&
    value <= SERVER_PORT_MAX
  );
}

export function serverBaseUrl(port: number): string {
  return `http://localhost:${port}`;
}

export function loadServerPrefs(): ServerPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SERVER_PREFS };
    const parsed = JSON.parse(raw) as Partial<ServerPrefs>;
    const port =
      typeof parsed.port === "number" && isValidPort(parsed.port)
        ? parsed.port
        : DEFAULT_SERVER_PREFS.port;
    return { port };
  } catch {
    return { ...DEFAULT_SERVER_PREFS };
  }
}

export function saveServerPrefs(prefs: ServerPrefs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}
