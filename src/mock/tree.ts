import { interpolateText } from "@/request/vars";
import type { MockFolder, MockProject, MockResource, MockTreeNode } from "./types";

export function buildMockTree(project: MockProject): MockTreeNode[] {
  return childrenOf(project, null);
}

function childrenOf(project: MockProject, parentId: string | null): MockTreeNode[] {
  const folders = project.folders
    .filter((folder) => folder.parentId === parentId)
    .map((folder) => folderNode(project, folder));
  const resources = project.resources
    .filter((resource) => resource.folderId === parentId)
    .map(resourceNode);
  return [...folders, ...resources];
}

function folderNode(project: MockProject, folder: MockFolder): MockTreeNode {
  return {
    kind: "folder",
    id: folder.id,
    name: folder.name,
    children: childrenOf(project, folder.id),
  };
}

function resourceNode(resource: MockResource): MockTreeNode {
  return {
    kind: "resource",
    id: resource.id,
    name: resource.name,
    path: resource.path,
  };
}

export function folderDescendantIds(
  folders: MockFolder[],
  folderId: string,
): string[] {
  const ids = [folderId];
  for (const child of folders.filter((folder) => folder.parentId === folderId)) {
    ids.push(...folderDescendantIds(folders, child.id));
  }
  return ids;
}

export function resolveMockPath(project: MockProject, path: string): string {
  return interpolateText(path, project.env);
}

export function resourceUrl(
  baseUrl: string,
  project: MockProject,
  path: string,
): string {
  const resolved = resolveMockPath(project, path);
  return `${baseUrl.replace(/\/$/, "")}/${resolved.replace(/^\//, "")}`;
}

export function nestedResourceUrl(
  baseUrl: string,
  project: MockProject,
  parentPath: string,
  childPath: string,
): string {
  const parent = resolveMockPath(project, parentPath);
  const child = resolveMockPath(project, childPath);
  return `${baseUrl.replace(/\/$/, "")}/${parent}/:id/${child}`;
}

export function loadMockUi(): { openProjectId: string | null } {
  try {
    const raw = localStorage.getItem("foxman-mock-ui");
    if (!raw) return { openProjectId: null };
    const parsed = JSON.parse(raw) as { openProjectId?: unknown };
    return {
      openProjectId:
        typeof parsed.openProjectId === "string" ? parsed.openProjectId : null,
    };
  } catch {
    return { openProjectId: null };
  }
}

export function saveMockUi(openProjectId: string | null) {
  localStorage.setItem(
    "foxman-mock-ui",
    JSON.stringify({ openProjectId }),
  );
}
