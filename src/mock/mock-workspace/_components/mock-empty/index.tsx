"use client";

import { IconPlus, IconServer2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

type MockEmptyProps = {
  kind: "desktop" | "projects" | "resource";
  onCreate?: () => void;
};

export function MockEmpty({ kind, onCreate }: MockEmptyProps) {
  if (kind === "desktop") {
    return (
      <div className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink-muted shadow-(--panel-shadow)">
        The mock HTTP server runs in the desktop app. You can still edit
        projects and resources here; start and stop need Foxman on this machine.
      </div>
    );
  }

  if (kind === "resource") {
    return (
      <div className="flex min-h-[16rem] flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
        <span
          className="grid size-12 place-items-center rounded-full bg-fox/10 text-fox"
          aria-hidden
        >
          <IconServer2 size={24} stroke={1.5} />
        </span>
        <p className="m-0 text-base font-bold text-ink">Select a resource</p>
        <p className="m-0 text-[0.9rem] text-ink-muted">
          Create a folder or resource to define schema and sample rows.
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
        <IconServer2 size={24} stroke={1.5} />
      </span>
      <p className="m-0 text-base font-bold text-ink">No mock projects yet</p>
      <p className="m-0 text-[0.9rem] text-ink-muted">
        Create a mock project, add resources, then start the local server.
      </p>
      {onCreate ? (
        <div className="mt-2">
          <Button type="button" className="h-[var(--control-h)]" onClick={onCreate}>
            <IconPlus size={18} stroke={1.75} aria-hidden />
            <span>New mock project</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
