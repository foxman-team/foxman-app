import {
  IconApi,
  IconApps,
  IconCopy,
  IconLayoutGrid,
  IconLayoutList,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSortAscendingLetters,
  IconSortDescendingLetters,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";
import { ProjectDialog } from "./ProjectDialog";
import {
  formatCreatedAt,
  matchesProjectSearch,
  type ProjectInput,
  type ProjectItem,
} from "./types";
import { useProjects } from "./useProjects";
import {
  loadProjectsLayout,
  loadProjectsSort,
  saveProjectsLayout,
  saveProjectsSort,
  type ProjectsLayout,
  type ProjectsSort,
} from "./viewPrefs";

const iconProps = { size: 18, stroke: 1.75 } as const;
const actionIcon = { size: 16, stroke: 1.75 } as const;
const typeIcon = { size: 20, stroke: 1.75 } as const;

type ProjectsPageProps = {
  /** Pause the ⌘F shortcut while another dialog owns the keyboard. */
  shortcutsSuspended?: boolean;
};

export function ProjectsPage({
  shortcutsSuspended = false,
}: ProjectsPageProps) {
  const {
    items,
    createProject,
    updateProject,
    deleteProject,
    buildDuplicateInput,
  } = useProjects();

  const [searchQuery, setSearchQuery] = useState("");
  const [layout, setLayout] = useState<ProjectsLayout>(() =>
    loadProjectsLayout(),
  );
  const [sortDir, setSortDir] = useState<ProjectsSort>(() =>
    loadProjectsSort(),
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ProjectItem | null>(null);
  const [duplicateValues, setDuplicateValues] = useState<ProjectInput | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dialogOpen =
    createOpen ||
    editTarget !== null ||
    duplicateValues !== null ||
    deleteTarget !== null;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (dialogOpen || shortcutsSuspended) return;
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
  }, [dialogOpen, shortcutsSuspended]);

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
            Local data on this device. Double-click a project to edit it.
          </p>
        </div>

        <Button
          type="button"
          className="h-[var(--control-h)]"
          onClick={() => setCreateOpen(true)}
        >
          <IconPlus {...iconProps} aria-hidden />
          <span>New project</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          className="flex h-10 min-w-[min(100%,16rem)] flex-1 items-center gap-2 rounded-sm border border-line bg-[var(--field-bg)] px-2.5 focus-within:border-fox/45 focus-within:ring-[3px] focus-within:ring-[var(--ring)]"
          htmlFor="projects-search"
        >
          <IconSearch
            size={16}
            stroke={1.75}
            aria-hidden
            className="shrink-0 text-ink-muted"
          />
          <Input
            ref={searchInputRef}
            id="projects-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                if (searchQuery) setSearchQuery("");
                else e.currentTarget.blur();
              }
            }}
            placeholder="Search projects…"
            autoComplete="off"
            className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0"
          />
          {!searchQuery ? (
            <kbd
              className="pointer-events-none hidden shrink-0 rounded-[0.35rem] border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wide text-ink-muted sm:inline"
              aria-hidden
            >
              {typeof navigator !== "undefined" &&
              /mac|iphone|ipad|ipod/i.test(navigator.platform)
                ? "⌘F"
                : "Ctrl F"}
            </kbd>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="size-7 shrink-0 text-ink-muted"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
            >
              <IconX size={14} stroke={2} aria-hidden />
            </Button>
          )}
        </label>

        <div
          className="inline-flex items-center gap-0.5 rounded-sm border border-line bg-surface p-0.5"
          role="group"
          aria-label="Sort and layout"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1 px-2.5"
            onClick={toggleSortDir}
            title={
              sortDir === "asc"
                ? "Sorted A–Z. Click for Z–A"
                : "Sorted Z–A. Click for A–Z"
            }
            aria-label={sortDir === "asc" ? "Sort A to Z" : "Sort Z to A"}
          >
            {sortDir === "asc" ? (
              <IconSortAscendingLetters size={16} stroke={1.75} aria-hidden />
            ) : (
              <IconSortDescendingLetters size={16} stroke={1.75} aria-hidden />
            )}
            <span>{sortDir === "asc" ? "A–Z" : "Z–A"}</span>
          </Button>
          <span className="mx-0.5 h-4 w-px bg-line" aria-hidden />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={layout === "list" ? "size-8 bg-fox/12 text-fox" : "size-8"}
            aria-pressed={layout === "list"}
            title="List view"
            aria-label="List view"
            onClick={() => changeLayout("list")}
          >
            <IconLayoutList size={16} stroke={1.75} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={layout === "grid" ? "size-8 bg-fox/12 text-fox" : "size-8"}
            aria-pressed={layout === "grid"}
            title="Grid view"
            aria-label="Grid view"
            onClick={() => changeLayout("grid")}
          >
            <IconLayoutGrid size={16} stroke={1.75} aria-hidden />
          </Button>
        </div>
      </div>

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
          <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span
              className="grid size-12 place-items-center rounded-full bg-fox/10 text-fox"
              aria-hidden
            >
              <IconApps size={24} stroke={1.5} />
            </span>
            <p className="m-0 text-base font-bold text-ink">No projects yet</p>
            <p className="m-0 text-[0.9rem] text-ink-muted">
              Create a project to start mocking endpoints.
            </p>
            <div className="mt-2">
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
        ) : !hasVisible ? (
          <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span
              className="grid size-12 place-items-center rounded-full bg-fox/10 text-fox"
              aria-hidden
            >
              <IconSearch size={24} stroke={1.5} />
            </span>
            <p className="m-0 text-base font-bold text-ink">No matches</p>
            <p className="m-0 text-[0.9rem] text-ink-muted">
              Try a different search for “{searchQuery.trim()}”.
            </p>
          </div>
        ) : null}

        {visible.map((project) => (
          <div
            key={project.id}
            className={cn(
              "flex cursor-pointer gap-0.5 rounded-md border border-line bg-surface px-1 shadow-(--shadow-sm) backdrop-blur-[var(--blur-sm)]",
              layout === "grid" ? "flex-col items-stretch" : "items-center",
            )}
            role="listitem"
            title="Double-click to edit project"
            onDoubleClick={(e) => {
              if ((e.target as HTMLElement).closest("[data-fox-card-action]")) {
                return;
              }
              setEditTarget(project);
            }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 px-1 py-2 text-left text-ink">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-sm bg-fox/12 text-fox"
                aria-hidden
              >
                <IconApi {...typeIcon} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[0.9rem] font-bold text-ink">
                  {project.name}
                </span>
                <span className="truncate text-[0.75rem] text-ink-muted">
                  {project.description ||
                    `Created ${formatCreatedAt(project.createdAt)}`}
                </span>
              </span>
            </div>
            <div
              className="flex shrink-0 items-center gap-0.5"
              data-fox-card-action=""
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8"
                aria-label={`Duplicate ${project.name}`}
                title="Duplicate"
                onClick={() => setDuplicateValues(buildDuplicateInput(project))}
              >
                <IconCopy {...actionIcon} aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8"
                aria-label={`Edit ${project.name}`}
                title="Edit"
                onClick={() => setEditTarget(project)}
              >
                <IconPencil {...actionIcon} aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Delete ${project.name}`}
                title="Delete"
                onClick={() => setDeleteTarget(project)}
              >
                <IconTrash {...actionIcon} aria-hidden />
              </Button>
            </div>
          </div>
        ))}
      </div>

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
        onClose={() => setDuplicateValues(null)}
        onSubmit={(input) => {
          const result = createProject(input);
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
