export type ProjectsLayout = "list" | "grid";
export type ProjectsSort = "asc" | "desc";

const LAYOUT_KEY = "foxman-projects-layout";
const SORT_KEY = "foxman-projects-sort";

export function loadProjectsLayout(): ProjectsLayout {
  try {
    return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export function saveProjectsLayout(layout: ProjectsLayout) {
  try {
    localStorage.setItem(LAYOUT_KEY, layout);
  } catch {
    // ignore
  }
}

export function loadProjectsSort(): ProjectsSort {
  try {
    return localStorage.getItem(SORT_KEY) === "desc" ? "desc" : "asc";
  } catch {
    return "asc";
  }
}

export function saveProjectsSort(sort: ProjectsSort) {
  try {
    localStorage.setItem(SORT_KEY, sort);
  } catch {
    // ignore
  }
}
