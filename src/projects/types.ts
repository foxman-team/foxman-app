import type { CollectionNode } from "./collection";
import type { EnvVar } from "./env";

export const PROJECTS_STORAGE_KEY = "foxman-projects";

export type ProjectItem = {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  tree: CollectionNode[];
  env: EnvVar[];
};

export type ProjectInput = {
  name: string;
  description: string;
};

export type ProjectsState = {
  items: ProjectItem[];
};

export type SaveResult = { ok: true } | { ok: false; error: string };

export function createId(): string {
  return crypto.randomUUID();
}

export function emptyProjects(): ProjectsState {
  return { items: [] };
}

export function defaultProjectInput(): ProjectInput {
  return { name: "", description: "" };
}

export function projectInputFromItem(item: ProjectItem): ProjectInput {
  return { name: item.name, description: item.description };
}

export function normalizeProjectInput(
  input: ProjectInput,
): ProjectInput | null {
  const name = input.name.trim();
  if (!name) return null;
  return { name, description: input.description.trim() };
}

export function projectNameExists(
  items: ProjectItem[],
  name: string,
  excludeId?: string,
): boolean {
  const needle = name.trim().toLowerCase();
  if (!needle) return false;
  return items.some(
    (item) =>
      item.id !== excludeId && item.name.trim().toLowerCase() === needle,
  );
}

export function nextCopyName(items: ProjectItem[], baseName: string): string {
  const root = baseName.trim() || "Untitled";
  const first = `${root} copy`;
  if (!projectNameExists(items, first)) return first;

  let n = 2;
  while (projectNameExists(items, `${root} copy ${n}`)) {
    n += 1;
  }
  return `${root} copy ${n}`;
}

export function matchesProjectSearch(
  item: ProjectItem,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    item.name.toLowerCase().includes(needle) ||
    item.description.toLowerCase().includes(needle)
  );
}

export function formatCreatedAt(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}
