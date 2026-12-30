"use client";

import { IconApi, IconCopy, IconPencil, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { formatCreatedAt, type ProjectItem } from "@/projects/types";
import type { ProjectsLayout } from "@/projects/viewPrefs";
import { cn } from "@/lib/utils";

const actionIcon = { size: 16, stroke: 1.75 } as const;
const typeIcon = { size: 20, stroke: 1.75 } as const;

type ProjectCardProps = {
  project: ProjectItem;
  layout: ProjectsLayout;
  onOpen: (project: ProjectItem) => void;
  onEdit: (project: ProjectItem) => void;
  onDuplicate: (project: ProjectItem) => void;
  onDelete: (project: ProjectItem) => void;
};

export function ProjectCard({
  project,
  layout,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
}: ProjectCardProps) {
  return (
    <div
      className={cn(
        "flex cursor-pointer gap-0.5 rounded-md border border-line bg-surface px-1 shadow-(--shadow-sm) backdrop-blur-[var(--blur-sm)]",
        layout === "grid" ? "flex-col items-stretch" : "items-center",
      )}
      role="listitem"
      title="Open project"
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2.5 px-1 py-2 text-left text-ink"
        aria-label={`Open ${project.name}`}
        onClick={() => onOpen(project)}
      >
        <span
          className="grid size-9 shrink-0 place-items-center rounded-sm bg-fox/12 text-fox"
          aria-hidden
        >
          <IconApi {...typeIcon} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[0.9rem] font-bold text-ink">
            {project.name}
          </span>
          <span className="truncate text-[0.75rem] text-ink-muted">
            {project.description ||
              `Created ${formatCreatedAt(project.createdAt)}`}
          </span>
        </span>
      </button>
      <div
        className="flex shrink-0 items-center gap-0.5"
        data-fox-card-action=""
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-8"
          aria-label={`Duplicate ${project.name}`}
          title="Duplicate"
          onClick={() => onDuplicate(project)}
        >
          <IconCopy {...actionIcon} aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-8"
          aria-label={`Edit ${project.name}`}
          title="Edit"
          onClick={() => onEdit(project)}
        >
          <IconPencil {...actionIcon} aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Delete ${project.name}`}
          title="Delete"
          onClick={() => onDelete(project)}
        >
          <IconTrash {...actionIcon} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
