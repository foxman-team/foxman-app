"use client";

import {
  IconArrowLeft,
  IconFolderPlus,
  IconDownload,
  IconPencil,
  IconPlugConnected,
  IconSearch,
  IconSend,
  IconVariable,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  ancestorFolderIds,
  collectionPath,
  createCollectionNode,
  filterCollectionTree,
  findNode,
  findParentId,
  firstRequestId,
  getSiblings,
  isCollectionFolder,
  isCollectionRequest,
  listFolderOptions,
  uniqueDefaultName,
  type CollectionKind,
  type CollectionNode,
} from "@/projects/collection";
import {
  COLLECTION_DRAG_TYPE,
  COLLECTION_DROP_ROOT,
  collectionDropWouldChange,
  ratioYFromPointer,
  resolveCollectionDropOnCrumb,
  resolveCollectionDropOnNode,
  resolveCollectionDropOnRoot,
  rowPlacementFromRatio,
  type CollectionDropHint,
  type CollectionDropResolution,
} from "@/projects/collectionDrop";
import {
  CollectionNodeDialog,
  collectionKindFromMode,
  type CollectionNodeDialogMode,
} from "@/projects/collection-node-dialog";
import { CollectionMoveDialog } from "@/projects/collection-move-dialog";
import { loadCollectionUi, saveCollectionUi } from "@/projects/collectionUi";
import { ConfirmDeleteDialog } from "@/projects/confirm-delete-dialog";
import type { EnvVar } from "@/projects/env";
import { PostmanImportDialog } from "@/projects/postman-import-dialog";
import type { PostmanImportSuccess } from "@/projects/postmanImport";
import { ProjectEnvDialog } from "@/projects/project-env-dialog";
import type { ProjectItem, SaveResult } from "@/projects/types";
import type { TreeSaveResult } from "@/projects/useProjects";
import { HttpWorkspace } from "@/request/http-workspace";
import { SocketWorkspace } from "@/request/socket-workspace";
import type { HttpDraft, SocketDraft } from "@/request/types";
import {
  CollectionBreadcrumbs,
  type CollectionBreadcrumbDnd,
} from "@/projects/collection-breadcrumbs";
import { CollectionEmpty } from "./_components/collection-empty";
import {
  CollectionTree,
  type CollectionTreeActions,
  type CollectionTreeDnd,
} from "./_components/collection-tree";

const iconProps = { size: 16, stroke: 1.75 } as const;

type ProjectWorkspaceProps = {
  project: ProjectItem;
  shortcutsSuspended?: boolean;
  createNonce?: number;
  createKind?: CollectionKind | null;
  onBack: () => void;
  onEditProject: () => void;
  onAddNode: (
    parentId: string | null,
    kind: CollectionKind,
    name: string,
  ) => TreeSaveResult;
  onRenameNode: (nodeId: string, name: string) => TreeSaveResult;
  onDeleteNode: (nodeId: string) => TreeSaveResult;
  onDuplicateNode: (nodeId: string) => TreeSaveResult;
  onMoveNode: (
    nodeId: string,
    destParentId: string | null,
    destIndex?: number,
  ) => TreeSaveResult;
  onSaveDraft: (nodeId: string, draft: HttpDraft | SocketDraft) => TreeSaveResult;
  onSaveEnv: (env: EnvVar[]) => SaveResult;
  onImportPostman: (parsed: PostmanImportSuccess) => SaveResult;
};

function asSaveResult(result: TreeSaveResult): SaveResult {
  return result.ok ? { ok: true } : result;
}

