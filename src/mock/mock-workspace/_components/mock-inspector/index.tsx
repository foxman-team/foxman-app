"use client";

import { Button } from "@/components/ui/button";
import type { MockLogEntry } from "@/mock/types";

type MockInspectorProps = {
  logs: MockLogEntry[];
  onClear: () => void;
};

export function MockInspector({ logs, onClear }: MockInspectorProps) {
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-[0.82rem] font-semibold text-ink">Request log</p>
        <Button type="button" variant="outline" className="h-8" onClick={onClear}>
          Clear
        </Button>
      </div>
      {logs.length === 0 ? (
        <p className="m-0 text-sm text-ink-muted">
          Hits against the running server appear here.
        </p>
      ) : (
        <ul className="m-0 flex max-h-64 list-none flex-col gap-1 overflow-auto p-0">
          {logs.map((entry) => (
            <li
              key={entry.id}
              className="rounded-sm border border-line bg-[var(--field-bg)] px-2 py-1.5 font-mono text-[0.75rem] text-ink"
            >
              <span className="font-semibold">{entry.method}</span> {entry.path}{" "}
              <span className="text-ink-muted">
                {entry.status} · {entry.durationMs}ms
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
