"use client";

import { useEffect, useRef, useState } from "react";
import {
  addCollectionNode,
  addExistingNode,
  cloneCollectionTree,
  deleteCollectionNode,
  duplicateCollectionNode,
  relocateCollectionNode,
  renameCollectionNode,
  updateRequestDraft,
  type CollectionKind,
  type CollectionNode,
} from "./collection";
import { cloneEnv, mergeEnv, persistableEnv, type EnvVar } from "./env";
import {
  appendImportedTree,
  type PostmanImportSuccess,
} from "./postmanImport";
import { loadProjects, saveProjects } from "./store";
import {
  createId,
  nextCopyName,
  normalizeProjectInput,
  projectNameExists,
  type ProjectInput,
  type ProjectItem,
  type SaveResult,
} from "./types";
import type { HttpDraft, SocketDraft } from "@/request/types";

const NAME_TAKEN = "A project with this name already exists.";
const NAME_REQUIRED = "Enter a project name.";

export type TreeSaveResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export function useProjects() {
  const [items, setItems] = useState<ProjectItem[]>(
    () => loadProjects().items,
  );
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    saveProjects({ items });
  }, [items]);

  function createProject(
    input: ProjectInput,
    tree: CollectionNode[] = [],
    env: EnvVar[] = [],
  ): SaveResult & { id?: string } {
    const normalized = normalizeProjectInput(input);
    if (!normalized) return { ok: false, error: NAME_REQUIRED };
    if (projectNameExists(items, normalized.name)) {
      return { ok: false, error: NAME_TAKEN };
    }

    const item: ProjectItem = {
      id: createId(),
      createdAt: Date.now(),
      tree: cloneCollectionTree(tree),
      env: persistableEnv(env),
      ...normalized,
    };

    const next = [...itemsRef.current, item];
    itemsRef.current = next;
    setItems(next);
    return { ok: true, id: item.id };
  }

  function updateProject(id: string, input: ProjectInput): SaveResult {
    const normalized = normalizeProjectInput(input);
    if (!normalized) return { ok: false, error: NAME_REQUIRED };
    if (!items.some((item) => item.id === id)) {
      return { ok: false, error: "Project not found." };
    }
    if (projectNameExists(items, normalized.name, id)) {
      return { ok: false, error: NAME_TAKEN };
    }

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...normalized } : item)),
    );
    return { ok: true };
  }

  function deleteProject(id: string): boolean {
    if (!items.some((item) => item.id === id)) return false;
    setItems((prev) => prev.filter((item) => item.id !== id));
    return true;
  }

  function duplicateProject(
    source: ProjectItem,
    input: ProjectInput,
  ): SaveResult {
    return createProject(input, source.tree, cloneEnv(source.env ?? []));
  }

  function uniqueImportName(base: string): string {
    const name = base.trim() || "Imported collection";
    if (!projectNameExists(itemsRef.current, name)) return name;
    return nextCopyName(itemsRef.current, name);
  }

  function importAsNewProject(
    parsed: PostmanImportSuccess,
  ): SaveResult & { id?: string; name?: string } {
    const name = uniqueImportName(parsed.name);
    if (parsed.kind === "environment") {
      const result = createProject({ name, description: "" }, [], parsed.env);
      return result.ok ? { ...result, name } : result;
    }
    const result = createProject(
      { name, description: parsed.description },
      parsed.tree,
      parsed.env,
    );
    return result.ok ? { ...result, name } : result;
  }

  function importIntoProject(
    projectId: string,
    parsed: PostmanImportSuccess,
  ): SaveResult {
    const project = itemsRef.current.find((item) => item.id === projectId);
    if (!project) return { ok: false, error: "Project not found." };
    const next = itemsRef.current.map((item) => {
      if (item.id !== projectId) return item;
      if (parsed.kind === "environment") {
        return { ...item, env: mergeEnv(item.env ?? [], parsed.env) };
      }
      return {
        ...item,
        tree: appendImportedTree(item.tree, parsed.tree),
        env: mergeEnv(item.env ?? [], parsed.env),
      };
    });
    itemsRef.current = next;
    setItems(next);
    return { ok: true };
  }

  function saveProjectEnv(projectId: string, env: EnvVar[]): SaveResult {
    if (!itemsRef.current.some((item) => item.id === projectId)) {
      return { ok: false, error: "Project not found." };
    }
    const next = itemsRef.current.map((item) =>
      item.id === projectId ? { ...item, env: persistableEnv(env) } : item,
    );
    itemsRef.current = next;
    setItems(next);
    return { ok: true };
  }

  function buildDuplicateInput(project: ProjectItem): ProjectInput {
    return {
      name: nextCopyName(items, project.name),
      description: project.description,
    };
  }

  function mutateTree(
    projectId: string,
    mutate: (tree: CollectionNode[]) =>
      | { ok: true; tree: CollectionNode[]; id?: string }
      | { ok: false; error: string },
  ): TreeSaveResult {
    const project = itemsRef.current.find((item) => item.id === projectId);
    if (!project) return { ok: false, error: "Project not found." };
    const result = mutate(project.tree);
    if (!result.ok) return result;
    const next = itemsRef.current.map((item) =>
      item.id === projectId ? { ...item, tree: result.tree } : item,
    );
    itemsRef.current = next;
    setItems(next);
    return { ok: true, id: result.id };
  }

  function addNode(
    projectId: string,
    parentId: string | null,
    kind: CollectionKind,
    name: string,
  ): TreeSaveResult {
    return mutateTree(projectId, (tree) =>
      addCollectionNode(tree, parentId, kind, name),
    );
  }

  function addSavedRequest(
    projectId: string,
    parentId: string | null,
    node: CollectionNode,
  ): TreeSaveResult {
    return mutateTree(projectId, (tree) => addExistingNode(tree, parentId, node));
  }

  function renameNode(
    projectId: string,
    nodeId: string,
    name: string,
  ): TreeSaveResult {
    return mutateTree(projectId, (tree) =>
      renameCollectionNode(tree, nodeId, name),
    );
  }

  function deleteNode(projectId: string, nodeId: string): TreeSaveResult {
    return mutateTree(projectId, (tree) => deleteCollectionNode(tree, nodeId));
  }

  function duplicateNode(projectId: string, nodeId: string): TreeSaveResult {
    return mutateTree(projectId, (tree) =>
      duplicateCollectionNode(tree, nodeId),
    );
  }

  function moveNode(
    projectId: string,
    nodeId: string,
    destParentId: string | null,
    destIndex?: number,
  ): TreeSaveResult {
    return mutateTree(projectId, (tree) =>
      relocateCollectionNode(tree, nodeId, destParentId, destIndex),
    );
  }

  function saveRequestDraft(
    projectId: string,
    nodeId: string,
    draft: HttpDraft | SocketDraft,
  ): TreeSaveResult {
    return mutateTree(projectId, (tree) =>
      updateRequestDraft(tree, nodeId, draft),
    );
  }

  return {
    items,
    createProject,
    updateProject,
    deleteProject,
    duplicateProject,
    buildDuplicateInput,
    addNode,
    addSavedRequest,
    renameNode,
    deleteNode,
    duplicateNode,
    moveNode,
    saveRequestDraft,
    importAsNewProject,
    importIntoProject,
    saveProjectEnv,
  };
}
