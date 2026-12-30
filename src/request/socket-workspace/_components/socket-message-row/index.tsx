"use client";

import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowUp,
  IconCopy,
  IconInfoCircle,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/request/clipboard";
import { toast } from "@/lib/toast";
import type { SocketLogEntry } from "@/request/types";
import { cn } from "@/lib/utils";

function displayBody(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return text;
  try {
    return JSON.stringify(JSON.parse(trimmed));
  } catch {
    return text;
  }
}

const KIND_META = {
  sent: {
    label: "Sent",
    icon: IconArrowUp,
    rail: "bg-fox",
    badge: "bg-fox/12 text-fox",
    tone: "text-fox",
  },
  received: {
    label: "Received",
    icon: IconArrowDown,
    rail: "bg-leaf",
    badge: "bg-leaf/12 text-leaf",
    tone: "text-leaf",
  },
  system: {
    label: "System",
    icon: IconInfoCircle,
    rail: "bg-ink-muted",
    badge: "bg-foreground/6 text-ink-muted",
    tone: "text-ink-muted",
  },
  error: {
    label: "Error",
    icon: IconAlertCircle,
    rail: "bg-destructive",
    badge: "bg-destructive/12 text-destructive",
    tone: "text-destructive",
  },
} as const;

function stamp(at: number) {
  return new Date(at).toLocaleTimeString();
}

export function SocketMessageRow({ entry }: { entry: SocketLogEntry }) {
  const meta = KIND_META[entry.kind];
  const Icon = meta.icon;
  const body =
    entry.kind === "sent" || entry.kind === "received"
      ? displayBody(entry.text)
      : entry.text;

  const compact = entry.kind === "system" || entry.kind === "error";

  async function copy() {
    try {
      await copyText(entry.text);
      toast.success("Message copied");
    } catch {
      toast.error("Could not copy the message.");
    }
  }

  return (
    <li className="relative overflow-hidden rounded-md border border-line bg-[var(--field-bg)]">
      <span
        className={cn("absolute inset-y-0 left-0 w-0.5", meta.rail)}
        aria-hidden
      />
      <div
        className={cn(
          "flex gap-2.5 px-3",
          compact ? "items-center py-1.5" : "items-start py-2",
        )}
      >
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-sm",
            compact ? undefined : "mt-0.5",
            meta.badge,
          )}
          aria-hidden
        >
          <Icon size={14} stroke={1.75} />
        </span>
        <div
          className={cn(
            "min-w-0 flex-1",
            compact ? "flex flex-wrap items-baseline gap-x-2 gap-y-0.5" : undefined,
          )}
        >
          <div className={cn("flex flex-wrap items-center gap-2", compact ? undefined : "mb-1")}>
            <span
              className={cn(
                "text-[0.68rem] font-semibold tracking-wide uppercase",
                meta.tone,
              )}
            >
              {meta.label}
            </span>
            <span className="text-[0.68rem] font-medium text-ink-muted">
              {stamp(entry.at)}
            </span>
            {entry.text ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-auto"
                aria-label="Copy message"
                onClick={() => void copy()}
              >
                <IconCopy size={14} stroke={1.75} aria-hidden />
              </Button>
            ) : null}
          </div>
          {body ? (
            <pre
              className={cn(
                "m-0 min-w-0 font-mono text-[0.78rem] leading-snug whitespace-pre-wrap text-ink",
                compact ? "flex-1" : undefined,
              )}
            >
              {body}
            </pre>
          ) : null}
        </div>
      </div>
    </li>
  );
}
