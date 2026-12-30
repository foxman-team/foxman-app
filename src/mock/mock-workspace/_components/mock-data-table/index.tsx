"use client";

import { IconDownload, IconPlus, IconTrash, IconUpload } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generateRecords } from "@/mock/generators";
import type { MockRecord, MockResource } from "@/mock/types";
import { toast } from "@/lib/toast";

type MockDataTableProps = {
  resource: MockResource;
  onChange: (resource: MockResource) => void;
};

export function MockDataTable({ resource, onChange }: MockDataTableProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [countText, setCountText] = useState("50");
  const columns = resource.fields.map((field) => field.name);

  function setRecords(records: MockRecord[], nextId = resource.nextId) {
    onChange({ ...resource, records, nextId });
  }

  function generate() {
    const count = Number.parseInt(countText, 10);
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      toast.error("Enter a count between 1 and 500.");
      return;
    }
    const generated = generateRecords(resource.fields, count, resource.nextId);
    setRecords([...resource.records, ...generated.records], generated.nextId);
  }

  function addRow() {
    const id = String(resource.nextId);
    const row: MockRecord = { id };
    for (const field of resource.fields) {
      if (field.name !== "id" && row[field.name] === undefined) {
        row[field.name] = field.fieldType === "boolean" ? false : "";
      }
    }
    setRecords([...resource.records, row], resource.nextId + 1);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(resource.records, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${resource.path}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!Array.isArray(parsed)) {
        toast.error("JSON import must be an array of objects.");
        return;
      }
      let nextId = resource.nextId;
      const records = parsed
        .filter((item) => item && typeof item === "object")
        .map((item) => {
          const row = { ...(item as Record<string, unknown>) };
          const id =
            typeof row.id === "string" && row.id
              ? row.id
              : typeof row.id === "number"
                ? String(row.id)
                : String(nextId++);
          const numeric = Number.parseInt(id, 10);
          if (Number.isFinite(numeric) && numeric >= nextId) nextId = numeric + 1;
          return { ...row, id };
        });
      setRecords(records, nextId);
    } catch {
      toast.error("Could not import JSON.");
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Generate count"
          className="h-8 w-20"
          value={countText}
          onChange={(event) => setCountText(event.target.value)}
        />
        <Button type="button" className="h-8" onClick={generate}>
          Generate
        </Button>
        <Button type="button" variant="outline" className="h-8" onClick={addRow}>
          <IconPlus size={14} stroke={1.75} aria-hidden />
          Add row
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-8"
          onClick={() => setRecords([], 1)}
        >
          Reset
        </Button>
        <Button type="button" variant="outline" className="h-8" onClick={exportJson}>
          <IconDownload size={14} stroke={1.75} aria-hidden />
          Export
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-8"
          onClick={() => fileRef.current?.click()}
        >
          <IconUpload size={14} stroke={1.75} aria-hidden />
          Import
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importJson(file);
            event.target.value = "";
          }}
        />
      </div>

      <div className="min-h-0 overflow-auto rounded-md border border-line">
        <table className="w-full min-w-[32rem] border-collapse text-left text-[0.8rem]">
          <thead className="bg-[var(--field-bg)] text-ink-muted">
            <tr>
              {columns.map((column) => (
                <th key={column} className="px-2 py-2 font-semibold">
                  {column}
                </th>
              ))}
              <th className="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {resource.records.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-3 py-8 text-center text-ink-muted"
                >
                  No rows yet. Generate sample data or add a row.
                </td>
              </tr>
            ) : (
              resource.records.map((record, index) => (
                <tr key={record.id} className="border-t border-line">
                  {columns.map((column) => (
                    <td key={column} className="px-1 py-1">
                      <Input
                        aria-label={`${column} ${record.id}`}
                        className="h-8"
                        disabled={column === "id"}
                        value={stringifyCell(record[column])}
                        onChange={(event) => {
                          const next = resource.records.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, [column]: event.target.value }
                              : item,
                          );
                          setRecords(next);
                        }}
                      />
                    </td>
                  ))}
                  <td className="px-1 py-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete row ${record.id}`}
                      onClick={() =>
                        setRecords(
                          resource.records.filter((item) => item.id !== record.id),
                        )
                      }
                    >
                      <IconTrash size={14} stroke={1.75} aria-hidden />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function stringifyCell(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
