"use client";

import {
  IconChevronRight,
  IconCopy,
  IconDots,
  IconFolder,
  IconPencil,
  IconPlugConnected,
  IconTrash,
} from "@tabler/icons-react";
import { useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  isCollectionFolder,
  type CollectionNode,
} from "@/projects/collection";
import type { CollectionDropHint } from "@/projects/collectionDrop";
import { HTTP_METHOD_CLASS } from "@/request/http-method";
import { cn } from "@/lib/utils";

export type CollectionTreeActions = {
  onSelect: (node: CollectionNode) => void;
  onToggle: (folderId: string) => void;
  onRename: (node: CollectionNode) => void;
  onDuplicate: (node: CollectionNode) => void;
  onMove: (node: CollectionNode) => void;
  onDelete: (node: CollectionNode) => void;
  onAddFolder: (parentId: string) => void;
  onAddHttp: (parentId: string) => void;
  onAddSocket: (parentId: string) => void;
};

const iconProps = { size: 15, stroke: 1.75 } as const;
const menuBtn =
  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[0.82rem] font-medium text-ink hover:bg-foreground/5";

export type CollectionTreeDnd = {
  enabled: boolean;
  draggingId: string | null;
  dropHint: CollectionDropHint | null;
  onDragStart: (nodeId: string, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onNodeDragOver: (
    node: CollectionNode,
    event: DragEvent<HTMLElement>,
  ) => void;
  onNodeDrop: (node: CollectionNode, event: DragEvent<HTMLElement>) => void;
};

function ActionButtons({
  node,
  actions,
  onDone,
}: {
  node: CollectionNode;
  actions: CollectionTreeActions;
  onDone?: () => void;
}) {
  function run(fn: () => void) {
    fn();
    onDone?.();
  }

  return (
    <div className="flex flex-col">
      {isCollectionFolder(node) ? (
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
            onClick={() => run(() => actions.onAddHttp(node.id))}
          >
            New HTTP request
          </button>
          <button
            type="button"
            className={menuBtn}
            onClick={() => run(() => actions.onAddSocket(node.id))}
          >
            New WebSocket
          </button>
          <div className="my-1 h-px bg-line" />
        </>
      ) : null}
      <button
        type="button"
        className={menuBtn}
        onClick={() => run(() => actions.onRename(node))}
      >
        <IconPencil {...iconProps} aria-hidden />
        Rename
      </button>
      <button
        type="button"
        className={menuBtn}
        onClick={() => run(() => actions.onDuplicate(node))}
      >
        <IconCopy {...iconProps} aria-hidden />
        Duplicate
      </button>
      <button
        type="button"
        className={menuBtn}
        onClick={() => run(() => actions.onMove(node))}
      >
        Move
      </button>
      <button
        type="button"
        className={cn(menuBtn, "text-destructive hover:bg-destructive/10")}
        onClick={() => run(() => actions.onDelete(node))}
      >
        <IconTrash {...iconProps} aria-hidden />
        Delete
      </button>
    </div>
  );
}

function ContextActions({
  node,
  actions,
}: {
  node: CollectionNode;
  actions: CollectionTreeActions;
}) {
  return (
    <>
      {isCollectionFolder(node) ? (
        <>
          <ContextMenuItem onSelect={() => actions.onAddFolder(node.id)}>
            New folder
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => actions.onAddHttp(node.id)}>
            New HTTP request
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => actions.onAddSocket(node.id)}>
            New WebSocket
          </ContextMenuItem>
          <ContextMenuSeparator />
        </>
      ) : null}
      <ContextMenuItem onSelect={() => actions.onRename(node)}>
        Rename
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.onDuplicate(node)}>
        Duplicate
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.onMove(node)}>Move</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        variant="destructive"
        onSelect={() => actions.onDelete(node)}
      >
        Delete
      </ContextMenuItem>
    </>
  );
}

