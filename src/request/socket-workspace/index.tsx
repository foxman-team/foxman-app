"use client";

import {
  IconChevronDown,
  IconDeviceFloppy,
  IconPlugConnected,
  IconRefresh,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KvEditor } from "@/components/kv-editor";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnvPicker } from "@/request/env-picker";
import { filledKvCount } from "@/request/kv";
import { resolveSocketDraft } from "@/request/resolveDraft";
import {
  DEFAULT_SOCKET_DRAFT,
  loadScratchEnvProjectId,
  loadSocketDraft,
  saveScratchEnvProjectId,
  saveSocketDraft,
} from "@/request/store";
import type { EnvVar } from "@/request/vars";
import type { ProjectItem } from "@/projects/types";
import {
  connectSocket,
  disconnectSocket,
  pingSocket,
  sendSocketMessage,
  validateSocketDraft,
  validateSocketMessage,
} from "@/request/socket";
import type {
  SocketDraft,
  SocketLogEntry,
  SocketLogKind,
  SocketMessageMode,
} from "@/request/types";
import { SocketMessages } from "./_components/socket-messages";

function tabLabel(label: string, count: number) {
  return count > 0 ? `${label} ${count}` : label;
}

export type SocketWorkspaceProps = {
  persistScratch?: boolean;
  initialDraft?: SocketDraft;
  heading?: string;
  lede?: string;
  extraActions?: ReactNode;
  env?: EnvVar[];
  envProjects?: ProjectItem[];
  onDraftChange?: (draft: SocketDraft) => void;
  onSaveToProject?: (draft: SocketDraft) => void;
};

