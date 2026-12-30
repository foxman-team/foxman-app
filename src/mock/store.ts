import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "@/lib/utils";
import { normalizeStore } from "./normalize";
import { isValidPort } from "@/settings/serverPrefs";
import { nextMockPort, resourcePath, uniqueSlug } from "./slug";
import { folderDescendantIds } from "./tree";
import {
  createId,
  defaultEndpointRules,
  defaultFields,
  emptyStore,
  MOCK_STORE_KEY,
  type MockEnvVar,
  type MockFolder,
  type MockProject,
  type MockRecord,
  type MockResource,
  type MockStore,
  type SaveResult,
} from "./types";

let memoryStore: MockStore | null = null;

function readLocal(): MockStore {
  try {
    const raw = localStorage.getItem(MOCK_STORE_KEY);
    if (!raw) return emptyStore();
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

function writeLocal(store: MockStore) {
  memoryStore = store;
  try {
    localStorage.setItem(MOCK_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota
  }
}

export async function loadMockStore(): Promise<MockStore> {
  if (isTauriRuntime()) {
    const store = normalizeStore(await invoke("mock_get_store"));
    memoryStore = store;
    return store;
  }
  const store = readLocal();
  memoryStore = store;
  return store;
}

export async function saveMockStore(store: MockStore): Promise<MockStore> {
  const normalized = normalizeStore(store);
  if (isTauriRuntime()) {
    const saved = normalizeStore(
      await invoke("mock_replace_store", { store: normalized }),
    );
    memoryStore = saved;
    return saved;
  }
  writeLocal(normalized);
  return normalized;
}

function current(): MockStore {
  return memoryStore ?? (isTauriRuntime() ? emptyStore() : readLocal());
}

async function commit(store: MockStore): Promise<MockStore> {
  return saveMockStore(store);
}

function replaceProject(store: MockStore, project: MockProject): MockStore {
  return {
    projects: store.projects.map((item) =>
      item.id === project.id ? project : item,
    ),
  };
}

export async function createMockProject(input: {
  name: string;
  slug?: string;
  description?: string;
  port?: number;
}): Promise<SaveResult & { id?: string }> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Enter a project name." };
  const store = await loadMockStore();
  const port =
    input.port ?? nextMockPort(store.projects.map((project) => project.port));
  if (!isValidPort(port)) {
    return { ok: false, error: "Pick a port between 1024 and 65535." };
  }
  const slug = uniqueSlug(
    input.slug?.trim() || name,
    store.projects.map((project) => project.slug),
  );
  const project: MockProject = {
    id: createId(),
    name,
    slug,
    description: input.description?.trim() ?? "",
    createdAt: Date.now(),
    port,
    env: [],
    folders: [],
    resources: [],
  };
  await commit({ projects: [...store.projects, project] });
  return { ok: true, id: project.id };
}

export async function updateMockProject(
  id: string,
  input: { name: string; slug: string; description: string; port: number },
): Promise<SaveResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Enter a project name." };
  if (!isValidPort(input.port)) {
    return { ok: false, error: "Pick a port between 1024 and 65535." };
  }
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === id);
  if (!project) return { ok: false, error: "Project not found." };
  const slug = uniqueSlug(
    input.slug.trim() || name,
    store.projects.filter((item) => item.id !== id).map((item) => item.slug),
  );
  await commit(
    replaceProject(store, {
      ...project,
      name,
      slug,
      description: input.description.trim(),
      port: input.port,
    }),
  );
  return { ok: true };
}

export async function updateMockEnv(
  id: string,
  env: MockEnvVar[],
): Promise<SaveResult> {
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === id);
  if (!project) return { ok: false, error: "Project not found." };
  await commit(replaceProject(store, { ...project, env }));
  return { ok: true };
}

export async function deleteMockProject(id: string): Promise<SaveResult> {
  const store = await loadMockStore();
  await commit({
    projects: store.projects.filter((project) => project.id !== id),
  });
  return { ok: true };
}

export async function createMockFolder(
  projectId: string,
  parentId: string | null,
  name: string,
): Promise<SaveResult & { id?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Enter a name." };
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const folder: MockFolder = { id: createId(), parentId, name: trimmed };
  await commit(
    replaceProject(store, {
      ...project,
      folders: [...project.folders, folder],
    }),
  );
  return { ok: true, id: folder.id };
}

