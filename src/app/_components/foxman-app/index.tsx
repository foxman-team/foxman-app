"use client";

import { useEffect, useState } from "react";
import { Atmosphere } from "@/components/atmosphere";
import { CommandPalette } from "@/components/command-palette";
import { UpdateAvailableDialog } from "@/components/update-available-dialog";
import { useLockGuards } from "@/hooks/useLockGuards";
import { useTheme } from "@/hooks/useTheme";
import {
  checkForUpdates,
  openReleasePage,
  skipVersion,
  type LatestRelease,
} from "@/lib/updates";
import { toast } from "@/lib/toast";
import { APP_VERSION } from "@/lib/version";
import type { CollectionKind } from "@/projects/collection";
import { savedRequestNode } from "@/projects/project-workspace";
import { ProjectsPage } from "@/projects/projects-page";
import { SaveToProjectDialog } from "@/projects/save-to-project-dialog";
import { loadProjects, persistAddNode } from "@/projects/store";
import type { ProjectItem } from "@/projects/types";
import { MockWorkspace } from "@/mock/mock-workspace";
import {
  persistServerPrefs,
  readMockServerStatus,
  syncServerPrefs,
} from "@/mock/server";
import type { ServerStatus } from "@/mock/types";
import { HttpWorkspace } from "@/request/http-workspace";
import { SocketWorkspace } from "@/request/socket-workspace";
import type { HttpDraft, SocketDraft } from "@/request/types";
import { loadAppView, saveAppView } from "@/request/store";
import type { AppView } from "@/request/types";
import { LockScreen } from "@/security/lock-screen";
import { hasMasterPassword } from "@/security/masterPassword";
import {
  loadSecurityPrefs,
  saveSecurityPrefs,
  type SecurityPrefs,
} from "@/security/prefs";
import { SettingsDialog } from "@/settings/settings-dialog";
import { loadServerPrefs, type ServerPrefs } from "@/settings/serverPrefs";
import { AppHeader } from "./_components/app-header";

