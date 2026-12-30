"use client";

import {
  IconArrowLeft,
  IconFolderPlus,
  IconPencil,
  IconPlayerPlay,
  IconPlayerStop,
  IconPlus,
  IconTable,
} from "@tabler/icons-react";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KvEditor } from "@/components/kv-editor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/lib/toast";
import { isTauriRuntime } from "@/lib/utils";
import { ConfirmDeleteDialog } from "@/projects/confirm-delete-dialog";
import { createKvRow, ensureTrailingKvRow } from "@/request/kv";
import type { KvRow } from "@/request/types";
import { serverBaseUrl } from "@/settings/serverPrefs";
import { MockEmpty } from "./_components/mock-empty";
import { MockDataTable } from "./_components/mock-data-table";
import { MockEndpoints } from "./_components/mock-endpoints";
import { MockInspector } from "./_components/mock-inspector";
import { MockProjectCard } from "./_components/mock-project-card";
import { MockSchemaEditor } from "./_components/mock-schema-editor";
import { MockTree, type MockTreeActions } from "./_components/mock-tree";
import { MockNodeDialog, type MockNodeDialogMode } from "@/mock/mock-node-dialog";
import {
  MockProjectDialog,
  type MockProjectDialogMode,
  type MockProjectInput,
} from "@/mock/mock-project-dialog";
import {
  clearMockLogs,
  desktopServerAvailable,
  loadMockLogs,
  projectRunStatus,
  readMockServerStatus,
  startMockServer,
  stopMockServer,
} from "@/mock/server";
import { nextMockPort } from "@/mock/slug";
import {
  createMockFolder,
  createMockProject,
  createMockResource,
  deleteMockFolder,
  deleteMockProject,
  deleteMockResource,
  loadMockStore,
  renameMockFolder,
  renameMockResource,
  updateMockEnv,
  updateMockProject,
  updateMockResource,
} from "@/mock/store";
import {
  buildMockTree,
  loadMockUi,
  nestedResourceUrl,
  resourceUrl,
  resolveMockPath,
  saveMockUi,
} from "@/mock/tree";
import type {
  MockEnvVar,
  MockLogEntry,
  MockProject,
  MockResource,
  MockStore,
  MockTreeNode,
  ServerStatus,
} from "@/mock/types";

const iconProps = { size: 16, stroke: 1.75 } as const;

type MockWorkspaceProps = {
  bindHost: string;
  onStatusChange?: (status: ServerStatus) => void;
};

function envToRows(env: MockEnvVar[]): KvRow[] {
  return ensureTrailingKvRow(
    env.length
      ? env.map((item) => ({
          id: item.id,
          enabled: item.enabled,
          key: item.key,
          value: item.value,
        }))
      : [createKvRow()],
  );
}

function rowsToEnv(rows: KvRow[]): MockEnvVar[] {
  return rows
    .filter((row) => row.key.trim() || row.value.trim())
    .map((row) => ({
      id: row.id,
      enabled: row.enabled,
      key: row.key,
      value: row.value,
    }));
}