export function SocketWorkspace({
  persistScratch = true,
  initialDraft,
  heading = "WebSocket",
  lede = "Connect, send, ping, and watch the live transcript.",
  extraActions,
  env,
  envProjects,
  onDraftChange,
  onSaveToProject,
}: SocketWorkspaceProps) {
  const [draft, setDraft] = useState<SocketDraft>(() =>
    initialDraft
      ? structuredClone(initialDraft)
      : persistScratch
        ? loadSocketDraft()
        : structuredClone(DEFAULT_SOCKET_DRAFT),
  );
  const [urlError, setUrlError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<SocketLogEntry[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [kindFilter, setKindFilter] = useState<SocketLogKind | "all">("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const sessionId = useRef(crypto.randomUUID());
  const unlisten = useRef<(() => void) | null>(null);
  const hadSession = useRef(false);
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;
  const [scratchEnvId, setScratchEnvId] = useState<string | null>(() =>
    persistScratch ? loadScratchEnvProjectId() : null,
  );
  const activeEnv =
    env ??
    envProjects?.find((project) => project.id === scratchEnvId)?.env ??
    [];

  useEffect(() => {
    if (persistScratch) saveSocketDraft(draft);
    onDraftChangeRef.current?.(draft);
  }, [draft, persistScratch]);

  useEffect(() => {
    return () => {
      unlisten.current?.();
      void disconnectSocket(sessionId.current);
    };
  }, []);

  function push(kind: SocketLogEntry["kind"], text: string) {
    setLog((prev) =>
      [
        ...prev,
        { id: crypto.randomUUID(), kind, text, at: Date.now() },
      ].slice(-400),
    );
  }

  async function connect() {
    if (!draft.url.trim()) {
      setUrlError("Enter a WebSocket URL.");
      return;
    }
    const resolved = resolveSocketDraft(draft, activeEnv);
    if (!resolved.ok) {
      setUrlError(resolved.error);
      return;
    }
    const error = validateSocketDraft(resolved.draft);
    if (error) {
      setUrlError(error);
      return;
    }
    setUrlError("");
    setBusy(true);
    try {
      unlisten.current?.();
      sessionId.current = crypto.randomUUID();
      unlisten.current = await connectSocket(
        sessionId.current,
        resolved.draft,
        (event) => {
          if (event.kind === "open") {
            setConnected(true);
            hadSession.current = true;
            push(
              "system",
              event.data ? `Connected (${event.data})` : "Connected",
            );
          } else if (event.kind === "message") {
            push("received", event.data);
          } else if (event.kind === "ping") {
            push("system", event.data === "sent" ? "Ping sent" : `Ping ${event.data}`);
          } else if (event.kind === "pong") {
            push("system", event.data ? `Pong ${event.data}` : "Pong");
          } else if (event.kind === "error") {
            push("error", event.data || "WebSocket error.");
          } else if (event.kind === "close") {
            setConnected(false);
            push("system", event.data ? `Closed: ${event.data}` : "Disconnected");
          }
        },
      );
    } catch (err) {
      setConnected(false);
      push("error", err instanceof Error ? err.message : "Could not connect.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await disconnectSocket(sessionId.current);
      unlisten.current?.();
      unlisten.current = null;
      setConnected(false);
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!connected) return;
    const resolved = resolveSocketDraft(draft, activeEnv);
    if (!resolved.ok) {
      setMessageError(resolved.error);
      return;
    }
    const error = validateSocketMessage(
      resolved.draft.message,
      resolved.draft.messageMode,
    );
    if (error) {
      setMessageError(error);
      return;
    }
    setMessageError("");
    try {
      await sendSocketMessage(sessionId.current, resolved.draft.message);
      push("sent", resolved.draft.message);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Could not send.");
    }
  }

  async function ping() {
    try {
      await pingSocket(sessionId.current);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Could not ping.");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-(family-name:--font-brand) text-[clamp(1.5rem,3.5vw,1.9rem)] leading-tight font-bold tracking-[-0.035em] text-ink">
            {heading}
          </h1>
          <p className="mt-1 mb-0 max-w-2xl text-[0.85rem] leading-snug text-ink-muted">
            {lede}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {persistScratch && envProjects ? (
            <EnvPicker
              id="socket-env-project"
              projects={envProjects}
              value={scratchEnvId}
              disabled={connected}
              onChange={(id) => {
                setScratchEnvId(id);
                saveScratchEnvProjectId(id);
              }}
            />
          ) : null}
          {extraActions}
          {onSaveToProject ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onSaveToProject(draft)}
            >
              <IconDeviceFloppy size={16} stroke={1.75} aria-hidden />
              Save to project
            </Button>
          ) : null}
        </div>
      </div>

      <form
        className="flex shrink-0 flex-col gap-3 rounded-lg border border-line bg-surface p-3 shadow-(--panel-shadow)"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (connected) void disconnect();
          else void connect();
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <Field
            className="min-w-0 flex-1"
            label="URL"
            htmlFor="socket-url"
            error={urlError}
          >
            <Input
              id="socket-url"
              value={draft.url}
              placeholder="wss://echo.example/socket"
              title="Use ws:// or wss://. Handshake headers are sent from the desktop runtime."
              disabled={connected}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, url: event.target.value }));
                if (urlError) setUrlError("");
              }}
            />
          </Field>
          <div className="flex gap-2 sm:contents">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-auto sm:flex-none">
              <span
                className="hidden text-[0.8125rem] font-medium sm:invisible sm:block"
                aria-hidden
              >
                Details
              </span>
              <Button
                type="button"
                variant="outline"
                className="h-[var(--control-h)] w-full sm:w-auto"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((open) => !open)}
              >
                <IconChevronDown
                  size={16}
                  stroke={1.75}
                  className={detailsOpen ? "rotate-180" : undefined}
                  aria-hidden
                />
                <span>Details</span>
              </Button>
            </div>
            {!connected && hadSession.current ? (
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-auto sm:flex-none">
                <span
                  className="hidden text-[0.8125rem] font-medium sm:invisible sm:block"
                  aria-hidden
                >
                  Reconnect
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-[var(--control-h)] w-full sm:w-auto"
                  disabled={busy}
                  onClick={() => void connect()}
                >
                  <IconRefresh size={16} stroke={1.75} aria-hidden />
                  <span>Reconnect</span>
                </Button>
              </div>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-auto sm:flex-none">
              <span
                className="hidden text-[0.8125rem] font-medium sm:invisible sm:block"
                aria-hidden
              >
                Connect
              </span>
              <Button
                type="submit"
                variant={connected ? "outline" : "default"}
                className="h-[var(--control-h)] w-full sm:w-auto"
                disabled={busy}
              >
                <IconPlugConnected size={16} stroke={1.75} aria-hidden />
                <span>{connected ? "Disconnect" : busy ? "Connecting…" : "Connect"}</span>
              </Button>
            </div>
          </div>
        </div>
        {detailsOpen ? (
          <Tabs defaultValue="params">
            <TabsList className="h-auto w-full max-w-full flex-wrap justify-start">
              <TabsTrigger value="params">
                {tabLabel("Params", filledKvCount(draft.params))}
              </TabsTrigger>
              <TabsTrigger value="headers">
                {tabLabel("Headers", filledKvCount(draft.headers))}
              </TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>
            <TabsContent value="params" className="pt-3">
              <KvEditor
                rows={draft.params}
                keyPlaceholder="token"
                valuePlaceholder="abc"
                onChange={(params) => setDraft((prev) => ({ ...prev, params }))}
              />
            </TabsContent>
            <TabsContent value="headers" className="pt-3">
              <KvEditor
                rows={draft.headers}
                keyPlaceholder="Authorization"
                valuePlaceholder="Bearer …"
                onChange={(headers) =>
                  setDraft((prev) => ({ ...prev, headers }))
                }
              />
            </TabsContent>
            <TabsContent value="settings" className="pt-3">
              <Field
                label="Subprotocols"
                htmlFor="socket-protocols"
                hint="Comma-separated values sent as Sec-WebSocket-Protocol."
              >
                <Input
                  id="socket-protocols"
                  value={draft.subprotocols}
                  placeholder="chat, json"
                  disabled={connected}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      subprotocols: event.target.value,
                    }))
                  }
                />
              </Field>
            </TabsContent>
          </Tabs>
        ) : null}
      </form>

      <SocketMessages
        connected={connected}
        log={log}
        message={draft.message}
        messageMode={draft.messageMode}
        messageError={messageError}
        filter={filter}
        kindFilter={kindFilter}
        autoScroll={autoScroll}
        onMessageChange={(message) => {
          setDraft((prev) => ({ ...prev, message }));
          if (messageError) setMessageError("");
        }}
        onMessageModeChange={(messageMode: SocketMessageMode) =>
          setDraft((prev) => ({ ...prev, messageMode }))
        }
        onFilterChange={setFilter}
        onKindFilterChange={setKindFilter}
        onAutoScrollChange={setAutoScroll}
        onSend={() => {
          void send();
        }}
        onPing={() => {
          void ping();
        }}
        onClear={() => setLog([])}
      />
    </div>
  );
}
