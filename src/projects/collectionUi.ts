const OPEN_KEY = "foxman-open-project";
const UI_KEY = "foxman-collection-ui";

export type CollectionUiState = {
  expandedIds: string[];
  selectedId: string | null;
};

type CollectionUiMap = Record<string, CollectionUiState>;

function emptyUi(): CollectionUiState {
  return { expandedIds: [], selectedId: null };
}

function readMap(): CollectionUiMap {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CollectionUiMap;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}

function writeMap(map: CollectionUiMap) {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(map));
  } catch {
    // ignore quota / private mode
  }
}

export function loadOpenProjectId(): string | null {
  try {
    const value = localStorage.getItem(OPEN_KEY);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

export function saveOpenProjectId(id: string | null) {
  try {
    if (!id) localStorage.removeItem(OPEN_KEY);
    else localStorage.setItem(OPEN_KEY, id);
  } catch {
    // ignore
  }
}

export function loadCollectionUi(projectId: string): CollectionUiState {
  const entry = readMap()[projectId];
  if (!entry || typeof entry !== "object") return emptyUi();
  const expandedIds = Array.isArray(entry.expandedIds)
    ? entry.expandedIds.filter((id): id is string => typeof id === "string")
    : [];
  const selectedId =
    typeof entry.selectedId === "string" && entry.selectedId
      ? entry.selectedId
      : null;
  return { expandedIds, selectedId };
}

export function saveCollectionUi(projectId: string, state: CollectionUiState) {
  const map = readMap();
  map[projectId] = {
    expandedIds: [...new Set(state.expandedIds)],
    selectedId: state.selectedId,
  };
  writeMap(map);
}

export function clearCollectionUi(projectId: string) {
  const map = readMap();
  if (!(projectId in map)) return;
  delete map[projectId];
  writeMap(map);
}
