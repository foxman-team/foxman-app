"use client";

import {
  IconFolderPlus,
  IconPlugConnected,
  IconSend,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

type CollectionEmptyProps = {
  kind: "tree" | "request" | "search";
  query?: string;
  folderName?: string;
  onAddFolder: () => void;
  onAddHttp: () => void;
  onAddSocket: () => void;
};

const iconProps = { size: 16, stroke: 1.75 } as const;

export function CollectionEmpty({
  kind,
  query,
  folderName,
  onAddFolder,
  onAddHttp,
  onAddSocket,
}: CollectionEmptyProps) {
  if (kind === "search") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-10 text-center">
        <p className="m-0 text-sm font-bold text-ink">No matches</p>
        <p className="m-0 text-[0.82rem] text-ink-muted">
          Nothing in this project matches “{query?.trim() ?? ""}”.
        </p>
      </div>
    );
  }

  if (kind === "request") {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface/70 px-4 py-12 text-center">
        <p className="m-0 text-base font-bold text-ink">
          {folderName ? `“${folderName}” is a folder` : "Select a request"}
        </p>
        <p className="m-0 max-w-md text-[0.88rem] text-ink-muted">
          {folderName
            ? "Add an HTTP or WebSocket request inside it, or pick a request from the tree."
            : "Choose an HTTP or WebSocket request from the tree, or create one."}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" onClick={onAddHttp}>
            <IconSend {...iconProps} aria-hidden />
            New HTTP request
          </Button>
          <Button type="button" variant="outline" onClick={onAddSocket}>
            <IconPlugConnected {...iconProps} aria-hidden />
            New WebSocket
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-10 text-center">
      <p className="m-0 text-sm font-bold text-ink">No requests yet</p>
      <p className="m-0 text-[0.82rem] text-ink-muted">
        Add a folder or a request to start this collection.
      </p>
      <div className="mt-2 flex flex-col gap-1.5">
        <Button type="button" className="h-[var(--control-h)]" onClick={onAddHttp}>
          <IconSend {...iconProps} aria-hidden />
          New HTTP request
        </Button>
        <Button type="button" variant="outline" onClick={onAddSocket}>
          <IconPlugConnected {...iconProps} aria-hidden />
          New WebSocket
        </Button>
        <Button type="button" variant="outline" onClick={onAddFolder}>
          <IconFolderPlus {...iconProps} aria-hidden />
          New folder
        </Button>
      </div>
    </div>
  );
}
