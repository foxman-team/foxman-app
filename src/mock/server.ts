import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "@/lib/utils";
import {
  isValidBindHost,
  loadServerPrefs,
  normalizeBindHost,
  saveServerPrefs,
  type ServerPrefs,
} from "@/settings/serverPrefs";
import type { MockLogEntry, ServerStatus } from "./types";

const STOPPED: ServerStatus = { running: false, projects: [] };

export function desktopServerAvailable(): boolean {
  return isTauriRuntime();
}

export async function syncServerPrefs(): Promise<ServerPrefs> {
  const local = loadServerPrefs();
  if (!isTauriRuntime()) return local;
  try {
    const remote = (await invoke("server_prefs_load")) as { host?: string };
    if (typeof remote.host === "string" && isValidBindHost(remote.host)) {
      const prefs = { host: normalizeBindHost(remote.host) };
      saveServerPrefs(prefs);
      return prefs;
    }
    await invoke("server_prefs_save", { prefs: local });
    return local;
  } catch {
    return local;
  }
}

export async function persistServerPrefs(prefs: ServerPrefs): Promise<void> {
  saveServerPrefs(prefs);
  if (!isTauriRuntime()) return;
  await invoke("server_prefs_save", { prefs });
}

export async function startMockServer(projectId: string): Promise<ServerStatus> {
  if (!isTauriRuntime()) {
    throw new Error("The mock server runs in the desktop app.");
  }
  return (await invoke("server_start", { projectId })) as ServerStatus;
}

export async function stopMockServer(projectId: string): Promise<ServerStatus> {
  if (!isTauriRuntime()) return STOPPED;
  return (await invoke("server_stop", { projectId })) as ServerStatus;
}

export async function readMockServerStatus(): Promise<ServerStatus> {
  if (!isTauriRuntime()) return STOPPED;
  try {
    return (await invoke("server_status")) as ServerStatus;
  } catch {
    return STOPPED;
  }
}

export function projectRunStatus(
  status: ServerStatus,
  projectId: string,
) {
  return status.projects.find((item) => item.id === projectId) ?? null;
}

export async function loadMockLogs(projectId?: string): Promise<MockLogEntry[]> {
  if (!isTauriRuntime()) return [];
  try {
    return (await invoke("mock_logs", {
      projectId: projectId ?? null,
    })) as MockLogEntry[];
  } catch {
    return [];
  }
}

export async function clearMockLogs(projectId?: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("mock_clear_logs", { projectId: projectId ?? null });
}
