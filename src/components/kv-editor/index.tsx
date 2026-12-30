"use client";

import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { createKvRow, ensureTrailingKvRow } from "@/request/kv";
import type { KvRow } from "@/request/types";

type KvEditorProps = {
  rows: KvRow[];
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  onChange: (rows: KvRow[]) => void;
};

export function KvEditor({
  rows,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
  onChange,
}: KvEditorProps) {
  function update(id: string, patch: Partial<KvRow>) {
    onChange(
      ensureTrailingKvRow(
        rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      ),
    );
  }

  function remove(id: string) {
    const next = rows.filter((row) => row.id !== id);
    onChange(ensureTrailingKvRow(next.length ? next : [createKvRow()]));
  }

  return (
    <div className="flex min-h-0 flex-col gap-1.5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5 px-0.5 text-[0.7rem] font-semibold tracking-wide text-ink-muted uppercase">
        <span className="w-6" />
        <span>Key</span>
        <span>Value</span>
        <span className="w-8" />
      </div>
      {rows.map((row, index) => {
        const isTrailing = index === rows.length - 1 && !row.key && !row.value;
        return (
          <div
            key={row.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5"
          >
            <Checkbox
              checked={row.enabled}
              aria-label={`Enable row ${index + 1}`}
              onCheckedChange={(checked) =>
                update(row.id, { enabled: checked === true })
              }
            />
            <Input
              value={row.key}
              placeholder={keyPlaceholder}
              aria-label={`Key ${index + 1}`}
              onChange={(event) => update(row.id, { key: event.target.value })}
            />
            <Input
              value={row.value}
              placeholder={valuePlaceholder}
              aria-label={`Value ${index + 1}`}
              onChange={(event) => update(row.id, { value: event.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove row ${index + 1}`}
              disabled={isTrailing}
              onClick={() => remove(row.id)}
            >
              {isTrailing ? (
                <IconPlus size={16} stroke={1.75} aria-hidden />
              ) : (
                <IconTrash size={16} stroke={1.75} aria-hidden />
              )}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
