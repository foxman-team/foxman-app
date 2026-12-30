"use client";

import {
  IconLayoutGrid,
  IconLayoutList,
  IconSearch,
  IconSortAscendingLetters,
  IconSortDescendingLetters,
  IconX,
} from "@tabler/icons-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isApplePlatform } from "@/lib/shortcuts";
import type { ProjectsLayout, ProjectsSort } from "@/projects/viewPrefs";

type ProjectsToolbarProps = {
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  layout: ProjectsLayout;
  sortDir: ProjectsSort;
  onSearchChange: (value: string) => void;
  onSearchClear: () => void;
  onToggleSort: () => void;
  onChangeLayout: (layout: ProjectsLayout) => void;
};

export function ProjectsToolbar({
  searchQuery,
  searchInputRef,
  layout,
  sortDir,
  onSearchChange,
  onSearchClear,
  onToggleSort,
  onChangeLayout,
}: ProjectsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label
        className="flex h-10 min-w-[min(100%,16rem)] flex-1 items-center gap-2 rounded-sm border border-line bg-[var(--field-bg)] px-2.5 focus-within:border-fox/45 focus-within:ring-[3px] focus-within:ring-[var(--ring)]"
        htmlFor="projects-search"
      >
        <IconSearch
          size={16}
          stroke={1.75}
          aria-hidden
          className="shrink-0 text-ink-muted"
        />
        <Input
          ref={searchInputRef}
          id="projects-search"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (searchQuery) onSearchClear();
              else e.currentTarget.blur();
            }
          }}
          placeholder="Search projects…"
          autoComplete="off"
          className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:border-0 focus-visible:ring-0"
        />
        {!searchQuery ? (
          <kbd
            className="pointer-events-none hidden shrink-0 rounded-[0.35rem] border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wide text-ink-muted sm:inline"
            aria-hidden
          >
            {isApplePlatform() ? "⌘F" : "Ctrl F"}
          </kbd>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="size-7 shrink-0 text-ink-muted"
            aria-label="Clear search"
            onClick={onSearchClear}
          >
            <IconX size={14} stroke={2} aria-hidden />
          </Button>
        )}
      </label>

      <div
        className="inline-flex items-center gap-0.5 rounded-sm border border-line bg-surface p-0.5"
        role="group"
        aria-label="Sort and layout"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1 px-2.5"
          onClick={onToggleSort}
          title={
            sortDir === "asc"
              ? "Sorted A–Z. Click for Z–A"
              : "Sorted Z–A. Click for A–Z"
          }
          aria-label={sortDir === "asc" ? "Sort A to Z" : "Sort Z to A"}
        >
          {sortDir === "asc" ? (
            <IconSortAscendingLetters size={16} stroke={1.75} aria-hidden />
          ) : (
            <IconSortDescendingLetters size={16} stroke={1.75} aria-hidden />
          )}
          <span>{sortDir === "asc" ? "A–Z" : "Z–A"}</span>
        </Button>
        <span className="mx-0.5 h-4 w-px bg-line" aria-hidden />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className={
            layout === "list"
              ? "size-8 border border-fox/35 bg-fox/16 text-fox"
              : "size-8"
          }
          aria-pressed={layout === "list"}
          title="List view"
          aria-label="List view"
          onClick={() => onChangeLayout("list")}
        >
          <IconLayoutList size={16} stroke={1.75} aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className={
            layout === "grid"
              ? "size-8 border border-fox/35 bg-fox/16 text-fox"
              : "size-8"
          }
          aria-pressed={layout === "grid"}
          title="Grid view"
          aria-label="Grid view"
          onClick={() => onChangeLayout("grid")}
        >
          <IconLayoutGrid size={16} stroke={1.75} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