export function FoxmanApp() {
  const { theme, setTheme, label: themeLabel } = useTheme();
  const [locked, setLocked] = useState(() => hasMasterPassword());
  const [securityEnabled, setSecurityEnabled] = useState(() =>
    hasMasterPassword(),
  );
  const [securityPrefs, setSecurityPrefs] = useState<SecurityPrefs>(() =>
    loadSecurityPrefs(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [serverPrefs, setServerPrefs] = useState<ServerPrefs>(() =>
    loadServerPrefs(),
  );
  const [projects, setProjects] = useState<ProjectItem[]>(
    () => loadProjects().items,
  );
  const [createNonce, setCreateNonce] = useState(0);
  const [editProject, setEditProject] = useState<ProjectItem | null>(null);
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [createRequestNonce, setCreateRequestNonce] = useState(0);
  const [createRequestKind, setCreateRequestKind] =
    useState<CollectionKind | null>(null);
  const [saveDraft, setSaveDraft] = useState<
    | { kind: "http"; draft: HttpDraft }
    | { kind: "socket"; draft: SocketDraft }
    | null
  >(null);
  const [updatePrompt, setUpdatePrompt] = useState<LatestRelease | null>(null);
  const [view, setView] = useState<AppView>(() => loadAppView());
  const [mockStatus, setMockStatus] = useState<ServerStatus>({
    running: false,
    projects: [],
  });

  const overlayOpen =
    settingsOpen || commandPaletteOpen || updatePrompt !== null || saveDraft !== null;

  useLockGuards({
    enabled: securityEnabled && !locked,
    suspended: overlayOpen,
    prefs: securityPrefs,
    onLock: () => setLocked(true),
  });

  useEffect(() => {
    void syncServerPrefs().then(setServerPrefs);
    void readMockServerStatus().then(setMockStatus);
    const id = window.setInterval(() => {
      void readMockServerStatus().then(setMockStatus);
    }, 2000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await checkForUpdates();
      if (cancelled) return;
      if (result.status === "available" && !result.skipped) {
        setUpdatePrompt(result.latest);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (locked) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
        return;
      }
      if (key === "l" && securityEnabled) {
        e.preventDefault();
        setLocked(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locked, securityEnabled]);

  function changeServerPrefs(prefs: ServerPrefs) {
    void persistServerPrefs(prefs);
    setServerPrefs(prefs);
    if (mockStatus.running && prefs.host !== serverPrefs.host) {
      toast.info("Restart running mock projects to use the new bind host.");
    }
  }

  function changeSecurityPrefs(prefs: SecurityPrefs) {
    saveSecurityPrefs(prefs);
    setSecurityPrefs(prefs);
  }

  function refreshSecurity() {
    setSecurityEnabled(hasMasterPassword());
  }

  function changeView(next: AppView) {
    setView(next);
    saveAppView(next);
  }

  if (locked) {
    return (
      <LockScreen
        theme={theme}
        themeLabel={themeLabel}
        onSelectTheme={setTheme}
        onUnlock={() => setLocked(false)}
      />
    );
  }

  return (
    <div className="relative flex h-full min-h-full flex-col overflow-hidden">
      <Atmosphere />
      <AppHeader
        view={view}
        theme={theme}
        themeLabel={themeLabel}
        securityEnabled={securityEnabled}
        serverRunning={mockStatus.running}
        onSelectView={changeView}
        onSelectTheme={setTheme}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLock={() => setLocked(true)}
      />

      <div
        className={
          (view === "projects" && openProjectId) || view === "mock"
            ? "relative z-10 flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-[clamp(1rem,3vw,2rem)] pt-4 pb-[clamp(1rem,2.5vw,1.75rem)] motion-safe:animate-panel-rise"
            : "relative z-10 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[clamp(1rem,3vw,2rem)] pt-4 pb-[clamp(1rem,2.5vw,1.75rem)] motion-safe:animate-panel-rise"
        }
      >
        {view === "projects" ? (
          <ProjectsPage
            shortcutsSuspended={overlayOpen}
            createNonce={createNonce}
            openProjectId={openProjectId}
            openNonce={openNonce}
            createRequestNonce={createRequestNonce}
            createRequestKind={createRequestKind}
            editProject={editProject}
            onEditHandled={() => setEditProject(null)}
            onOpenProjectIdChange={setOpenProjectId}
            onProjectsChange={setProjects}
          />
        ) : null}
        {view === "mock" ? (
          <MockWorkspace
            bindHost={serverPrefs.host}
            onStatusChange={setMockStatus}
          />
        ) : null}
        {view === "http" ? (
          <HttpWorkspace
            envProjects={projects}
            onSaveToProject={(draft) => setSaveDraft({ kind: "http", draft })}
          />
        ) : null}
        {view === "socket" ? (
          <SocketWorkspace
            envProjects={projects}
            onSaveToProject={(draft) => setSaveDraft({ kind: "socket", draft })}
          />
        ) : null}
      </div>

      <SettingsDialog
        open={settingsOpen}
        theme={theme}
        serverPrefs={serverPrefs}
        securityEnabled={securityEnabled}
        securityPrefs={securityPrefs}
        onThemeChange={setTheme}
        onChangeServerPrefs={changeServerPrefs}
        onSecurityChange={refreshSecurity}
        onSecurityPrefsChange={changeSecurityPrefs}
        onClose={() => setSettingsOpen(false)}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        projects={projects}
        onOpenProject={(project) => {
          changeView("projects");
          setOpenProjectId(project.id);
          setOpenNonce((n) => n + 1);
        }}
        onOpenNewProject={() => {
          changeView("projects");
          setCreateNonce((n) => n + 1);
        }}
        onNewHttpRequest={
          openProjectId
            ? () => {
                changeView("projects");
                setCreateRequestKind("http");
                setCreateRequestNonce((n) => n + 1);
              }
            : undefined
        }
        onNewSocketRequest={
          openProjectId
            ? () => {
                changeView("projects");
                setCreateRequestKind("socket");
                setCreateRequestNonce((n) => n + 1);
              }
            : undefined
        }
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenMock={() => changeView("mock")}
        onOpenHttp={() => changeView("http")}
        onOpenSocket={() => changeView("socket")}
        onLock={securityEnabled ? () => setLocked(true) : undefined}
        securityEnabled={securityEnabled}
        theme={theme}
        onSelectTheme={setTheme}
      />

      <SaveToProjectDialog
        open={saveDraft !== null}
        kind={saveDraft?.kind ?? "http"}
        projects={projects}
        defaultName={
          saveDraft?.kind === "socket" ? "Saved WebSocket" : "Saved request"
        }
        onClose={() => setSaveDraft(null)}
        onSubmit={(input) => {
          if (!saveDraft) return { ok: false, error: "Nothing to save." };
          if (projects.length === 0) {
            return { ok: false, error: "Create a project first." };
          }
          const node = savedRequestNode(
            saveDraft.kind,
            input.name,
            saveDraft.draft,
          );
          const result = persistAddNode(input.projectId, input.folderId, node);
          if (result.ok) {
            setProjects(loadProjects().items);
            toast.success(`Saved “${input.name}”`);
          }
          return result;
        }}
      />

      <UpdateAvailableDialog
        open={updatePrompt !== null}
        currentVersion={APP_VERSION}
        latest={updatePrompt}
        onOpenRelease={() => {
          const url = updatePrompt?.htmlUrl;
          setUpdatePrompt(null);
          if (url) {
            void openReleasePage(url);
          }
        }}
        onLater={() => setUpdatePrompt(null)}
        onSkip={() => {
          if (updatePrompt) skipVersion(updatePrompt.version);
          setUpdatePrompt(null);
        }}
      />
    </div>
  );
}
