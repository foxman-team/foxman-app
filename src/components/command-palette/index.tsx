"use client";

import {
  IconDeviceDesktop,
  IconLock,
  IconMoon,
  IconPlugConnected,
  IconPlus,
  IconSearch,
  IconSend,
  IconServer2,
  IconSettings,
  IconSun,
  IconX,
} from "@tabler/icons-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Theme } from "@/hooks/useTheme";
import type { ProjectItem } from "@/projects/types";
import { isApplePlatform } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";

type PaletteCategory = "Projects" | "Actions" | "Appearance";

type PaletteItem = {
  id: string;
  category: PaletteCategory;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  shortcut?: string;
  keywords?: string[];
  onSelect: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectItem[];
  onOpenProject: (project: ProjectItem) => void;
  onOpenNewProject: () => void;
  onNewHttpRequest?: () => void;
  onNewSocketRequest?: () => void;
  onOpenSettings: () => void;
  onOpenMock: () => void;
  onOpenHttp: () => void;
  onOpenSocket: () => void;
  onLock?: () => void;
  securityEnabled: boolean;
  theme: string;
  onSelectTheme: (theme: Theme) => void;
};

const itemIconProps = { size: 16, stroke: 1.75 } as const;

export function CommandPalette({
  open,
  onOpenChange,
  projects,
  onOpenProject,
  onOpenNewProject,
  onNewHttpRequest,
  onNewSocketRequest,
  onOpenSettings,
  onOpenMock,
  onOpenHttp,
  onOpenSocket,
  onLock,
  securityEnabled,
  theme,
  onSelectTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mod = isApplePlatform() ? "⌘" : "Ctrl+";

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];

    for (const project of projects) {
      list.push({
        id: `project-${project.id}`,
        category: "Projects",
        title: project.name,
        subtitle: project.description || "Open project",
        icon: <IconSearch {...itemIconProps} className="text-fox" />,
        keywords: ["project", "open", project.name, project.description],
        onSelect: () => onOpenProject(project),
      });
    }

    list.push(
      {
        id: "new-project",
        category: "Actions",
        title: "New project",
        subtitle: "Create a collection project",
        icon: <IconPlus {...itemIconProps} className="text-fox" />,
        keywords: ["create", "add"],
        onSelect: onOpenNewProject,
      },
      {
        id: "settings",
        category: "Actions",
        title: "Settings",
        icon: <IconSettings {...itemIconProps} className="text-fox" />,
        shortcut: `${mod},`,
        keywords: ["preferences"],
        onSelect: onOpenSettings,
      },
      {
        id: "mock",
        category: "Actions",
        title: "Mock Server",
        subtitle: "Start the local mock and edit resources",
        icon: <IconServer2 {...itemIconProps} className="text-fox" />,
        keywords: ["mock", "server", "crud", "resource"],
        onSelect: onOpenMock,
      },
      {
        id: "http",
        category: "Actions",
        title: "HTTP request",
        subtitle: "Send GET, POST, and other methods",
        icon: <IconSend {...itemIconProps} className="text-fox" />,
        keywords: ["http", "request", "fetch", "client"],
        onSelect: onOpenHttp,
      },
      {
        id: "socket",
        category: "Actions",
        title: "WebSocket",
        subtitle: "Connect and send messages",
        icon: <IconPlugConnected {...itemIconProps} className="text-fox" />,
        keywords: ["websocket", "socket", "ws"],
        onSelect: onOpenSocket,
      },
    );

    if (onNewHttpRequest) {
      list.push({
        id: "new-http-request",
        category: "Actions",
        title: "New HTTP request",
        subtitle: "Add a request to the open project",
        icon: <IconPlus {...itemIconProps} className="text-fox" />,
        keywords: ["http", "request", "collection"],
        onSelect: onNewHttpRequest,
      });
    }
    if (onNewSocketRequest) {
      list.push({
        id: "new-socket-request",
        category: "Actions",
        title: "New WebSocket request",
        subtitle: "Add a socket request to the open project",
        icon: <IconPlus {...itemIconProps} className="text-fox" />,
        keywords: ["websocket", "socket", "collection"],
        onSelect: onNewSocketRequest,
      });
    }

    if (securityEnabled && onLock) {
      list.push({
        id: "lock",
        category: "Actions",
        title: "Lock app",
        icon: <IconLock {...itemIconProps} className="text-fox" />,
        shortcut: `${mod}L`,
        onSelect: onLock,
      });
    }

    const themes: { id: Theme; title: string; icon: ReactNode }[] = [
      { id: "light", title: "Light theme", icon: <IconSun {...itemIconProps} /> },
      { id: "dark", title: "Dark theme", icon: <IconMoon {...itemIconProps} /> },
      {
        id: "system",
        title: "System theme",
        icon: <IconDeviceDesktop {...itemIconProps} />,
      },
    ];
    for (const option of themes) {
      list.push({
        id: `theme-${option.id}`,
        category: "Appearance",
        title: option.title,
        icon: option.icon,
        keywords: ["theme", option.id],
        onSelect: () => onSelectTheme(option.id),
      });
    }

    return list;
  }, [
    projects,
    onOpenProject,
    onOpenNewProject,
    onNewHttpRequest,
    onNewSocketRequest,
    onOpenSettings,
    onOpenMock,
    onOpenHttp,
    onOpenSocket,
    onLock,
    securityEnabled,
    onSelectTheme,
    mod,
  ]);

  const visibleItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return paletteItems;
    return paletteItems.filter((item) => {
      const hay = [item.title, item.subtitle, ...(item.keywords ?? [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [paletteItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  function executeItem(item: PaletteItem) {
    onOpenChange(false);
    item.onSelect();
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (visibleItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % visibleItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + visibleItems.length) % visibleItems.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = visibleItems[selectedIndex];
      if (item) executeItem(item);
    }
  }

  const grouped = useMemo(() => {
    const groups: { category: PaletteCategory; items: PaletteItem[] }[] = [];
    for (const item of visibleItems) {
      const last = groups[groups.length - 1];
      if (!last || last.category !== item.category) {
        groups.push({ category: item.category, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [visibleItems]);

  let flatIndexCounter = 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[min(18%,6rem)] max-w-[min(100%-2rem,36rem)] -translate-y-0 gap-0 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line-strong)] bg-[var(--surface-solid)] p-0 shadow-[var(--panel-shadow)] backdrop-blur-[var(--blur-md)]"
        aria-label="Command Palette"
      >
        <DialogTitle className="sr-only">Command Palette</DialogTitle>

        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <IconSearch
            size={20}
            stroke={1.75}
            className="shrink-0 text-fox"
            aria-hidden
          />
          <input
            ref={inputRef}
            id="foxman-command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or project name…"
            className="h-7 min-w-0 flex-1 border-0 bg-transparent p-0 text-base font-medium text-ink placeholder:text-[var(--placeholder)] focus:outline-none md:text-sm"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={open}
            aria-controls="foxman-command-palette-list"
            aria-activedescendant={
              visibleItems[selectedIndex]
                ? `foxman-palette-option-${visibleItems[selectedIndex].id}`
                : undefined
            }
            aria-autocomplete="list"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="grid size-7 place-items-center rounded-full text-ink-muted transition-colors hover:bg-foreground/10 hover:text-ink"
              aria-label="Clear query"
            >
              <IconX size={14} stroke={1.75} />
            </button>
          ) : (
            <kbd className="hidden shrink-0 items-center gap-0.5 rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold text-ink-muted sm:inline-flex">
              ESC
            </kbd>
          )}
        </div>

        <div
          ref={listRef}
          id="foxman-command-palette-list"
          className="relative max-h-[min(65vh,24rem)] overflow-y-auto p-2 [scrollbar-width:thin]"
          role="listbox"
          aria-label="Commands"
        >
          {visibleItems.length === 0 ? (
            <div className="py-10 text-center">
              <span className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-fox/10 text-fox" aria-hidden>
                <IconSearch size={20} stroke={1.75} />
              </span>
              <p className="m-0 text-sm font-semibold text-ink">No matching commands</p>
              <p className="mt-1 mb-0 text-xs text-ink-muted">
                Try a different project name or action.
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.category} className="mb-2 last:mb-0">
                <div className="px-2.5 py-1 text-[0.72rem] font-semibold tracking-wide text-ink-muted">
                  {group.category}
                </div>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const currentIndex = flatIndexCounter++;
                    const isSelected = currentIndex === selectedIndex;
                    return (
                      <button
                        key={item.id}
                        id={`foxman-palette-option-${item.id}`}
                        type="button"
                        data-palette-index={currentIndex}
                        role="option"
                        aria-selected={isSelected}
                        className={cn(
                          "group/item flex w-full cursor-pointer items-center justify-between gap-3 rounded-[calc(var(--radius-sm)-0.1rem)] px-2.5 py-2 text-left transition-colors",
                          isSelected
                            ? "bg-fox/12 text-ink"
                            : "text-ink hover:bg-foreground/5",
                        )}
                        onClick={() => executeItem(item)}
                        onMouseEnter={() => setSelectedIndex(currentIndex)}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-sm",
                              isSelected ? "bg-fox/15" : "bg-[var(--field-bg)]",
                            )}
                            aria-hidden
                          >
                            {item.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="m-0 truncate text-[0.84rem] font-semibold text-ink">
                              {item.title}
                            </p>
                            {item.subtitle ? (
                              <p className="m-0 truncate text-[0.72rem] text-ink-muted">
                                {item.subtitle}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {item.shortcut ? (
                            <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold text-ink-muted">
                              {item.shortcut}
                            </kbd>
                          ) : null}
                          {theme && item.id === `theme-${theme}` ? (
                            <span className="text-xs font-semibold text-fox">On</span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[0.72rem] text-ink-muted">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-line bg-surface px-1 font-mono text-[0.62rem]">↑</kbd>
              <kbd className="rounded border border-line bg-surface px-1 font-mono text-[0.62rem]">↓</kbd>
              <span>navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-line bg-surface px-1 font-mono text-[0.62rem]">↵</kbd>
              <span>select</span>
            </span>
          </div>
          <span className="text-[0.68rem] font-medium opacity-75">
            Foxman Quick Palette
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
