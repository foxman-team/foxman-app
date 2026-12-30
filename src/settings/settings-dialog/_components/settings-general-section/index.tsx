"use client";

import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: { id: Theme; label: string; icon: typeof IconSun }[] = [
  { id: "light", label: "Light", icon: IconSun },
  { id: "dark", label: "Dark", icon: IconMoon },
  { id: "system", label: "System", icon: IconDeviceDesktop },
];

type SettingsGeneralSectionProps = {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
};

export function SettingsGeneralSection({
  theme,
  onThemeChange,
}: SettingsGeneralSectionProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <p id="appearance-label" className="m-0 text-[0.78rem] font-semibold text-ink">
        Appearance
      </p>
      <div
        role="radiogroup"
        aria-labelledby="appearance-label"
        className="flex gap-1 rounded-[var(--radius-md)] border border-line bg-[var(--field-bg)] p-[0.2rem]"
      >
        {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
          const selected = theme === id;
          return (
            <Button
              key={id}
              type="button"
              variant="ghost"
              role="radio"
              aria-checked={selected}
              className={cn(
                "h-auto flex-1 gap-[0.35rem] rounded-[calc(var(--radius-md)-0.2rem)] px-2 py-[0.55rem]",
                "text-[0.78rem] leading-none font-semibold text-ink-muted shadow-none",
                "hover:bg-transparent hover:text-ink",
                selected &&
                  "bg-surface-solid text-ink shadow-(--shadow-sm) hover:bg-surface-solid",
              )}
              onClick={() => onThemeChange(id)}
            >
              <Icon size={16} stroke={1.75} aria-hidden />
              <span>{label}</span>
            </Button>
          );
        })}
      </div>
      <p className="m-0 text-[0.75rem] leading-snug text-ink-muted">
        System follows your OS light/dark preference.
      </p>
    </div>
  );
}
