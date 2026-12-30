import type { CookieRecord, HeaderPair } from "./types";

const COOKIE_KEY = "foxman-http-cookies";

function readCookies(): CookieRecord[] {
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CookieRecord[];
    return Array.isArray(parsed) ? parsed.filter(isCookieRecord) : [];
  } catch {
    return [];
  }
}

function isCookieRecord(value: CookieRecord): boolean {
  return Boolean(value && typeof value.name === "string" && typeof value.domain === "string");
}

function writeCookies(cookies: CookieRecord[]) {
  localStorage.setItem(COOKIE_KEY, JSON.stringify(cookies));
}

function hostMatches(cookieDomain: string, host: string): boolean {
  const domain = cookieDomain.replace(/^\./, "").toLowerCase();
  const hostname = host.toLowerCase();
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function pathMatches(cookiePath: string, pathname: string): boolean {
  const path = cookiePath || "/";
  return pathname === path || pathname.startsWith(path.endsWith("/") ? path : `${path}/`) || path === "/";
}

export function parseSetCookie(
  header: string,
  requestUrl: string,
): CookieRecord | null {
  const parts = header.split(";").map((part) => part.trim()).filter(Boolean);
  const first = parts[0];
  if (!first) return null;
  const eq = first.indexOf("=");
  if (eq <= 0) return null;
  const name = first.slice(0, eq).trim();
  const value = first.slice(eq + 1).trim();
  if (!name) return null;

  let domain = "";
  let path = "/";
  let expiresAt: number | null = null;
  let secure = false;
  try {
    const url = new URL(requestUrl);
    domain = url.hostname;
    path = url.pathname.includes("/")
      ? url.pathname.slice(0, url.pathname.lastIndexOf("/") + 1) || "/"
      : "/";
  } catch {
    return null;
  }

  for (const attr of parts.slice(1)) {
    const [rawKey, ...rest] = attr.split("=");
    const key = rawKey.trim().toLowerCase();
    const attrValue = rest.join("=").trim();
    if (key === "domain" && attrValue) domain = attrValue.replace(/^\./, "");
    if (key === "path" && attrValue) path = attrValue;
    if (key === "secure") secure = true;
    if (key === "max-age") {
      const seconds = Number.parseInt(attrValue, 10);
      if (Number.isFinite(seconds)) expiresAt = Date.now() + seconds * 1000;
    }
    if (key === "expires" && attrValue) {
      const stamp = Date.parse(attrValue);
      if (Number.isFinite(stamp)) expiresAt = stamp;
    }
  }

  return {
    id: `${domain}|${path}|${name}`,
    name,
    value,
    domain,
    path,
    expiresAt,
    secure,
  };
}

export function loadCookies(): CookieRecord[] {
  const now = Date.now();
  const cookies = readCookies().filter(
    (cookie) => cookie.expiresAt == null || cookie.expiresAt > now,
  );
  if (cookies.length !== readCookies().length) writeCookies(cookies);
  return cookies;
}

export function saveCookies(cookies: CookieRecord[]) {
  writeCookies(cookies);
}

export function clearCookies() {
  writeCookies([]);
}

export function removeCookie(id: string) {
  writeCookies(loadCookies().filter((cookie) => cookie.id !== id));
}

export function captureResponseCookies(
  requestUrl: string,
  headers: HeaderPair[],
): CookieRecord[] {
  const incoming = headers
    .filter((header) => header.name.toLowerCase() === "set-cookie")
    .map((header) => parseSetCookie(header.value, requestUrl))
    .filter((cookie): cookie is CookieRecord => cookie != null);

  if (!incoming.length) return loadCookies();

  const next = loadCookies().filter(
    (cookie) => !incoming.some((item) => item.id === cookie.id),
  );
  for (const cookie of incoming) {
    if (!cookie.value || cookie.expiresAt === 0) continue;
    if (cookie.expiresAt != null && cookie.expiresAt <= Date.now()) continue;
    next.push(cookie);
  }
  writeCookies(next);
  return next;
}

export function cookieHeaderForUrl(requestUrl: string): string | null {
  try {
    const url = new URL(requestUrl);
    const cookies = loadCookies().filter((cookie) => {
      if (!hostMatches(cookie.domain, url.hostname)) return false;
      if (!pathMatches(cookie.path, url.pathname || "/")) return false;
      if (cookie.secure && url.protocol !== "https:") return false;
      return true;
    });
    if (!cookies.length) return null;
    return cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
  } catch {
    return null;
  }
}

export function cookiesFromResponse(
  requestUrl: string,
  headers: HeaderPair[],
): CookieRecord[] {
  return headers
    .filter((header) => header.name.toLowerCase() === "set-cookie")
    .map((header) => parseSetCookie(header.value, requestUrl))
    .filter((cookie): cookie is CookieRecord => cookie != null);
}