export async function renameMockFolder(
  projectId: string,
  folderId: string,
  name: string,
): Promise<SaveResult> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Enter a name." };
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  await commit(
    replaceProject(store, {
      ...project,
      folders: project.folders.map((folder) =>
        folder.id === folderId ? { ...folder, name: trimmed } : folder,
      ),
    }),
  );
  return { ok: true };
}

export async function deleteMockFolder(
  projectId: string,
  folderId: string,
): Promise<SaveResult> {
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const doomed = new Set(folderDescendantIds(project.folders, folderId));
  await commit(
    replaceProject(store, {
      ...project,
      folders: project.folders.filter((folder) => !doomed.has(folder.id)),
      resources: project.resources.filter(
        (resource) => !resource.folderId || !doomed.has(resource.folderId),
      ),
    }),
  );
  return { ok: true };
}

export async function createMockResource(
  projectId: string,
  folderId: string | null,
  name: string,
  parentId: string | null = null,
): Promise<SaveResult & { id?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Enter a name." };
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const path = resourcePath(trimmed);
  if (project.resources.some((resource) => resource.path === path)) {
    return { ok: false, error: "A resource with this path already exists." };
  }
  const resource: MockResource = {
    id: createId(),
    folderId,
    parentId,
    name: trimmed,
    path,
    fields: defaultFields(),
    records: [],
    nextId: 1,
    endpoints: defaultEndpointRules(),
  };
  if (parentId) {
    const parent = project.resources.find((item) => item.id === parentId);
    if (parent) {
      const stem = parent.path.endsWith("s")
        ? parent.path.slice(0, -1) || parent.path
        : parent.path;
      const fk = `${stem}Id`;
      if (!resource.fields.some((field) => field.name === fk)) {
        resource.fields.push({
          id: createId(),
          name: fk,
          fieldType: "string",
          generator: "",
        });
      }
    }
  }
  await commit(
    replaceProject(store, {
      ...project,
      resources: [...project.resources, resource],
    }),
  );
  return { ok: true, id: resource.id };
}

export async function updateMockResource(
  projectId: string,
  resource: MockResource,
): Promise<SaveResult> {
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const path = resourcePath(resource.path || resource.name);
  if (
    project.resources.some(
      (item) => item.id !== resource.id && item.path === path,
    )
  ) {
    return { ok: false, error: "A resource with this path already exists." };
  }
  await commit(
    replaceProject(store, {
      ...project,
      resources: project.resources.map((item) =>
        item.id === resource.id ? { ...resource, path } : item,
      ),
    }),
  );
  return { ok: true };
}

export async function renameMockResource(
  projectId: string,
  resourceId: string,
  name: string,
): Promise<SaveResult> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Enter a name." };
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  const resource = project?.resources.find((item) => item.id === resourceId);
  if (!project || !resource) return { ok: false, error: "Resource not found." };
  return updateMockResource(projectId, { ...resource, name: trimmed });
}

export async function deleteMockResource(
  projectId: string,
  resourceId: string,
): Promise<SaveResult> {
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const doomed = new Set<string>([resourceId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const resource of project.resources) {
      if (resource.parentId && doomed.has(resource.parentId) && !doomed.has(resource.id)) {
        doomed.add(resource.id);
        grew = true;
      }
    }
  }
  await commit(
    replaceProject(store, {
      ...project,
      resources: project.resources.filter((resource) => !doomed.has(resource.id)),
    }),
  );
  return { ok: true };
}

export async function setResourceRecords(
  projectId: string,
  resourceId: string,
  records: MockRecord[],
  nextId?: number,
): Promise<SaveResult> {
  const store = await loadMockStore();
  const project = store.projects.find((item) => item.id === projectId);
  const resource = project?.resources.find((item) => item.id === resourceId);
  if (!project || !resource) return { ok: false, error: "Resource not found." };
  return updateMockResource(projectId, {
    ...resource,
    records,
    nextId: nextId ?? resource.nextId,
  });
}

export function peekMockStore(): MockStore {
  return current();
}
