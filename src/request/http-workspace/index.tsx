"use client";

import {
  IconCopy,
  IconDeviceFloppy,
  IconDownload,
  IconPlayerStop,
  IconSend,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KvEditor } from "@/components/kv-editor";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { authIsConfigured } from "@/request/auth";
import { copyText } from "@/request/clipboard";
import {
  captureResponseCookies,
  clearCookies,
  loadCookies,
  removeCookie,
} from "@/request/cookies";
import { draftToCurl, parseCurl } from "@/request/curl";
import {
  clearHttpHistory,
  loadHttpHistory,
  pushHttpHistory,
  restoreHttpDraft,
} from "@/request/history";
import {
  cancelHttpRequest,
  composeHttpUrl,
  sendHttpRequest,
  validateHttpDraft,
} from "@/request/http";
import { EnvPicker } from "@/request/env-picker";
import { filledKvCount } from "@/request/kv";
import { resolveHttpDraft } from "@/request/resolveDraft";
import {
  DEFAULT_HTTP_DRAFT,
  loadHttpDraft,
  loadScratchEnvProjectId,
  normalizeTimeoutMs,
  saveHttpDraft,
  saveScratchEnvProjectId,
} from "@/request/store";
import type { EnvVar } from "@/request/vars";
import type { ProjectItem } from "@/projects/types";
import { HTTP_METHOD_CLASS } from "@/request/http-method";
import {
  HTTP_METHODS,
  type CookieRecord,
  type HttpDraft,
  type HttpHistoryItem,
  type HttpMethod,
  type HttpResponse,
} from "@/request/types";
import { HttpAuthPanel } from "./_components/http-auth-panel";
import { HttpBodyPanel } from "./_components/http-body-panel";
import { HttpHistoryPanel } from "./_components/http-history-panel";
import { HttpImportCurlDialog } from "./_components/http-import-curl-dialog";
import { HttpResponsePanel } from "./_components/http-response-panel";
import { HttpSettingsPanel } from "./_components/http-settings-panel";

function tabLabel(label: string, count: number) {
  return count > 0 ? `${label} ${count}` : label;
}

export type HttpWorkspaceProps = {
  persistScratch?: boolean;
  initialDraft?: HttpDraft;
  heading?: string;
  lede?: string;
  extraActions?: ReactNode;
  env?: EnvVar[];
  envProjects?: ProjectItem[];
  onDraftChange?: (draft: HttpDraft) => void;
  onSaveToProject?: (draft: HttpDraft) => void;
};

