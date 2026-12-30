"use client";

import { IconCheck, IconRefresh } from "@tabler/icons-react";
import { Field, fieldControlProps } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DEFAULT_SERVER_PREFS,
  displayBindHost,
  isValidBindHost,
} from "@/settings/serverPrefs";

type SettingsServerSectionProps = {
  hostText: string;
  savedHost: string;
  hostError?: string;
  onHostTextChange: (value: string) => void;
  onResetDefaults: () => void;
  onDiscard: () => void;
  onApply: () => void;
};

export function SettingsServerSection({
  hostText,
  savedHost,
  hostError,
  onHostTextChange,
  onResetDefaults,
  onDiscard,
  onApply,
}: SettingsServerSectionProps) {
  const trimmedHost = hostText.trim();
  const hostValid = isValidBindHost(trimmedHost);
  const dirty = trimmedHost !== savedHost;
  const atDefaults = trimmedHost === DEFAULT_SERVER_PREFS.host;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[0.85rem]">
      <div className="shrink-0 space-y-[0.85rem]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 text-[0.78rem] font-semibold text-ink">Listen address</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2 text-[0.72rem] text-ink-muted hover:text-ink"
              disabled={atDefaults}
              onClick={onResetDefaults}
            >
              <IconRefresh size={14} stroke={1.75} aria-hidden />
              Defaults
            </Button>
          </div>
          <p
            className="m-0 truncate rounded-[var(--radius-sm)] border border-line bg-[var(--field-bg)] px-[0.85rem] py-2.5 font-mono text-[0.85rem] text-ink"
            aria-live="polite"
          >
            {hostValid
              ? `http://${displayBindHost(trimmedHost)}:<project port>`
              : "http://…"}
          </p>
          <p className="m-0 text-[0.75rem] leading-snug text-ink-muted">
            Every mock project binds this host. Set the port on the mock
            project. Default 0.0.0.0 lets other devices on the network connect.
          </p>
        </div>

        <Field
          label="Bind host"
          htmlFor="server-host"
          error={hostError}
          hint={`Hostname or IP. Default is ${DEFAULT_SERVER_PREFS.host}.`}
        >
          <Input
            id="server-host"
            type="text"
            value={hostText}
            onChange={(e) => onHostTextChange(e.target.value)}
            placeholder="0.0.0.0"
            className="h-10"
            {...fieldControlProps("server-host", hostError, { hint: true })}
          />
        </Field>
      </div>

      <div className="mt-auto flex shrink-0 items-center justify-between gap-3 border-t border-line pt-3">
        <p
          className={cn(
            "m-0 min-w-0 text-[0.72rem] text-ink-muted transition-opacity",
            dirty ? "opacity-100" : "opacity-0",
          )}
          aria-live="polite"
        >
          Unsaved changes
        </p>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty}
            onClick={onDiscard}
          >
            Discard
          </Button>
          <Button type="button" disabled={!dirty} onClick={onApply}>
            <IconCheck size={16} stroke={1.75} aria-hidden />
            <span>Apply</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
