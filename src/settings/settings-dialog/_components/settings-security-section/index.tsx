"use client";

import { IconCheck, IconShieldLock } from "@tabler/icons-react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldControlProps } from "@/components/ui/field";
import { SecretInput } from "@/components/ui/secret-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { APP_NAME } from "@/lib/version";
import { MASTER_PASSWORD_MIN_LENGTH } from "@/security/masterPassword";
import {
  AUTO_LOCK_MINUTE_OPTIONS,
  type SecurityPrefs,
} from "@/security/prefs";
import { cn } from "@/lib/utils";

export type SecurityErrors = {
  current?: string;
  next?: string;
  confirm?: string;
  remove?: string;
};

type SettingsSecuritySectionProps = {
  securityOn: boolean;
  securityBusy: boolean;
  securityPrefs: SecurityPrefs;
  currentPassword: string;
  nextPassword: string;
  confirmPassword: string;
  removePassword: string;
  errors: SecurityErrors;
  onCurrentPasswordChange: (value: string) => void;
  onNextPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onRemovePasswordChange: (value: string) => void;
  onClearError: (key: keyof SecurityErrors) => void;
  onSetMasterPassword: (e: FormEvent) => void;
  onRemoveMasterPassword: (e: FormEvent) => void;
  onSecurityPrefsChange: (patch: Partial<SecurityPrefs>) => void;
};

const SELECT_TRIGGER_CLASS =
  "!h-10 w-full min-w-0 rounded-[var(--radius-sm)] border-line bg-[var(--field-bg)]";