export function ProjectWorkspace({
  project,
  shortcutsSuspended = false,
  createNonce = 0,
  createKind = null,
  onBack,
  onEditProject,
  onAddNode,
  onRenameNode,
  onDeleteNode,
  onDuplicateNode,
  onMoveNode,
  onSaveDraft,
  onSaveEnv,
  onImportPostman,
}: ProjectWorkspaceProps) {
  const stored = loadCollectionUi(project.id);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    stored.selectedId && findNode(project.tree, stored.selectedId)
      ? stored.selectedId
      : firstRequestId(project.tree),
  );
  const [expandedIds, setExpandedIds] = useState<string[]>(() => {
    const ids = new Set(stored.expandedIds);
    const selected =
      stored.selectedId && findNode(project.tree, stored.selectedId)
        ? stored.selectedId
        : firstRequestId(project.tree);
    if (selected) {
      for (const id of ancestorFolderIds(project.tree, selected)) ids.add(id);
    }
    return [...ids];
  });
  const [dialogMode, setDialogMode] = useState<CollectionNodeDialogMode | null>(
    null,
  );
  const [dialogParentId, setDialogParentId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<CollectionNode | null>(null);
  const [moveTarget, setMoveTarget] = useState<CollectionNode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CollectionNode | null>(null);
  const [envOpen, setEnvOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const lastDeleteTarget = useRef<CollectionNode | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const projectIdRef = useRef(project.id);
  const expandTimerRef = useRef<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<CollectionDropHint | null>(null);

  if (deleteTarget) lastDeleteTarget.current = deleteTarget;
  const deleteView = deleteTarget ?? lastDeleteTarget.current;

  const dialogOpen =
    dialogMode !== null ||
    renameTarget !== null ||
    moveTarget !== null ||
    deleteTarget !== null ||
    envOpen ||
    importOpen;

  useEffect(() => {
    if (projectIdRef.current === project.id) return;
    projectIdRef.current = project.id;
    const ui = loadCollectionUi(project.id);
    const nextSelected =
      ui.selectedId && findNode(project.tree, ui.selectedId)
        ? ui.selectedId
        : firstRequestId(project.tree);
    setSelectedId(nextSelected);
    setExpandedIds(ui.expandedIds);
    setSearchQuery("");
  }, [project.id, project.tree]);

  useEffect(() => {
    saveCollectionUi(project.id, { expandedIds, selectedId });
  }, [project.id, expandedIds, selectedId]);

  useEffect(() => {
    if (createNonce < 1 || !createKind) return;
    openCreate(createKind, preferredParentId());
  }, [createNonce, createKind]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (dialogOpen || shortcutsSuspended) return;
      const mod = event.metaKey || event.ctrlKey;
      if (!mod || event.altKey || event.shiftKey || event.key.toLowerCase() !== "f") {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable) &&
        target !== searchInputRef.current
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialogOpen, shortcutsSuspended]);

  const selected = selectedId ? findNode(project.tree, selectedId) : null;
  const visibleTree = useMemo(
    () => filterCollectionTree(project.tree, searchQuery),
    [project.tree, searchQuery],
  );
  const searching = searchQuery.trim().length > 0;
  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);
  const dndEnabled = !searching && project.tree.length > 0;

  useEffect(() => {
    return () => {
      if (expandTimerRef.current !== null) {
        window.clearTimeout(expandTimerRef.current);
      }
    };
  }, []);

  function preferredParentId(): string | null {
    if (!selected) return null;
    if (isCollectionFolder(selected)) return selected.id;
    return findParentId(project.tree, selected.id) ?? null;
  }

  function parentLabel(parentId: string | null): string | undefined {
    if (!parentId) return undefined;
    return findNode(project.tree, parentId)?.name;
  }

  function openCreate(kind: CollectionKind, parentId: string | null) {
    setDialogParentId(parentId);
    setRenameTarget(null);
    setDialogMode(
      kind === "folder"
        ? "create-folder"
        : kind === "socket"
          ? "create-socket"
          : "create-http",
    );
  }

  function expandAncestors(nodeId: string) {
    const ancestors = ancestorFolderIds(project.tree, nodeId);
    if (ancestors.length === 0) return;
    setExpandedIds((prev) => [...new Set([...prev, ...ancestors])]);
  }

  function selectNode(node: CollectionNode) {
    setSelectedId(node.id);
    if (isCollectionFolder(node)) {
      setExpandedIds((prev) =>
        prev.includes(node.id) ? prev : [...prev, node.id],
      );
      expandAncestors(node.id);
    } else {
      expandAncestors(node.id);
    }
  }

  const treeActions: CollectionTreeActions = {
    onSelect: selectNode,
    onToggle: (folderId) => {
      setExpandedIds((prev) =>
        prev.includes(folderId)
          ? prev.filter((id) => id !== folderId)
          : [...prev, folderId],
      );
    },
    onRename: setRenameTarget,
    onDuplicate: (node) => {
      const result = onDuplicateNode(node.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.id) {
        setSelectedId(result.id);
        expandAncestors(result.id);
      }
      toast.success(`Duplicated “${node.name}”`);
    },
    onMove: setMoveTarget,
    onDelete: setDeleteTarget,
    onAddFolder: (parentId) => openCreate("folder", parentId),
    onAddHttp: (parentId) => openCreate("http", parentId),
    onAddSocket: (parentId) => openCreate("socket", parentId),
  };

  function clearDropState() {
    setDraggingId(null);
    setDropHint(null);
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
  }

  function draggedNodeId(event: DragEvent<HTMLElement>): string | null {
    const transfer = event.dataTransfer;
    return (
      draggingId ||
      transfer?.getData(COLLECTION_DRAG_TYPE) ||
      transfer?.getData("text/plain") ||
      null
    );
  }

  function scheduleExpand(folderId: string) {
    if (expandedIds.includes(folderId)) return;
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
    }
    expandTimerRef.current = window.setTimeout(() => {
      setExpandedIds((prev) =>
        prev.includes(folderId) ? prev : [...prev, folderId],
      );
      expandTimerRef.current = null;
    }, 450);
  }

  function previewDrop(
    event: DragEvent<HTMLElement>,
    resolution: CollectionDropResolution,
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (!resolution.ok) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
      setDropHint(null);
      return;
    }
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    setDropHint(resolution.hint);
    if (resolution.hint.type === "into") {
      scheduleExpand(resolution.hint.folderId);
    }
    if (resolution.hint.type === "crumb" && resolution.hint.dropId !== COLLECTION_DROP_ROOT) {
      scheduleExpand(resolution.hint.dropId);
    }
  }

  function commitDrop(
    event: DragEvent<HTMLElement>,
    resolution: CollectionDropResolution,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const nodeId = draggedNodeId(event);
    clearDropState();
    if (!nodeId) return;
    if (!resolution.ok) {
      toast.error(resolution.error);
      return;
    }
    const node = findNode(project.tree, nodeId);
    const wouldChange = collectionDropWouldChange(
      project.tree,
      nodeId,
      resolution,
    );
    const result = onMoveNode(
      nodeId,
      resolution.destParentId,
      resolution.destIndex,
    );
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if (resolution.destParentId) {
      setExpandedIds((prev) =>
        prev.includes(resolution.destParentId!)
          ? prev
          : [...prev, resolution.destParentId!],
      );
    }
    if (wouldChange && node) toast.success(`Moved “${node.name}”`);
  }

  const treeDnd: CollectionTreeDnd | undefined = dndEnabled
    ? {
        enabled: true,
        draggingId,
        dropHint,
        onDragStart: (nodeId, event) => {
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", nodeId);
            event.dataTransfer.setData(COLLECTION_DRAG_TYPE, nodeId);
          }
          setDraggingId(nodeId);
        },
        onDragEnd: clearDropState,
        onNodeDragOver: (node, event) => {
          event.preventDefault();
          event.stopPropagation();
          const nodeId = draggedNodeId(event);
          if (!nodeId) return;
          const placement = rowPlacementFromRatio(
            node.kind,
            ratioYFromPointer(
              event.clientY,
              event.currentTarget.getBoundingClientRect(),
            ),
          );
          previewDrop(
            event,
            resolveCollectionDropOnNode(project.tree, nodeId, node.id, placement),
          );
        },
        onNodeDrop: (node, event) => {
          const nodeId = draggedNodeId(event);
          if (!nodeId) {
            clearDropState();
            return;
          }
          const placement = rowPlacementFromRatio(
            node.kind,
            ratioYFromPointer(
              event.clientY,
              event.currentTarget.getBoundingClientRect(),
            ),
          );
          commitDrop(
            event,
            resolveCollectionDropOnNode(project.tree, nodeId, node.id, placement),
          );
        },
      }
    : undefined;

  const breadcrumbDnd: CollectionBreadcrumbDnd | undefined = dndEnabled
    ? {
        enabled: true,
        dropTargetId: dropHint?.type === "crumb" ? dropHint.dropId : null,
        onCrumbDragOver: (dropId, event) => {
          event.preventDefault();
          event.stopPropagation();
          const nodeId = draggedNodeId(event);
          if (!nodeId) return;
          previewDrop(
            event,
            resolveCollectionDropOnCrumb(project.tree, nodeId, dropId),
          );
        },
        onCrumbDrop: (dropId, event) => {
          const nodeId = draggedNodeId(event);
          if (!nodeId) {
            clearDropState();
            return;
          }
          commitDrop(
            event,
            resolveCollectionDropOnCrumb(project.tree, nodeId, dropId),
          );
        },
      }
    : undefined;

  const createParentId = preferredParentId();
  const suggestedName = dialogMode
    ? uniqueDefaultName(
        getSiblings(project.tree, dialogParentId) ?? [],
        collectionKindFromMode(dialogMode) ?? "http",
      )
    : "";

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-[var(--control-h)]"
                onClick={onBack}
              >
                <IconArrowLeft {...iconProps} aria-hidden />
                Projects
              </Button>
              <h1 className="m-0 truncate font-(family-name:--font-brand) text-[clamp(1.35rem,3vw,1.75rem)] leading-tight font-bold tracking-[-0.035em] text-ink">
                {project.name}
              </h1>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8"
                aria-label={`Edit ${project.name}`}
                onClick={onEditProject}
              >
                <IconPencil {...iconProps} aria-hidden />
              </Button>
            </div>
            <p className="mt-1.5 mb-0 max-w-2xl text-[0.85rem] leading-snug text-ink-muted">
              {project.description ||
                "Folders and saved HTTP or WebSocket requests stay on this device."}
            </p>
            <div className="mt-2">
              <CollectionBreadcrumbs
                projectName={project.name}
                path={
                  selectedId ? collectionPath(project.tree, selectedId) : []
                }
                onGoToProjects={onBack}
                onGoToProject={() => setSelectedId(null)}
                onSelectCrumb={selectNode}
                dnd={breadcrumbDnd}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-[var(--control-h)]"
              onClick={() => setEnvOpen(true)}
            >
              <IconVariable {...iconProps} aria-hidden />
              Environment
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-[var(--control-h)]"
              onClick={() => setImportOpen(true)}
            >
              <IconDownload {...iconProps} aria-hidden />
              Import Postman
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-[var(--control-h)]"
              onClick={() => openCreate("folder", createParentId)}
            >
              <IconFolderPlus {...iconProps} aria-hidden />
              New folder
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-[var(--control-h)]"
              onClick={() => openCreate("socket", createParentId)}
            >
              <IconPlugConnected {...iconProps} aria-hidden />
              New WebSocket
            </Button>
            <Button
              type="button"
              className="h-[var(--control-h)]"
              onClick={() => openCreate("http", createParentId)}
            >
              <IconSend {...iconProps} aria-hidden />
              New HTTP request
            </Button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
          <aside className="flex min-h-[16rem] flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-(--panel-shadow) md:min-h-0">
            <label
              className="flex h-9 items-center gap-2 rounded-sm border border-line bg-[var(--field-bg)] px-2.5 focus-within:border-fox/45"
              htmlFor="collection-search"
            >
              <IconSearch size={15} stroke={1.75} className="text-ink-muted" aria-hidden />
              <Input
                ref={searchInputRef}
                id="collection-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    if (searchQuery) setSearchQuery("");
                    else event.currentTarget.blur();
                  }
                }}
                placeholder="Search name, method, or URL…"
                autoComplete="off"
                className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0"
              />
              {searchQuery ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="size-7"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                >
                  <IconX size={14} stroke={2} aria-hidden />
                </Button>
              ) : null}
            </label>
            <div
              className={cn(
                "min-h-0 flex-1 overflow-auto rounded-sm [scrollbar-width:thin]",
                dropHint?.type === "root" && "bg-fox/10 ring-1 ring-fox/50",
              )}
              data-collection-drop={COLLECTION_DROP_ROOT}
              onDragOver={(event) => {
                if (!dndEnabled) return;
                event.preventDefault();
                const nodeId = draggedNodeId(event);
                if (!nodeId) return;
                previewDrop(
                  event,
                  resolveCollectionDropOnRoot(project.tree, nodeId),
                );
              }}
              onDrop={(event) => {
                if (!dndEnabled) return;
                const nodeId = draggedNodeId(event);
                if (!nodeId) {
                  clearDropState();
                  return;
                }
                commitDrop(
                  event,
                  resolveCollectionDropOnRoot(project.tree, nodeId),
                );
              }}
            >
              {project.tree.length === 0 ? (
                <CollectionEmpty
                  kind="tree"
                  onAddFolder={() => openCreate("folder", null)}
                  onAddHttp={() => openCreate("http", null)}
                  onAddSocket={() => openCreate("socket", null)}
                />
              ) : searching && visibleTree.length === 0 ? (
                <CollectionEmpty
                  kind="search"
                  query={searchQuery}
                  onAddFolder={() => openCreate("folder", null)}
                  onAddHttp={() => openCreate("http", null)}
                  onAddSocket={() => openCreate("socket", null)}
                />
              ) : (
                <CollectionTree
                  nodes={visibleTree}
                  selectedId={selectedId}
                  expandedIds={expandedSet}
                  searching={searching}
                  actions={treeActions}
                  dnd={treeDnd}
                />
              )}
            </div>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
            {selected && isCollectionRequest(selected) && selected.kind === "http" ? (
              <HttpWorkspace
                key={selected.id}
                persistScratch={false}
                initialDraft={selected.draft}
                heading={selected.name}
                lede="Edits save with this request in the project."
                env={project.env ?? []}
                onDraftChange={(draft) => {
                  onSaveDraft(selected.id, draft);
                }}
              />
            ) : selected && selected.kind === "socket" ? (
              <SocketWorkspace
                key={selected.id}
                persistScratch={false}
                initialDraft={selected.draft}
                heading={selected.name}
                lede="Edits save with this request in the project."
                env={project.env ?? []}
                onDraftChange={(draft) => {
                  onSaveDraft(selected.id, draft);
                }}
              />
            ) : (
              <CollectionEmpty
                kind="request"
                folderName={
                  selected && isCollectionFolder(selected) ? selected.name : undefined
                }
                onAddFolder={() => openCreate("folder", createParentId)}
                onAddHttp={() => openCreate("http", createParentId)}
                onAddSocket={() => openCreate("socket", createParentId)}
              />
            )}
          </div>
        </div>
      </div>

      <CollectionNodeDialog
        open={dialogMode !== null}
        mode={dialogMode ?? "create-http"}
        entityId={dialogParentId}
        initialName={suggestedName}
        parentLabel={parentLabel(dialogParentId)}
        onClose={() => setDialogMode(null)}
        onSubmit={(name) => {
          const kind = collectionKindFromMode(dialogMode ?? "create-http");
          if (!kind) return { ok: false, error: "Unknown item." };
          const result = onAddNode(dialogParentId, kind, name);
          if (!result.ok) return asSaveResult(result);
          if (result.id) {
            setSelectedId(result.id);
            setExpandedIds((prev) => {
              const next = new Set(prev);
              if (dialogParentId) next.add(dialogParentId);
              if (kind === "folder") next.add(result.id!);
              return [...next];
            });
          }
          toast.success(`“${name.trim()}” added`);
          return { ok: true };
        }}
      />

      <CollectionNodeDialog
        open={renameTarget !== null}
        mode="rename"
        entityId={renameTarget?.id ?? null}
        initialName={renameTarget?.name ?? ""}
        onClose={() => setRenameTarget(null)}
        onSubmit={(name) => {
          if (!renameTarget) return { ok: false, error: "Item not found." };
          const result = onRenameNode(renameTarget.id, name);
          if (result.ok) toast.success("Renamed");
          return asSaveResult(result);
        }}
      />

      <CollectionMoveDialog
        open={moveTarget !== null}
        entityId={moveTarget?.id ?? null}
        itemName={moveTarget?.name ?? ""}
        currentParentId={
          moveTarget ? (findParentId(project.tree, moveTarget.id) ?? null) : null
        }
        options={listFolderOptions(project.tree, {
          excludeId: moveTarget?.kind === "folder" ? moveTarget.id : undefined,
        })}
        onClose={() => setMoveTarget(null)}
        onSubmit={(folderId) => {
          if (!moveTarget) return { ok: false, error: "Item not found." };
          const result = onMoveNode(moveTarget.id, folderId);
          if (!result.ok) return asSaveResult(result);
          if (folderId) {
            setExpandedIds((prev) =>
              prev.includes(folderId) ? prev : [...prev, folderId],
            );
          }
          toast.success(`Moved “${moveTarget.name}”`);
          return { ok: true };
        }}
      />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        title={
          deleteView?.kind === "folder" ? "Delete folder" : "Delete request"
        }
        message={
          deleteView?.kind === "folder"
            ? `Delete “${deleteView.name}” and everything inside it? This cannot be undone.`
            : `Delete “${deleteView?.name ?? ""}”? This cannot be undone.`
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const result = onDeleteNode(deleteTarget.id);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          if (selectedId === deleteTarget.id) {
            setSelectedId(null);
          }
          toast.success(`Deleted “${deleteTarget.name}”`);
          setDeleteTarget(null);
        }}
      />

      <ProjectEnvDialog
        open={envOpen}
        project={project}
        onClose={() => setEnvOpen(false)}
        onSave={(env) => {
          const result = onSaveEnv(env);
          if (result.ok) toast.success("Environment saved");
          return result;
        }}
      />

      <PostmanImportDialog
        open={importOpen}
        intoProject
        onClose={() => setImportOpen(false)}
        onImport={(parsed) => {
          const result = onImportPostman(parsed);
          if (result.ok) {
            toast.success(
              parsed.kind === "environment"
                ? `Imported environment “${parsed.name}”`
                : `Imported “${parsed.name}”`,
            );
          }
          return result;
        }}
      />
    </>
  );
}

export function savedRequestNode(
  kind: "http" | "socket",
  name: string,
  draft: HttpDraft | SocketDraft,
): CollectionNode {
  const node = createCollectionNode(kind, name.trim());
  if (node.kind === "http") {
    return { ...node, draft: draft as HttpDraft };
  }
  if (node.kind === "socket") {
    return { ...node, draft: draft as SocketDraft };
  }
  return node;
}
