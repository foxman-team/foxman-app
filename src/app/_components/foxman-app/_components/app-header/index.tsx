"use client";

import {
  IconApps,
  IconLock,
  IconPlugConnected,
  IconSearch,
  IconSend,
  IconServer2,
  IconSettings,
} from "@tabler/icons-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/hooks/useTheme";
import { isApplePlatform } from "@/lib/shortcuts";
import { APP_NAME } from "@/lib/version";
import { cn, isTauriRuntime } from "@/lib/utils";
import type { AppView } from "@/request/types";

type AppHeaderProps = {
  view: AppView;
  theme: Theme;
  themeLabel: string;
  securityEnabled: boolean;
  serverRunning?: boolean;
  onSelectView: (view: AppView) => void;
  onSelectTheme: (theme: Theme) => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
  onLock: () => void;
};

const iconProps = { size: 18, stroke: 1.75 } as const;

const NAV: { id: AppView; label: string; icon: typeof IconApps }[] = [
  { id: "projects", label: "Projects", icon: IconApps },
  { id: "mock", label: "Mock Server", icon: IconServer2 },
  { id: "http", label: "HTTP", icon: IconSend },
  { id: "socket", label: "Socket", icon: IconPlugConnected },
];

export function AppHeader({
  view,
  theme,
  themeLabel,
  securityEnabled,
  serverRunning = false,
  onSelectView,
  onSelectTheme,
  onOpenCommandPalette,
  onOpenSettings,
  onLock,
}: AppHeaderProps) {
  const mod = isApplePlatform() ? "⌘" : "Ctrl+";
  /** Overlay titlebar traffic lights only exist in the macOS Tauri shell. */
  const needsTrafficLightInset = isApplePlatform() && isTauriRuntime();

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line/60 bg-[var(--header-bg)] px-[clamp(1rem,3vw,2rem)] pb-3 backdrop-blur-[20px] motion-safe:animate-panel-rise",
        needsTrafficLightInset ? "pt-11" : "pt-[clamp(0.85rem,2vw,1.25rem)]",
        "xl:grid xl:grid-cols-[auto_minmax(14rem,1fr)_auto] xl:items-center xl:gap-4",
      )}
      data-tauri-drag-region
    >
      <div
        className="flex min-w-0 items-center justify-start gap-2 sm:gap-3 xl:justify-self-start"
        data-tauri-drag-region
      >
        <p
          className="m-0 inline-flex shrink-0 items-center gap-2 font-(family-name:--font-brand) text-xl font-bold tracking-tight text-ink"
          data-tauri-drag-region
        >
          <BrandMark className="pointer-events-none size-[1.65rem] shrink-0 rounded-[22%]" />
          <span className="hidden sm:inline">{APP_NAME}</span>
        </p>
        <nav
          className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-line bg-surface p-0.5 backdrop-blur-[var(--blur-sm)]"
          aria-label="Primary"
        >
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                className={cn(
                  "h-auto gap-1.5 rounded-sm border px-2 py-1.5 text-[0.78rem] font-semibold shadow-none sm:px-3 sm:text-[0.8125rem]",
                  active
                    ? "border-fox/35 bg-fox/16 text-ink shadow-(--shadow-sm) hover:bg-fox/16"
                    : "border-transparent text-ink-muted hover:bg-foreground/5 hover:text-ink",
                )}
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectView(item.id)}
              >
                <Icon {...iconProps} aria-hidden />
                <span className="max-[420px]:sr-only">{item.label}</span>
              </Button>
            );
          })}
        </nav>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 xl:order-3 xl:ml-0 xl:justify-self-end">
        <span
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-[var(--toggle-bg)] px-2 py-1 text-[0.72rem] font-semibold text-ink-muted"
          title={serverRunning ? "Mock server running" : "Mock server stopped"}
        >
          <span
            className={
              serverRunning
                ? "size-2 rounded-full bg-fox"
                : "size-2 rounded-full bg-ink-muted/45"
            }
            aria-hidden
          />
          <span className="hidden lg:inline">
            {serverRunning ? "Mock on" : "Mock off"}
          </span>
        </span>
        <ThemeToggle
          theme={theme}
          label={themeLabel}
          onSelectTheme={onSelectTheme}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-[var(--control-h)] bg-[var(--toggle-bg)]"
          aria-label="Settings"
          title={`Settings (${mod},)`}
          onClick={onOpenSettings}
        >
          <IconSettings {...iconProps} aria-hidden />
        </Button>
        {securityEnabled ? (
          <Button
            type="button"
            variant="outline"
            className="h-[var(--control-h)] gap-1.5 bg-[var(--toggle-bg)] px-2.5 text-ink-muted xl:px-3.5"
            onClick={onLock}
            aria-label="Lock app"
            title={`Lock app (${mod}L)`}
          >
            <IconLock {...iconProps} aria-hidden />
            <span className="hidden xl:inline">Lock</span>
          </Button>
        ) : null}
      </div>

      <div className="order-last w-full basis-full xl:order-2 xl:w-full xl:min-w-0 xl:max-w-xl xl:justify-self-center">
        <Button
          type="button"
          variant="outline"
          className="group h-[var(--control-h)] w-full justify-between gap-2 rounded-md border-line bg-[var(--field-bg)] px-3 text-xs text-ink-muted shadow-none transition-[color,background-color,border-color,box-shadow] duration-150 ease-[var(--ease-fox)] hover:border-fox/40 hover:bg-surface hover:text-ink"
          aria-label="Command Palette"
          title={`Command Palette (${mod}K)`}
          onClick={onOpenCommandPalette}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <IconSearch
              size={15}
              stroke={1.75}
              className="shrink-0 text-ink-muted transition-colors group-hover:text-fox"
              aria-hidden
            />
            <span className="truncate text-[0.78rem] text-ink-muted group-hover:text-ink">
              Search or jump to…
            </span>
          </span>
          <kbd className="hidden shrink-0 rounded border border-line bg-background/80 px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold text-foreground/75 transition-colors group-hover:border-fox/30 group-hover:text-ink sm:inline-flex">
            {isApplePlatform() ? "⌘K" : "Ctrl K"}
          </kbd>
        </Button>
      </div>
    </header>
  );
}
