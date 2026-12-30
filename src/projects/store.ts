import {
  addExistingNode,
  normalizeCollectionTree,
  type CollectionNode,
} from "./collection";
import { normalizeEnv } from "./env";
import {
  emptyProjects,
  PROJECTS_STORAGE_KEY,
  type ProjectItem,
  type ProjectsState,
  type SaveResult,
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
    tree: normalizeCollectionTree(item.tree),
    env: normalizeEnv(item.env),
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

export function persistAddNode(
  projectId: string,
  parentId: string | null,
  node: CollectionNode,
): SaveResult {
  const state = loadProjects();
  const project = state.items.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const result = addExistingNode(project.tree, parentId, node);
  if (!result.ok) return result;
  saveProjects({
    items: state.items.map((item) =>
      item.id === projectId ? { ...item, tree: result.tree } : item,
    ),
  });
  return { ok: true };
}