export function MockWorkspace({ bindHost, onStatusChange }: MockWorkspaceProps) {
  const [store, setStore] = useState<MockStore>({ projects: [] });
  const [projectId, setProjectId] = useState<string | null>(
    () => loadMockUi().openProjectId,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<ServerStatus>({
    running: false,
    projects: [],
  });
  const [logs, setLogs] = useState<MockLogEntry[]>([]);
  const [envRows, setEnvRows] = useState<KvRow[]>(() => envToRows([]));
  const [projectDialog, setProjectDialog] = useState<{
    mode: MockProjectDialogMode;
    project: MockProject | null;
  } | null>(null);
  const [nodeDialog, setNodeDialog] = useState<{
    mode: MockNodeDialogMode;
    parentId: string | null;
    entityId?: string;
    initialName?: string;
    kind?: "folder" | "resource";
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "project"; id: string; name: string }
    | { kind: "node"; node: MockTreeNode }
    | null
  >(null);
  const desktop = desktopServerAvailable();
  const project = store.projects.find((item) => item.id === projectId) ?? null;
  const resource =
    project?.resources.find((item) => item.id === selectedId) ?? null;
  const tree = useMemo(
    () => (project ? buildMockTree(project) : []),
    [project],
  );
  const run = project ? projectRunStatus(status, project.id) : null;
  const baseUrl =
    run?.baseUrl ?? (project ? serverBaseUrl(bindHost, project.port) : "");

  const refresh = useCallback(async () => {
    const next = await loadMockStore();
    setStore(next);
  }, []);

  const refreshStatus = useCallback(async () => {
    const next = await readMockServerStatus();
    setStatus(next);
    onStatusChange?.(next);
  }, [onStatusChange]);

  useEffect(() => {
    void refresh();
    void refreshStatus();
  }, [refresh, refreshStatus]);

  useEffect(() => {
    if (
      projectId &&
      store.projects.length > 0 &&
      !store.projects.some((item) => item.id === projectId)
    ) {
      setProjectId(null);
    }
  }, [projectId, store.projects]);

  useEffect(() => {
    saveMockUi(projectId);
  }, [projectId]);

  useEffect(() => {
    if (!project) {
      setEnvRows(envToRows([]));
      setLogs([]);
      return;
    }
    setEnvRows(envToRows(project.env));
    void loadMockLogs(project.id).then(setLogs);
  }, [project?.id]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void listen<MockLogEntry>("foxman-mock-log", (event) => {
      if (projectId && event.payload.projectId !== projectId) return;
      setLogs((prev) => [event.payload, ...prev].slice(0, 200));
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [projectId]);

  async function persistResource(next: MockResource) {
    if (!project) return;
    const result = await updateMockResource(project.id, next);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await refresh();
  }

  async function toggleProject(target: MockProject) {
    try {
      const current = projectRunStatus(status, target.id);
      if (current?.running) {
        const next = await stopMockServer(target.id);
        setStatus(next);
        onStatusChange?.(next);
        toast.success(`Stopped “${target.name}”`);
        return;
      }
      const next = await startMockServer(target.id);
      setStatus(next);
      onStatusChange?.(next);
      const started = projectRunStatus(next, target.id);
      toast.success(`Started “${target.name}”`, started?.baseUrl ?? undefined);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not start the mock server.",
      );
    }
  }

  const treeActions: MockTreeActions = {
    onSelect: (node) => {
      setSelectedId(node.id);
      if (node.kind === "folder") {
        setExpandedIds((prev) => new Set(prev).add(node.id));
      }
    },
    onToggle: (folderId) => {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(folderId)) next.delete(folderId);
        else next.add(folderId);
        return next;
      });
    },
    onRename: (node) =>
      setNodeDialog({
        mode: "rename",
        parentId: null,
        entityId: node.id,
        initialName: node.name,
        kind: node.kind,
      }),
    onDelete: (node) => setDeleteTarget({ kind: "node", node }),
    onAddFolder: (parentId) =>
      setNodeDialog({ mode: "create-folder", parentId }),
    onAddResource: (parentId) =>
      setNodeDialog({ mode: "create-resource", parentId }),
  };

  const parentFolderId =
    project?.folders.some((folder) => folder.id === selectedId)
      ? selectedId
      : null;
  const suggestedPort = nextMockPort(store.projects.map((item) => item.port));

  const dialogs = (
    <>
      <MockProjectDialog
        open={projectDialog !== null}
        mode={projectDialog?.mode ?? "create"}
        initialProject={
          projectDialog?.mode === "edit" ? projectDialog.project : null
        }
        suggestedPort={suggestedPort}
        onClose={() => setProjectDialog(null)}
        onSubmit={async (input: MockProjectInput) => {
          if (projectDialog?.mode === "edit" && projectDialog.project) {
            const running = projectRunStatus(status, projectDialog.project.id)
              ?.running;
            if (running && input.port !== projectDialog.project.port) {
              return {
                ok: false,
                error: "Stop this mock before changing its port.",
              };
            }
            const result = await updateMockProject(projectDialog.project.id, input);
            if (result.ok) await refresh();
            return result;
          }
          const result = await createMockProject(input);
          if (result.ok) {
            await refresh();
            if (result.id) setProjectId(result.id);
          }
          return result;
        }}
      />

      <MockNodeDialog
        open={nodeDialog !== null}
        mode={nodeDialog?.mode ?? "create-folder"}
        entityId={nodeDialog?.entityId}
        initialName={nodeDialog?.initialName}
        onClose={() => setNodeDialog(null)}
        onSubmit={async (name) => {
          if (!project || !nodeDialog) {
            return { ok: false, error: "Select a mock project." };
          }
          if (nodeDialog.mode === "create-folder") {
            const result = await createMockFolder(
              project.id,
              nodeDialog.parentId,
              name,
            );
            if (result.ok) await refresh();
            return result;
          }
          if (nodeDialog.mode === "create-resource") {
            const result = await createMockResource(
              project.id,
              nodeDialog.parentId,
              name,
            );
            if (result.ok) {
              await refresh();
              if (result.id) setSelectedId(result.id);
            }
            return result;
          }
          const result =
            nodeDialog.kind === "folder"
              ? await renameMockFolder(project.id, nodeDialog.entityId ?? "", name)
              : await renameMockResource(
                  project.id,
                  nodeDialog.entityId ?? "",
                  name,
                );
          if (result.ok) await refresh();
          return result;
        }}
      />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        title={
          deleteTarget?.kind === "project"
            ? "Delete mock project"
            : "Delete item"
        }
        message={
          deleteTarget?.kind === "project"
            ? `Delete “${deleteTarget.name}” and its resources?`
            : `Delete “${deleteTarget?.kind === "node" ? deleteTarget.node.name : ""}”?`
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          void (async () => {
            if (!deleteTarget) return;
            if (deleteTarget.kind === "project") {
              if (projectRunStatus(status, deleteTarget.id)?.running) {
                await stopMockServer(deleteTarget.id);
              }
              await deleteMockProject(deleteTarget.id);
              if (projectId === deleteTarget.id) {
                setProjectId(null);
                setSelectedId(null);
              }
              await refreshStatus();
            } else if (project) {
              if (deleteTarget.node.kind === "folder") {
                await deleteMockFolder(project.id, deleteTarget.node.id);
              } else {
                await deleteMockResource(project.id, deleteTarget.node.id);
              }
              if (selectedId === deleteTarget.node.id) setSelectedId(null);
            }
            setDeleteTarget(null);
            await refresh();
          })();
        }}
      />
    </>
  );

  if (!project) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {!desktop ? <MockEmpty kind="desktop" /> : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 font-(family-name:--font-brand) text-[clamp(1.35rem,3vw,1.75rem)] leading-tight font-bold tracking-[-0.035em] text-ink">
              Mock Server
            </h1>
            <p className="mt-1.5 mb-0 max-w-2xl text-[0.85rem] leading-snug text-ink-muted">
              Each mock project has its own port, env, folders, and data. Start
              or stop them independently.
            </p>
          </div>
          <Button
            type="button"
            className="h-[var(--control-h)]"
            onClick={() => setProjectDialog({ mode: "create", project: null })}
          >
            <IconPlus {...iconProps} aria-hidden />
            New mock project
          </Button>
        </div>
        {store.projects.length === 0 ? (
          <MockEmpty
            kind="projects"
            onCreate={() => setProjectDialog({ mode: "create", project: null })}
          />
        ) : (
          <div className="flex flex-col gap-2" role="list">
            {store.projects.map((item) => {
              const itemRun = projectRunStatus(status, item.id);
              return (
                <MockProjectCard
                  key={item.id}
                  project={item}
                  running={Boolean(itemRun?.running)}
                  baseUrl={
                    itemRun?.baseUrl ?? serverBaseUrl(bindHost, item.port)
                  }
                  desktop={desktop}
                  onOpen={(next) => {
                    setProjectId(next.id);
                    setSelectedId(null);
                  }}
                  onEdit={(next) =>
                    setProjectDialog({ mode: "edit", project: next })
                  }
                  onDelete={(next) =>
                    setDeleteTarget({
                      kind: "project",
                      id: next.id,
                      name: next.name,
                    })
                  }
                  onToggle={(next) => void toggleProject(next)}
                />
              );
            })}
          </div>
        )}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {!desktop ? <MockEmpty kind="desktop" /> : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Button
            type="button"
            variant="ghost"
            className="mb-1 h-8 px-1 text-ink-muted"
            onClick={() => {
              setProjectId(null);
              setSelectedId(null);
            }}
          >
            <IconArrowLeft {...iconProps} aria-hidden />
            Mock projects
          </Button>
          <h1 className="m-0 font-(family-name:--font-brand) text-[clamp(1.35rem,3vw,1.75rem)] leading-tight font-bold tracking-[-0.035em] text-ink">
            {project.name}
          </h1>
          <p className="mt-1.5 mb-0 font-mono text-[0.8rem] text-ink-muted">
            {baseUrl}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[0.78rem] font-semibold text-ink"
            aria-live="polite"
          >
            <span
              className={
                run?.running
                  ? "size-2 rounded-full bg-fox"
                  : "size-2 rounded-full bg-ink-muted/50"
              }
              aria-hidden
            />
            {run?.running ? `Running · ${baseUrl}` : `Stopped · port ${project.port}`}
          </span>
          <Button
            type="button"
            className="h-[var(--control-h)]"
            disabled={!desktop}
            onClick={() => void toggleProject(project)}
          >
            {run?.running ? (
              <IconPlayerStop {...iconProps} aria-hidden />
            ) : (
              <IconPlayerPlay {...iconProps} aria-hidden />
            )}
            {run?.running ? "Stop" : "Start"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-[var(--control-h)]"
            onClick={() =>
              setProjectDialog({ mode: "edit", project })
            }
          >
            <IconPencil {...iconProps} aria-hidden />
            Settings
          </Button>
        </div>
      </div>

      <Tabs defaultValue="resources" className="min-h-0 flex-1">
        <TabsList>
          <TabsTrigger value="resources">Resources</TabsTrigger>
          <TabsTrigger value="env">Environment</TabsTrigger>
        </TabsList>
        <TabsContent value="resources" className="min-h-0">
          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
            <aside className="flex min-h-[16rem] flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-(--panel-shadow)">
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8"
                  onClick={() =>
                    setNodeDialog({
                      mode: "create-folder",
                      parentId: parentFolderId,
                    })
                  }
                >
                  <IconFolderPlus {...iconProps} aria-hidden />
                  Folder
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8"
                  onClick={() =>
                    setNodeDialog({
                      mode: "create-resource",
                      parentId: parentFolderId,
                    })
                  }
                >
                  <IconTable {...iconProps} aria-hidden />
                  Resource
                </Button>
              </div>
              {tree.length === 0 ? (
                <p className="m-0 px-1 py-6 text-center text-sm text-ink-muted">
                  No folders or resources yet.
                </p>
              ) : (
                <MockTree
                  nodes={tree}
                  selectedId={selectedId}
                  expandedIds={expandedIds}
                  actions={treeActions}
                />
              )}
            </aside>

            <section className="flex min-h-[16rem] min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface p-3 shadow-(--panel-shadow)">
              {resource ? (
                <ResourcePane
                  project={project}
                  resource={resource}
                  baseUrl={baseUrl}
                  onChange={(next) => void persistResource(next)}
                />
              ) : (
                <MockEmpty kind="resource" />
              )}
              <MockInspector
                logs={logs}
                onClear={() => {
                  void clearMockLogs(project.id);
                  setLogs([]);
                }}
              />
            </section>
          </div>
        </TabsContent>
        <TabsContent value="env">
          <div className="rounded-lg border border-line bg-surface p-3 shadow-(--panel-shadow)">
            <p className="mt-0 mb-3 text-[0.85rem] text-ink-muted">
              Paths, URLs, and templates resolve {"{{variable}}"} from this
              project’s environment.
            </p>
            <KvEditor
              rows={envRows}
              keyPlaceholder="variable"
              valuePlaceholder="value"
              onChange={(rows) => {
                setEnvRows(rows);
                void updateMockEnv(project.id, rowsToEnv(rows)).then(() =>
                  refresh(),
                );
              }}
            />
          </div>
        </TabsContent>
      </Tabs>
      {dialogs}
    </div>
  );
}

function ResourcePane({
  project,
  resource,
  baseUrl,
  onChange,
}: {
  project: MockProject;
  resource: MockResource;
  baseUrl: string;
  onChange: (resource: MockResource) => void;
}) {
  const parent = project.resources.find((item) => item.id === resource.parentId);
  const [draft, setDraft] = useState(resource);
  const resourceIdRef = useRef(resource.id);
  useEffect(() => {
    if (resourceIdRef.current !== resource.id) {
      resourceIdRef.current = resource.id;
      setDraft(resource);
    }
  }, [resource]);
  const resolvedPath = resolveMockPath(project, draft.path);
  function commit(next: MockResource) {
    setDraft(next);
    onChange(next);
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div>
        <h2 className="m-0 text-lg font-bold text-ink">{draft.name}</h2>
        <p className="mt-1 mb-0 font-mono text-[0.75rem] text-ink-muted">
          {resourceUrl(baseUrl, project, draft.path)}
        </p>
      </div>
      <Tabs defaultValue="schema" className="min-h-0">
        <TabsList>
          <TabsTrigger value="schema">Schema</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
          <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
        </TabsList>
        <TabsContent value="schema">
          <MockSchemaEditor
            resource={draft}
            parents={project.resources.map((item) => ({
              id: item.id,
              name: item.name,
            }))}
            onChange={commit}
          />
        </TabsContent>
        <TabsContent value="data">
          <MockDataTable resource={draft} onChange={commit} />
        </TabsContent>
        <TabsContent value="endpoints">
          <MockEndpoints
            resource={draft}
            basePath={`/${resolvedPath}`}
            nestedPath={
              parent
                ? nestedResourceUrl(
                    "",
                    project,
                    parent.path,
                    draft.path,
                  )
                : null
            }
            onChange={commit}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
