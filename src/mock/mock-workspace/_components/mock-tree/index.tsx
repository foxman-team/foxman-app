"use client";

import {
  IconChevronRight,
  IconDots,
  IconFolder,
  IconPencil,
  IconTable,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { MockTreeNode } from "@/mock/types";
import { cn } from "@/lib/utils";

export type MockTreeActions = {
  onSelect: (node: MockTreeNode) => void;
  onToggle: (folderId: string) => void;
  onRename: (node: MockTreeNode) => void;
  onDelete: (node: MockTreeNode) => void;
  onAddFolder: (parentId: string) => void;
  onAddResource: (parentId: string) => void;
};

type MockTreeProps = {
  nodes: MockTreeNode[];
  selectedId: string | null;
  expandedIds: Set<string>;
  actions: MockTreeActions;
  depth?: number;
};

const iconProps = { size: 15, stroke: 1.75 } as const;
const menuBtn =
  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[0.82rem] font-medium text-ink hover:bg-foreground/5";

function MockTreeRow({
  node,
  selectedId,
  expandedIds,
  actions,
  depth,
}: {
  node: MockTreeNode;
  selectedId: string | null;
  expandedIds: Set<string>;
  actions: MockTreeActions;
  depth: number;
}) {
  const selected = selectedId === node.id;
  const expanded = node.kind === "folder" && expandedIds.has(node.id);
  const [menuOpen, setMenuOpen] = useState(false);

  function run(fn: () => void) {
    fn();
    setMenuOpen(false);
  }

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-sm pr-1",
          selected ? "bg-fox/14" : "hover:bg-foreground/5",
        )}
        style={{ paddingLeft: 6 + depth * 12 }}
      >
        {node.kind === "folder" ? (
          <button
            type="button"
            className="grid size-6 shrink-0 place-items-center text-ink-muted"
            aria-label={expanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            onClick={() => actions.onToggle(node.id)}
          >
            <IconChevronRight
              size={14}
              stroke={1.75}
              className={cn("transition-transform", expanded && "rotate-90")}
            />
          </button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left text-[0.82rem] font-medium text-ink"
          onClick={() => actions.onSelect(node)}
        >
          {node.kind === "folder" ? (
            <IconFolder {...iconProps} className="shrink-0 text-fox" aria-hidden />
          ) : (
            <IconTable {...iconProps} className="shrink-0 text-fox" aria-hidden />
          )}
          <span className="truncate">{node.name}</span>
        </button>
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-7 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
              aria-label={`Actions for ${node.name}`}
            >
              <IconDots {...iconProps} aria-hidden />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-44 p-1">
            {node.kind === "folder" ? (
              <>
                <button
                  type="button"
                  className={menuBtn}
                  onClick={() => run(() => actions.onAddFolder(node.id))}
                >
                  New folder
                </button>
                <button
                  type="button"
                  className={menuBtn}
                  onClick={() => run(() => actions.onAddResource(node.id))}
                >
                  New resource
                </button>
              </>
            ) : null}
            <button
              type="button"
              className={menuBtn}
              onClick={() => run(() => actions.onRename(node))}
            >
              <IconPencil size={14} stroke={1.75} aria-hidden />
              Rename
            </button>
            <button
              type="button"
              className={menuBtn}
              onClick={() => run(() => actions.onDelete(node))}
            >
              <IconTrash size={14} stroke={1.75} aria-hidden />
              Delete
            </button>
          </PopoverContent>
        </Popover>
      </div>
      {node.kind === "folder" && expanded ? (
        <MockTree
          nodes={node.children}
          selectedId={selectedId}
          expandedIds={expandedIds}
          actions={actions}
          depth={depth + 1}
        />
      ) : null}
    </li>
  );
}

export function MockTree({
  nodes,
  selectedId,
  expandedIds,
  actions,
  depth = 0,
}: MockTreeProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {nodes.map((node) => (
        <MockTreeRow
          key={node.id}
          node={node}
          selectedId={selectedId}
          expandedIds={expandedIds}
          actions={actions}
          depth={depth}
        />
      ))}
    </ul>
  );
}
