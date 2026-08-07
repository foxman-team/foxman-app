import {
  emptyProjects,
  PROJECTS_STORAGE_KEY,
  type ProjectItem,
  type ProjectsState,
} from "./types";

function normalizeItem(raw: unknown): ProjectItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;

  if (typeof item.id !== "string") return null;
  if (typeof item.name !== "string") return null;

  return {
    id: item.id,
    name: item.name,
    description: typeof item.description === "string" ? item.description : "",
    createdAt:
      typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now(),
  };
}

export function normalizeProjectItems(rawItems: unknown[]): ProjectItem[] {
  return rawItems
    .map(normalizeItem)
    .filter((item): item is ProjectItem => item !== null);
}

export function loadProjects(): ProjectsState {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return emptyProjects();

    const parsed = JSON.parse(raw) as ProjectsState;
    if (!parsed || !Array.isArray(parsed.items)) return emptyProjects();

    return { items: normalizeProjectItems(parsed.items) };
  } catch {
    return emptyProjects();
  }
}

export function saveProjects(state: ProjectsState) {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota / private mode
  }
}
