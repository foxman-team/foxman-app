"use client";

import { Button } from "@/components/ui/button";
import { formatDuration } from "@/request/format";
import type { HttpHistoryItem } from "@/request/types";

type HttpHistoryPanelProps = {
  items: HttpHistoryItem[];
  onRestore: (item: HttpHistoryItem) => void;
  onReplay: (item: HttpHistoryItem) => void;
  onClear: () => void;
};

export function HttpHistoryPanel({
  items,
  onRestore,
  onReplay,
  onClear,
}: HttpHistoryPanelProps) {
  if (items.length === 0) {
    return (
      <p className="m-0 text-sm text-ink-muted">
        Sent requests stay on this device. Replay one to fill the editor.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          Clear history
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2 py-1.5"
          >
            <span className="font-mono text-xs font-semibold text-fox">
              {item.method}
            </span>
            <span className="min-w-0 flex-1 truncate text-[0.78rem] text-ink">
              {item.url}
            </span>
            <span className="text-xs text-ink-muted">
              {item.status ?? "ERR"}
              {item.durationMs != null ? ` · ${formatDuration(item.durationMs)}` : ""}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRestore(item)}
            >
              Restore
            </Button>
            <Button type="button" size="sm" onClick={() => onReplay(item)}>
              Replay
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
