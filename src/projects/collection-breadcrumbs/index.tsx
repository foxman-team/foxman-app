"use client";

import { IconChevronRight } from "@tabler/icons-react";
import type { DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  isCollectionFolder,
  type CollectionNode,
} from "@/projects/collection";

const crumbClass = "h-auto rounded-xs px-1.5 py-1 font-semibold shadow-none";

export type CollectionBreadcrumbDnd = {
  enabled: boolean;
  dropTargetId: string | null;
  onCrumbDragOver: (dropId: string, event: DragEvent<HTMLElement>) => void;
  onCrumbDrop: (dropId: string, event: DragEvent<HTMLElement>) => void;
};

type CollectionBreadcrumbsProps = {
  projectName: string;
  path: CollectionNode[];
  onGoToProjects: () => void;
  onGoToProject: () => void;
  onSelectCrumb: (node: CollectionNode) => void;
  dnd?: CollectionBreadcrumbDnd;
};

function CrumbButton({
  label,
  current,
  dropId,
  dropActive,
  dnd,
  onClick,
}: {
  label: string;
  current: boolean;
  dropId?: string;
  dropActive?: boolean;
  dnd?: CollectionBreadcrumbDnd;
  onClick: () => void;
}) {
  const canDrop = Boolean(dnd?.enabled && dropId);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        crumbClass,
        dropActive
          ? "border border-fox/50 bg-fox/16 text-ink"
          : current
            ? "text-fox hover:bg-transparent hover:text-fox"
            : "text-ink-muted hover:bg-foreground/5 hover:text-ink",
      )}
      aria-current={current ? "page" : undefined}
      data-collection-drop={dropId}
      data-collection-drop-kind={dropId ? "crumb" : undefined}
      onClick={onClick}
      onDragOver={
        canDrop && dropId
          ? (event) => dnd?.onCrumbDragOver(dropId, event)
          : undefined
      }
      onDrop={
        canDrop && dropId
          ? (event) => dnd?.onCrumbDrop(dropId, event)
          : undefined
      }
    >
      {label}
    </Button>
  );
}

function CrumbSeparator() {
  return (
    <IconChevronRight
      className="shrink-0 text-ink-muted opacity-55"
      size={14}
      stroke={1.75}
      aria-hidden
    />
  );
}

export function CollectionBreadcrumbs({
  projectName,
  path,
  onGoToProjects,
  onGoToProject,
  onSelectCrumb,
  dnd,
}: CollectionBreadcrumbsProps) {
  const atProjectRoot = path.length === 0;

  return (
    <nav
      className="inline-flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-sm border border-line/70 bg-surface/60 px-1.5 py-0.5 text-[0.8125rem] backdrop-blur-[var(--blur-sm)]"
      aria-label="Collection path"
    >
      <CrumbButton
        label="Projects"
        current={false}
        onClick={onGoToProjects}
      />
      <span className="inline-flex items-center gap-0.5">
        <CrumbSeparator />
        <CrumbButton
          label={projectName}
          current={atProjectRoot}
          dropId="root"
          dropActive={dnd?.dropTargetId === "root"}
          dnd={dnd}
          onClick={onGoToProject}
        />
      </span>
      {path.map((crumb, index) => {
        const current = index === path.length - 1;
        const dropId = isCollectionFolder(crumb) ? crumb.id : undefined;
        return (
          <span key={crumb.id} className="inline-flex items-center gap-0.5">
            <CrumbSeparator />
            <CrumbButton
              label={crumb.name}
              current={current}
              dropId={dropId}
              dropActive={Boolean(dropId && dnd?.dropTargetId === dropId)}
              dnd={dnd}
              onClick={() => onSelectCrumb(crumb)}
            />
          </span>
        );
      })}
    </nav>
  );
}