function rowDropClass(
  node: CollectionNode,
  dropHint: CollectionDropHint | null,
): string {
  if (!dropHint) return "";
  if (dropHint.type === "into" && dropHint.folderId === node.id) {
    return "border-fox/50 bg-fox/16";
  }
  if (dropHint.type === "before" && dropHint.nodeId === node.id) {
    return "shadow-[inset_0_2px_0_0_var(--fox)]";
  }
  if (dropHint.type === "after" && dropHint.nodeId === node.id) {
    return "shadow-[inset_0_-2px_0_0_var(--fox)]";
  }
  return "";
}

export function CollectionTreeRow({
  node,
  selected,
  expanded,
  depth,
  actions,
  dnd,
}: {
  node: CollectionNode;
  selected: boolean;
  expanded: boolean;
  depth: number;
  actions: CollectionTreeActions;
  dnd?: CollectionTreeDnd;
}) {
  const dragging = dnd?.draggingId === node.id;
  const dropClass = rowDropClass(node, dnd?.dropHint ?? null);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          draggable={Boolean(dnd?.enabled)}
          data-collection-node-id={node.id}
          data-collection-drop={
            isCollectionFolder(node) ? node.id : undefined
          }
          className={cn(
            "flex items-center gap-0.5 rounded-sm border px-1",
            dnd?.enabled && "cursor-grab active:cursor-grabbing",
            dragging && "opacity-50",
            dropClass ||
              (selected
                ? "border-fox/35 bg-fox/16 text-ink"
                : "border-transparent text-ink hover:bg-foreground/5"),
          )}
          style={{ paddingLeft: `${0.25 + depth * 0.7}rem` }}
          onDragStart={(event) => dnd?.onDragStart(node.id, event)}
          onDragEnd={() => dnd?.onDragEnd()}
          onDragOver={(event) => dnd?.onNodeDragOver(node, event)}
          onDrop={(event) => dnd?.onNodeDrop(node, event)}
        >
          {isCollectionFolder(node) ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-7 shrink-0"
              draggable={false}
              aria-label={
                expanded ? `Collapse ${node.name}` : `Expand ${node.name}`
              }
              aria-expanded={expanded}
              onClick={() => actions.onToggle(node.id)}
            >
              <IconChevronRight
                size={14}
                stroke={1.75}
                className={cn(
                  "transition-transform",
                  expanded && "rotate-90",
                )}
                aria-hidden
              />
            </Button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden />
          )}
          <button
            type="button"
            role="treeitem"
            draggable={Boolean(dnd?.enabled)}
            aria-selected={selected}
            aria-grabbed={dnd?.enabled ? dragging : undefined}
            className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left"
            onClick={() => actions.onSelect(node)}
          >
            {node.kind === "folder" ? (
              <IconFolder
                size={15}
                stroke={1.75}
                className="shrink-0 text-fox"
                aria-hidden
              />
            ) : node.kind === "socket" ? (
              <IconPlugConnected
                size={15}
                stroke={1.75}
                className="shrink-0 text-fox"
                aria-hidden
              />
            ) : (
              <span
                className={cn(
                  "w-11 shrink-0 text-[0.65rem] font-bold tracking-wide",
                  HTTP_METHOD_CLASS[node.draft.method],
                )}
              >
                {node.draft.method}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate text-[0.82rem] font-semibold">
              {node.name}
            </span>
          </button>
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-7 shrink-0 text-ink-muted"
                draggable={false}
                aria-label={`Actions for ${node.name}`}
                onClick={(event) => event.stopPropagation()}
              >
                <IconDots size={15} stroke={1.75} aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-48 p-1.5">
              <ActionButtons
                node={node}
                actions={actions}
                onDone={() => setMenuOpen(false)}
              />
            </PopoverContent>
          </Popover>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextActions node={node} actions={actions} />
      </ContextMenuContent>
    </ContextMenu>
  );
}
