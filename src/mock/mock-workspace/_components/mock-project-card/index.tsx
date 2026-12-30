"use client";

import {
  IconApi,
  IconPencil,
  IconPlayerPlay,
  IconPlayerStop,
  IconTrash,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { MockProject } from "@/mock/types";

const actionIcon = { size: 16, stroke: 1.75 } as const;
const typeIcon = { size: 20, stroke: 1.75 } as const;

type MockProjectCardProps = {
  project: MockProject;
  running: boolean;
  baseUrl: string;
  desktop: boolean;
  onOpen: (project: MockProject) => void;
  onEdit: (project: MockProject) => void;
  onDelete: (project: MockProject) => void;
  onToggle: (project: MockProject) => void;
};

export function MockProjectCard({
  project,
  running,
  baseUrl,
  desktop,
  onOpen,
  onEdit,
  onDelete,
  onToggle,
}: MockProjectCardProps) {
  return (
    <div
      className="flex cursor-pointer items-center gap-0.5 rounded-md border border-line bg-surface px-1 shadow-(--shadow-sm) backdrop-blur-[var(--blur-sm)]"
      role="listitem"
      title="Open mock project"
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
          <span className="truncate font-mono text-[0.75rem] text-ink-muted">
            {running ? `Running · ${baseUrl}` : `Port ${project.port}`}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-8"
          disabled={!desktop}
          aria-label={running ? `Stop ${project.name}` : `Start ${project.name}`}
          title={running ? "Stop" : "Start"}
          onClick={() => onToggle(project)}
        >
          {running ? (
            <IconPlayerStop {...actionIcon} aria-hidden />
          ) : (
            <IconPlayerPlay {...actionIcon} aria-hidden />
          )}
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
