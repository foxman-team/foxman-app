"use client";

import { IconApps, IconDownload, IconPlus } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { CollectionKind } from "@/projects/collection";
import { ConfirmDeleteDialog } from "@/projects/confirm-delete-dialog";
import {
  loadOpenProjectId,
  saveOpenProjectId,
} from "@/projects/collectionUi";
import { PostmanImportDialog } from "@/projects/postman-import-dialog";
import { ProjectDialog } from "@/projects/project-dialog";
import { ProjectWorkspace } from "@/projects/project-workspace";
import {
  matchesProjectSearch,
  type ProjectInput,
  type ProjectItem,
} from "@/projects/types";
import { useProjects } from "@/projects/useProjects";
import {
  loadProjectsLayout,
  loadProjectsSort,
  saveProjectsLayout,
  saveProjectsSort,
  type ProjectsLayout,
  type ProjectsSort,
} from "@/projects/viewPrefs";
import { ProjectCard } from "./_components/project-card";
import { ProjectsEmpty } from "./_components/projects-empty";
import { ProjectsToolbar } from "./_components/projects-toolbar";

const iconProps = { size: 18, stroke: 1.75 } as const;

type ProjectsPageProps = {
  /** Pause the ⌘F shortcut while another dialog owns the keyboard. */
  shortcutsSuspended?: boolean;
  createNonce?: number;
  openProjectId?: string | null;
  openNonce?: number;
  createRequestNonce?: number;
  createRequestKind?: CollectionKind | null;
  editProject?: ProjectItem | null;
  onEditHandled?: () => void;
  onOpenProjectIdChange?: (id: string | null) => void;
  onProjectsChange?: (items: ProjectItem[]) => void;
};

