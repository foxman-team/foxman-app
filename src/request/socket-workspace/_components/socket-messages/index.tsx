"use client";

import { IconEraser, IconMessage, IconSend } from "@tabler/icons-react";
import { useEffect, useMemo, useRef } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn, isTauriRuntime } from "@/lib/utils";
import type { SocketLogEntry, SocketLogKind, SocketMessageMode } from "@/request/types";
import { SocketMessageRow } from "../socket-message-row";

type SocketMessagesProps = {
  connected: boolean;
  log: SocketLogEntry[];
  message: string;
  messageMode: SocketMessageMode;
  messageError: string;
  filter: string;
  kindFilter: SocketLogKind | "all";
  autoScroll: boolean;
  onMessageChange: (value: string) => void;
  onMessageModeChange: (mode: SocketMessageMode) => void;
  onFilterChange: (value: string) => void;
  onKindFilterChange: (value: SocketLogKind | "all") => void;
  onAutoScrollChange: (value: boolean) => void;
  onSend: () => void;
  onPing: () => void;
  onClear: () => void;
};

export function SocketMessages({
  connected,
  log,
  message,
  messageMode,
  messageError,
  filter,
  kindFilter,
  autoScroll,
  onMessageChange,
  onMessageModeChange,
  onFilterChange,
  onKindFilterChange,
  onAutoScrollChange,
  onSend,
  onPing,
  onClear,
}: SocketMessagesProps) {
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return log.filter((entry) => {
      if (kindFilter !== "all" && entry.kind !== kindFilter) return false;
      if (!needle) return true;
      return entry.text.toLowerCase().includes(needle);
    });
  }, [filter, kindFilter, log]);

  useEffect(() => {
    if (!autoScroll) return;
    const node = transcriptRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [autoScroll, visible.length]);

  return (
    <section className="flex min-h-[18rem] flex-1 flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-(--panel-shadow)">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="m-0 text-sm font-semibold text-ink">Messages</h2>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-[0.68rem] font-semibold",
              connected
                ? "bg-success/12 text-success"
                : "bg-foreground/6 text-ink-muted",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                connected ? "bg-success" : "bg-ink-muted",
              )}
              aria-hidden
            />
            {connected ? "Connected" : "Disconnected"}
          </span>
          {log.length > 0 ? (
            <span className="text-[0.68rem] font-medium text-ink-muted">
              {visible.length}/{log.length}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            value={filter}
            placeholder="Filter messages"
            aria-label="Filter messages"
            className="h-8 w-40"
            onChange={(event) => onFilterChange(event.target.value)}
          />
          <Select
            value={kindFilter}
            onValueChange={(value) =>
              onKindFilterChange(value as SocketLogKind | "all")
            }
          >
            <SelectTrigger className="h-8 w-28" aria-label="Message kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="received">Received</SelectItem>
              <SelectItem value="system">System</SelectItem>
              <SelectItem value="error">Errors</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Switch
              size="sm"
              checked={autoScroll}
              onCheckedChange={(checked) => onAutoScrollChange(checked === true)}
            />
            Auto-scroll
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-ink-muted"
            disabled={!connected || !isTauriRuntime()}
            title={
              isTauriRuntime()
                ? "Send a ping frame"
                : "Ping is available in the desktop app."
            }
            onClick={onPing}
          >
            Ping
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-ink-muted"
            disabled={log.length === 0}
            onClick={onClear}
          >
            <IconEraser size={16} stroke={1.75} aria-hidden />
            <span>Clear</span>
          </Button>
        </div>
      </div>

      <div
        ref={transcriptRef}
        className="min-h-0 flex-1 overflow-auto px-3 py-2 [scrollbar-width:thin] [scroll-padding-block:0.5rem]"
        aria-live="polite"
      >
        {log.length === 0 ? (
          <div className="flex min-h-[8rem] flex-col items-center justify-center gap-1.5 px-4 py-6 text-center">
            <span className="grid size-8 place-items-center rounded-full bg-fox/10 text-fox">
              <IconMessage size={16} stroke={1.75} aria-hidden />
            </span>
            <p className="m-0 text-sm font-semibold text-ink">No messages yet</p>
            <p className="m-0 max-w-xs text-xs leading-snug text-ink-muted">
              {connected
                ? "Send a message to start the transcript."
                : "Connect to a socket, then send a message to start the transcript."}
            </p>
          </div>
        ) : visible.length === 0 ? (
          <p className="m-0 px-2 py-6 text-center text-sm text-ink-muted">
            No messages match this filter.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {visible.map((entry) => (
              <SocketMessageRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </div>

      <form
        className="shrink-0 border-t border-line px-3 py-2.5"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSend();
        }}
      >
        <div className="mb-2 flex items-center gap-2">
          <Select
            value={messageMode}
            onValueChange={(value) =>
              onMessageModeChange(value as SocketMessageMode)
            }
          >
            <SelectTrigger className="h-8 w-24" aria-label="Message format">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Text</SelectItem>
              <SelectItem value="json">JSON</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-stretch gap-2">
          <label className="sr-only" htmlFor="socket-message">
            Message
          </label>
          <Field
            className="min-w-0 flex-1"
            htmlFor="socket-message"
            error={messageError}
          >
            <Textarea
              id="socket-message"
              value={message}
              disabled={!connected}
              placeholder={messageMode === "json" ? '{"type":"ping"}' : "Message"}
              title="⌘/Ctrl+Enter to send"
              className="min-h-11 max-h-20 resize-none font-mono text-[0.8rem]"
              onChange={(event) => onMessageChange(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  onSend();
                }
              }}
            />
          </Field>
          <Button
            type="submit"
            className="h-auto min-h-11 shrink-0 self-stretch"
            disabled={!connected || !message.trim()}
          >
            <IconSend size={16} stroke={1.75} aria-hidden />
            <span>Send</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