export function SettingsSecuritySection({
  securityOn,
  securityBusy,
  securityPrefs,
  currentPassword,
  nextPassword,
  confirmPassword,
  removePassword,
  errors,
  onCurrentPasswordChange,
  onNextPasswordChange,
  onConfirmPasswordChange,
  onRemovePasswordChange,
  onClearError,
  onSetMasterPassword,
  onRemoveMasterPassword,
  onSecurityPrefsChange,
}: SettingsSecuritySectionProps) {
  return (
    <>
      <div className="flex items-start gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--leaf)_12%,transparent)] text-[var(--leaf)]"
          aria-hidden
        >
          <IconShieldLock size={18} stroke={1.75} />
        </span>
        <div>
          <h3 className="m-0 text-[0.95rem] font-bold tracking-tight text-ink">
            Master password
          </h3>
          <p className="mt-[0.2rem] mb-0 text-[0.8125rem] leading-snug text-ink-muted">
            {securityOn
              ? `Required to open ${APP_NAME} on this device.`
              : "Optional. Require a password to open the app."}
          </p>
        </div>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={onSetMasterPassword}
        noValidate
      >
        {securityOn ? (
          <Field
            label="Current master password"
            htmlFor="mp-current"
            error={errors.current}
          >
            <SecretInput
              id="mp-current"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                onCurrentPasswordChange(e.target.value);
                if (errors.current) onClearError("current");
              }}
              disabled={securityBusy}
              {...fieldControlProps("mp-current", errors.current)}
            />
          </Field>
        ) : null}

        <Field
          label={securityOn ? "New master password" : "Master password"}
          htmlFor="mp-new"
          error={errors.next}
          hint={`At least ${MASTER_PASSWORD_MIN_LENGTH} characters.`}
          helpTitle="Master password"
          help={
            <p>
              Locks {APP_NAME} on this device. Foxman never sends it to a
              server — unlock stays local.
            </p>
          }
        >
          <SecretInput
            id="mp-new"
            autoComplete="new-password"
            value={nextPassword}
            onChange={(e) => {
              onNextPasswordChange(e.target.value);
              if (errors.next) onClearError("next");
            }}
            disabled={securityBusy}
            {...fieldControlProps("mp-new", errors.next, { hint: true })}
          />
        </Field>

        <Field
          label="Confirm master password"
          htmlFor="mp-confirm"
          error={errors.confirm}
        >
          <SecretInput
            id="mp-confirm"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => {
              onConfirmPasswordChange(e.target.value);
              if (errors.confirm) onClearError("confirm");
            }}
            disabled={securityBusy}
            {...fieldControlProps("mp-confirm", errors.confirm)}
          />
        </Field>

        <div className="flex flex-wrap gap-[0.45rem]">
          <Button type="submit" disabled={securityBusy}>
            <IconCheck size={16} stroke={1.75} aria-hidden />
            <span>
              {securityBusy
                ? "Saving…"
                : securityOn
                  ? "Update password"
                  : "Set master password"}
            </span>
          </Button>
        </div>
      </form>

      <div
        className={cn(
          "flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-[var(--field-bg)] p-3",
          !securityOn && "opacity-60",
        )}
      >
        <div>
          <p className="m-0 text-[0.85rem] font-bold tracking-tight text-ink">
            Lock behavior
          </p>
          <p className="mt-[0.2rem] mb-0 text-[0.8125rem] leading-snug text-ink-muted">
            {securityOn
              ? `Choose when ${APP_NAME} should lock and ask again.`
              : "Available after you set a master password."}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="auto-lock-enabled"
            className={cn(
              "min-w-0 flex-1",
              securityOn ? "cursor-pointer" : "cursor-default",
            )}
          >
            <span className="block text-[0.78rem] font-semibold text-ink">
              Auto-lock after inactivity
            </span>
            <span className="block text-[0.71rem] text-ink-muted">
              Lock automatically when you’re idle
            </span>
          </label>
          <Switch
            id="auto-lock-enabled"
            checked={securityPrefs.autoLockEnabled}
            disabled={!securityOn}
            onCheckedChange={(checked) =>
              onSecurityPrefsChange({ autoLockEnabled: checked })
            }
          />
        </div>

        <Field
          className={cn(
            (!securityOn || !securityPrefs.autoLockEnabled) && "opacity-60",
          )}
          label="Idle timeout"
          htmlFor="auto-lock-minutes"
          helpTitle="Idle timeout"
          help={
            <p>
              After this much inactivity, {APP_NAME} locks and asks for the
              master password again.
            </p>
          }
        >
          <Select
            value={String(securityPrefs.autoLockMinutes)}
            onValueChange={(value) =>
              onSecurityPrefsChange({ autoLockMinutes: Number(value) })
            }
            disabled={!securityOn || !securityPrefs.autoLockEnabled}
          >
            <SelectTrigger
              id="auto-lock-minutes"
              className={SELECT_TRIGGER_CLASS}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AUTO_LOCK_MINUTE_OPTIONS.map((minutes) => (
                <SelectItem key={minutes} value={String(minutes)}>
                  {minutes} minute{minutes === 1 ? "" : "s"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="lock-on-blur"
            className={cn(
              "min-w-0 flex-1",
              securityOn ? "cursor-pointer" : "cursor-default",
            )}
          >
            <span className="block text-[0.78rem] font-semibold text-ink">
              Lock when app is hidden
            </span>
            <span className="block text-[0.71rem] text-ink-muted">
              Require unlock after {APP_NAME} leaves the foreground
            </span>
          </label>
          <Switch
            id="lock-on-blur"
            checked={securityPrefs.lockOnBlurEnabled}
            disabled={!securityOn}
            onCheckedChange={(checked) =>
              onSecurityPrefsChange({ lockOnBlurEnabled: checked })
            }
          />
        </div>
      </div>

      {securityOn ? (
        <form
          className="flex flex-col gap-4 border-t border-line pt-3"
          onSubmit={onRemoveMasterPassword}
          noValidate
        >
          <p className="m-0 text-[0.8125rem] leading-snug text-ink-muted">
            Removing the master password opens {APP_NAME} unlocked.
          </p>
          <Field
            label="Confirm master password"
            htmlFor="mp-remove"
            error={errors.remove}
          >
            <SecretInput
              id="mp-remove"
              autoComplete="current-password"
              value={removePassword}
              onChange={(e) => {
                onRemovePasswordChange(e.target.value);
                if (errors.remove) onClearError("remove");
              }}
              disabled={securityBusy}
              {...fieldControlProps("mp-remove", errors.remove)}
            />
          </Field>
          <Button type="submit" variant="destructive" disabled={securityBusy}>
            <span>
              {securityBusy ? "Removing…" : "Remove master password"}
            </span>
          </Button>
        </form>
      ) : null}
    </>
  );
}
