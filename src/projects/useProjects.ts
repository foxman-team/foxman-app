import { useEffect, useState } from "react";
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

const NAME_TAKEN = "A project with this name already exists.";
const NAME_REQUIRED = "Enter a project name.";

export function useProjects() {
  const [items, setItems] = useState<ProjectItem[]>(
    () => loadProjects().items,
  );

  useEffect(() => {
    saveProjects({ items });
  }, [items]);

  function createProject(input: ProjectInput): SaveResult {
    const normalized = normalizeProjectInput(input);
    if (!normalized) return { ok: false, error: NAME_REQUIRED };
    if (projectNameExists(items, normalized.name)) {
      return { ok: false, error: NAME_TAKEN };
    }

    const item: ProjectItem = {
      id: createId(),
      createdAt: Date.now(),
      ...normalized,
    };

    setItems((prev) => [...prev, item]);
    return { ok: true };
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

  function buildDuplicateInput(project: ProjectItem): ProjectInput {
    return {
      name: nextCopyName(items, project.name),
      description: project.description,
    };
  }

  return {
    items,
    createProject,
    updateProject,
    deleteProject,
    buildDuplicateInput,
  };
}
