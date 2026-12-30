const RESERVED = "__foxman";

export function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug || slug === RESERVED) return "project";
  return slug;
}

export function uniqueSlug(base: string, used: string[]): string {
  const start = slugify(base);
  if (!used.includes(start)) return start;
  let n = 2;
  while (used.includes(`${start}-${n}`)) n += 1;
  return `${start}-${n}`;
}

export function resourcePath(value: string): string {
  const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return "resource";
  if (trimmed.includes("{{")) return trimmed;
  return slugify(trimmed);
}

export function nextMockPort(used: number[], start = 4545): number {
  const taken = new Set(used);
  let port = start;
  while (taken.has(port) && port < 65535) port += 1;
  return port;
}
