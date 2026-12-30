"use client";

import { IconApps, IconPlus, IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

const iconProps = { size: 18, stroke: 1.75 } as const;

type ProjectsEmptyProps = {
  kind: "none" | "search";
  query?: string;
  onCreate: () => void;
};

export function ProjectsEmpty({ kind, query, onCreate }: ProjectsEmptyProps) {
  if (kind === "search") {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
        <span
          className="grid size-12 place-items-center rounded-full bg-fox/10 text-fox"
          aria-hidden
        >
          <IconSearch size={24} stroke={1.5} />
        </span>
        <p className="m-0 text-base font-bold text-ink">No matches</p>
        <p className="m-0 text-[0.9rem] text-ink-muted">
          Try a different search for “{query?.trim() ?? ""}”.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span
        className="grid size-12 place-items-center rounded-full bg-fox/10 text-fox"
        aria-hidden
      >
        <IconApps size={24} stroke={1.5} />
      </span>
      <p className="m-0 text-base font-bold text-ink">No projects yet</p>
      <p className="m-0 text-[0.9rem] text-ink-muted">
        Create a project to collect HTTP and WebSocket requests.
      </p>
      <div className="mt-2">
        <Button type="button" className="h-[var(--control-h)]" onClick={onCreate}>
          <IconPlus {...iconProps} aria-hidden />
          <span>New project</span>
        </Button>
      </div>
    </div>
  );
}