export function HttpWorkspace({
  persistScratch = true,
  initialDraft,
  heading = "HTTP",
  lede = "Send a request, then inspect status, timing, headers, cookies, and body.",
  extraActions,
  env,
  envProjects,
  onDraftChange,
  onSaveToProject,
}: HttpWorkspaceProps) {
  const [draft, setDraft] = useState<HttpDraft>(() =>
    initialDraft
      ? structuredClone(initialDraft)
      : persistScratch
        ? loadHttpDraft()
        : structuredClone(DEFAULT_HTTP_DRAFT),
  );
  const [urlError, setUrlError] = useState("");
  const [bodyError, setBodyError] = useState("");
  const [timeoutText, setTimeoutText] = useState(() =>
    String(
      (initialDraft ?? (persistScratch ? loadHttpDraft() : DEFAULT_HTTP_DRAFT))
        .settings.timeoutMs,
    ),
  );
  const [timeoutError, setTimeoutError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState<HttpResponse | null>(null);
  const [requestError, setRequestError] = useState("");
  const [history, setHistory] = useState<HttpHistoryItem[]>(() => loadHttpHistory());
  const [cookies, setCookies] = useState<CookieRecord[]>(() => loadCookies());
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(crypto.randomUUID());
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
    if (persistScratch) saveHttpDraft(draft);
    onDraftChangeRef.current?.(draft);
  }, [draft, persistScratch]);

  function patch(next: Partial<HttpDraft>) {
    setDraft((prev) => ({ ...prev, ...next }));
  }

  function timeoutIssue(value: string): string {
    const parsed = Number.parseInt(value.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 300_000) {
      return "Enter a timeout from 1 to 300000 ms.";
    }
    return "";
  }

  async function send(nextDraft = draft) {
    if (sending) return;
    if (!nextDraft.url.trim()) {
      setUrlError("Enter a request URL.");
      return;
    }
    const resolved = resolveHttpDraft(nextDraft, activeEnv);
    if (!resolved.ok) {
      setUrlError(resolved.error);
      return;
    }
    const error = validateHttpDraft(resolved.draft);
    if (error) {
      if (error === "Enter valid JSON.") setBodyError(error);
      else setUrlError(error);
      return;
    }
    const live = nextDraft === draft;
    if (live) {
      const timeoutMessage = timeoutIssue(timeoutText);
      if (timeoutMessage) {
        setTimeoutError(timeoutMessage);
        return;
      }
    }
    const ready = {
      ...resolved.draft,
      settings: {
        ...resolved.draft.settings,
        timeoutMs: live
          ? normalizeTimeoutMs(timeoutText)
          : resolved.draft.settings.timeoutMs,
      },
    };
    setUrlError("");
    setBodyError("");
    setTimeoutError("");
    setRequestError("");
    setSending(true);
    const controller = new AbortController();
    abortRef.current = controller;
    requestId.current = crypto.randomUUID();
    try {
      const result = await sendHttpRequest(ready, {
        id: requestId.current,
        signal: controller.signal,
      });
      setResponse(result);
      setCookies(
        captureResponseCookies(composeHttpUrl(ready) ?? ready.url, result.headers),
      );
      setHistory(
        pushHttpHistory({
          method: ready.method,
          url: nextDraft.url,
          status: result.status,
          durationMs: result.durationMs,
          error: "",
          draft: nextDraft,
        }),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed.";
      setResponse(null);
      setRequestError(message);
      setHistory(
        pushHttpHistory({
          method: ready.method,
          url: nextDraft.url,
          status: null,
          durationMs: null,
          error: message,
          draft: nextDraft,
        }),
      );
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  }

  async function cancel() {
    abortRef.current?.abort();
    await cancelHttpRequest(requestId.current);
  }

  async function copyCurl() {
    try {
      await copyText(draftToCurl(draft));
      toast.success("cURL copied");
    } catch {
      toast.error("Could not copy cURL.");
    }
  }

  function importCurl(command: string) {
    const next = parseCurl(command);
    setDraft(next);
    setTimeoutText(String(next.settings.timeoutMs));
    toast.success("cURL imported");
  }

  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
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
              id="http-env-project"
              projects={envProjects}
              value={scratchEnvId}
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
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportOpen(true)}
          >
            <IconDownload size={16} stroke={1.75} aria-hidden />
            Import cURL
          </Button>
          <Button type="button" variant="outline" onClick={() => void copyCurl()}>
            <IconCopy size={16} stroke={1.75} aria-hidden />
            Copy cURL
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <form
          className="@container flex min-h-0 min-w-0 shrink-0 flex-col gap-3 overflow-auto rounded-lg border border-line bg-surface p-3 shadow-(--panel-shadow) backdrop-blur-md"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (sending) void cancel();
            else void send();
          }}
        >
        <div className="flex flex-col gap-2 @min-[32rem]:flex-row @min-[32rem]:items-start">
          <Field className="@min-[32rem]:w-36" label="Method" htmlFor="http-method">
            <Select
              value={draft.method}
              onValueChange={(value) => patch({ method: value as HttpMethod })}
            >
              <SelectTrigger id="http-method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HTTP_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    <span className={cn("font-semibold", HTTP_METHOD_CLASS[method])}>
                      {method}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            className="min-w-0 flex-1"
            label="URL"
            htmlFor="http-url"
            error={urlError}
          >
            <Input
              id="http-url"
              value={draft.url}
              placeholder="https://api.example.com/tasks"
              onChange={(event) => {
                patch({ url: event.target.value });
                if (urlError) setUrlError("");
              }}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  if (sending) void cancel();
                  else void send();
                }
              }}
            />
          </Field>
          <div className="flex flex-col gap-1.5 @min-[32rem]:w-auto">
            <span
              className="hidden text-[0.8125rem] font-medium @min-[32rem]:invisible @min-[32rem]:block"
              aria-hidden
            >
              Send
            </span>
            {sending ? (
              <Button
                type="submit"
                variant="outline"
                className="h-[var(--control-h)] w-full @min-[32rem]:w-auto"
              >
                <IconPlayerStop size={16} stroke={1.75} aria-hidden />
                <span>Cancel</span>
              </Button>
            ) : (
              <Button
                type="submit"
                className="h-[var(--control-h)] w-full @min-[32rem]:w-auto"
              >
                <IconSend size={16} stroke={1.75} aria-hidden />
                <span>Send</span>
              </Button>
            )}
          </div>
        </div>

        <Tabs defaultValue="params">
          <TabsList className="h-auto w-full max-w-full flex-wrap justify-start">
            <TabsTrigger value="params">
              {tabLabel("Params", filledKvCount(draft.params))}
            </TabsTrigger>
            <TabsTrigger value="auth">
              {authIsConfigured(draft.auth) ? "Auth ·" : "Auth"}
            </TabsTrigger>
            <TabsTrigger value="headers">
              {tabLabel("Headers", filledKvCount(draft.headers))}
            </TabsTrigger>
            <TabsTrigger value="body">Body</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="history">
              {tabLabel("History", history.length)}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="params" className="pt-3">
            <KvEditor
              rows={draft.params}
              keyPlaceholder="page"
              valuePlaceholder="1"
              onChange={(params) => patch({ params })}
            />
          </TabsContent>
          <TabsContent value="auth" className="pt-3">
            <HttpAuthPanel
              auth={draft.auth}
              onChange={(auth) => patch({ auth })}
            />
          </TabsContent>
          <TabsContent value="headers" className="pt-3">
            <KvEditor
              rows={draft.headers}
              keyPlaceholder="Authorization"
              valuePlaceholder="Bearer …"
              onChange={(headers) => patch({ headers })}
            />
          </TabsContent>
          <TabsContent value="body" className="pt-3">
            <HttpBodyPanel
              draft={draft}
              bodyError={bodyError}
              onChange={(next) => {
                patch(next);
                if (bodyError) setBodyError("");
              }}
            />
          </TabsContent>
          <TabsContent value="settings" className="pt-3">
            <HttpSettingsPanel
              settings={draft.settings}
              timeoutText={timeoutText}
              timeoutError={timeoutError}
              cookies={cookies}
              onTimeoutTextChange={(value) => {
                setTimeoutText(value);
                const parsed = Number.parseInt(value.trim(), 10);
                if (Number.isFinite(parsed)) {
                  patch({
                    settings: { ...draft.settings, timeoutMs: parsed },
                  });
                }
                if (timeoutError) setTimeoutError("");
              }}
              onSettingsChange={(settings) => patch({ settings })}
              onClearCookies={() => {
                clearCookies();
                setCookies([]);
              }}
              onRemoveCookie={(id) => {
                removeCookie(id);
                setCookies(loadCookies());
              }}
            />
          </TabsContent>
          <TabsContent value="history" className="pt-3">
            <HttpHistoryPanel
              items={history}
              onRestore={(item) => {
                const next = restoreHttpDraft(item);
                setDraft(next);
                setTimeoutText(String(next.settings.timeoutMs));
              }}
              onReplay={(item) => {
                const next = restoreHttpDraft(item);
                setDraft(next);
                setTimeoutText(String(next.settings.timeoutMs));
                void send(next);
              }}
              onClear={() => {
                clearHttpHistory();
                setHistory([]);
              }}
            />
          </TabsContent>
        </Tabs>
      </form>

      <HttpResponsePanel
        sending={sending}
        requestError={requestError}
        response={response}
        requestUrl={draft.url}
      />
      </div>

      <HttpImportCurlDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={importCurl}
      />
    </div>
  );
}