export function ProjectsPage({
  shortcutsSuspended = false,
  createNonce = 0,
  openProjectId = null,
  openNonce = 0,
  createRequestNonce = 0,
  createRequestKind = null,
  editProject = null,
  onEditHandled,
  onOpenProjectIdChange,
  onProjectsChange,
}: ProjectsPageProps) {
  const {
    items,
    createProject,
    updateProject,
    deleteProject,
    duplicateProject,
    buildDuplicateInput,
    addNode,
    renameNode,
    deleteNode,
    duplicateNode,
    moveNode,
    saveRequestDraft,
    importAsNewProject,
    importIntoProject,
    saveProjectEnv,
  } = useProjects();

  const [searchQuery, setSearchQuery] = useState("");
  const [layout, setLayout] = useState<ProjectsLayout>(() =>
    loadProjectsLayout(),
  );
  const [sortDir, setSortDir] = useState<ProjectsSort>(() =>
    loadProjectsSort(),
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ProjectItem | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<ProjectItem | null>(
    null,
  );
  const [duplicateValues, setDuplicateValues] = useState<ProjectInput | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    const stored = openProjectId ?? loadOpenProjectId();
    return stored;
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dialogOpen =
    createOpen ||
    editTarget !== null ||
    duplicateValues !== null ||
    deleteTarget !== null ||
    importOpen;
  const activeProject =
    items.find((item) => item.id === activeProjectId) ?? null;

  useEffect(() => {
    onProjectsChange?.(items);
  }, [items, onProjectsChange]);

  useEffect(() => {
    if (createNonce < 1) return;
    setCreateOpen(true);
  }, [createNonce]);

  useEffect(() => {
    if (!editProject) return;
    setEditTarget(editProject);
    onEditHandled?.();
  }, [editProject, onEditHandled]);

  useEffect(() => {
    if (openNonce < 1 || !openProjectId) return;
    setActiveProjectId(openProjectId);
  }, [openNonce, openProjectId]);

  useEffect(() => {
    if (activeProjectId && !items.some((item) => item.id === activeProjectId)) {
      setActiveProjectId(null);
    }
  }, [activeProjectId, items]);

  useEffect(() => {
    saveOpenProjectId(activeProjectId);
    onOpenProjectIdChange?.(activeProjectId);
  }, [activeProjectId, onOpenProjectIdChange]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (activeProject || dialogOpen || shortcutsSuspended) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey || e.shiftKey || e.key.toLowerCase() !== "f") return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable) &&
        target !== searchInputRef.current
      ) {
        return;
      }

      e.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeProject, dialogOpen, shortcutsSuspended]);

  const visible = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return items
      .filter((item) => matchesProjectSearch(item, searchQuery))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) *
          dir,
      );
  }, [items, searchQuery, sortDir]);

  const hasAny = items.length > 0;
  const hasVisible = visible.length > 0;

  function changeLayout(next: ProjectsLayout) {
    setLayout(next);
    saveProjectsLayout(next);
  }

  function toggleSortDir() {
    const next = sortDir === "asc" ? "desc" : "asc";
    setSortDir(next);
    saveProjectsSort(next);
  }

  function openProject(project: ProjectItem) {
    setActiveProjectId(project.id);
  }

  if (activeProject) {
    return (
      <>
        <ProjectWorkspace
          project={activeProject}
          shortcutsSuspended={shortcutsSuspended || dialogOpen}
          createNonce={createRequestNonce}
          createKind={createRequestKind}
          onBack={() => setActiveProjectId(null)}
          onEditProject={() => setEditTarget(activeProject)}
          onAddNode={(parentId, kind, name) =>
            addNode(activeProject.id, parentId, kind, name)
          }
          onRenameNode={(nodeId, name) =>
            renameNode(activeProject.id, nodeId, name)
          }
          onDeleteNode={(nodeId) => deleteNode(activeProject.id, nodeId)}
          onDuplicateNode={(nodeId) => duplicateNode(activeProject.id, nodeId)}
          onMoveNode={(nodeId, destParentId, destIndex) =>
            moveNode(activeProject.id, nodeId, destParentId, destIndex)
          }
          onSaveDraft={(nodeId, draft) =>
            saveRequestDraft(activeProject.id, nodeId, draft)
          }
          onSaveEnv={(env) => saveProjectEnv(activeProject.id, env)}
          onImportPostman={(parsed) =>
            importIntoProject(activeProject.id, parsed)
          }
        />

        <ProjectDialog
          open={editTarget !== null}
          mode="edit"
          initialProject={editTarget}
          onClose={() => setEditTarget(null)}
          onSubmit={(input) => {
            if (!editTarget) return { ok: false, error: "Project not found." };
            const result = updateProject(editTarget.id, input);
            if (result.ok) toast.success("Project saved");
            return result;
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <h1 className="m-0 flex items-center gap-2 font-(family-name:--font-brand) text-[clamp(1.5rem,3.5vw,1.9rem)] leading-tight font-bold tracking-[-0.035em] text-ink">
            <IconApps
              className="shrink-0 text-fox"
              size={26}
              stroke={1.6}
              aria-hidden
            />
            <span>Projects</span>
          </h1>
          <p className="mt-1.5 mb-0 max-w-xl text-[0.9rem] leading-snug text-ink-muted">
            Local collections on this device. Open a project to add folders and
            requests.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-[var(--control-h)]"
            onClick={() => setImportOpen(true)}
          >
            <IconDownload {...iconProps} aria-hidden />
            <span>Import Postman</span>
          </Button>
          <Button
            type="button"
            className="h-[var(--control-h)]"
            onClick={() => setCreateOpen(true)}
          >
            <IconPlus {...iconProps} aria-hidden />
            <span>New project</span>
          </Button>
        </div>
      </div>

      <ProjectsToolbar
        searchQuery={searchQuery}
        searchInputRef={searchInputRef}
        layout={layout}
        sortDir={sortDir}
        onSearchChange={setSearchQuery}
        onSearchClear={() => setSearchQuery("")}
        onToggleSort={toggleSortDir}
        onChangeLayout={changeLayout}
      />

      <div
        className={cn(
          "min-h-0 flex-1 overflow-auto [scrollbar-width:thin]",
          !hasAny || !hasVisible
            ? "flex flex-col"
            : layout === "grid"
              ? "grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] content-start gap-2"
              : "flex flex-col gap-1",
        )}
        role="list"
      >
        {!hasAny ? (
          <ProjectsEmpty kind="none" onCreate={() => setCreateOpen(true)} />
        ) : !hasVisible ? (
          <ProjectsEmpty
            kind="search"
            query={searchQuery}
            onCreate={() => setCreateOpen(true)}
          />
        ) : null}

        {visible.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            layout={layout}
            onOpen={openProject}
            onEdit={setEditTarget}
            onDuplicate={(item) => {
              setDuplicateSource(item);
              setDuplicateValues(buildDuplicateInput(item));
            }}
            onDelete={setDeleteTarget}
          />
        ))}
      </div>

      <PostmanImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={(parsed) => {
          const result = importAsNewProject(parsed);
          if (result.ok) {
            toast.success(
              parsed.kind === "environment"
                ? `Project “${result.name ?? parsed.name}” created`
                : `Imported “${result.name ?? parsed.name}”`,
            );
            if (result.id) setActiveProjectId(result.id);
          }
          return result;
        }}
      />

      <ProjectDialog
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSubmit={(input) => {
          const result = createProject(input);
          if (result.ok) toast.success(`Project “${input.name.trim()}” created`);
          return result;
        }}
      />

      <ProjectDialog
        open={duplicateValues !== null}
        mode="duplicate"
        initialValues={duplicateValues}
        onClose={() => {
          setDuplicateValues(null);
          setDuplicateSource(null);
        }}
        onSubmit={(input) => {
          const result = duplicateSource
            ? duplicateProject(duplicateSource, input)
            : createProject(input);
          if (result.ok) toast.success(`Project “${input.name.trim()}” created`);
          return result;
        }}
      />

      <ProjectDialog
        open={editTarget !== null}
        mode="edit"
        initialProject={editTarget}
        onClose={() => setEditTarget(null)}
        onSubmit={(input) => {
          if (!editTarget) return { ok: false, error: "Project not found." };
          const result = updateProject(editTarget.id, input);
          if (result.ok) toast.success("Project saved");
          return result;
        }}
      />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        title="Delete project"
        message={`Delete “${deleteTarget?.name ?? ""}”? This cannot be undone.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteProject(deleteTarget.id);
          toast.success(`Project “${deleteTarget.name}” deleted`);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
