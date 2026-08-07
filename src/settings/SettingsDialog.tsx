import {
  IconCheck,
  IconDeviceDesktop,
  IconDownload,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconRefresh,
  IconServer2,
  IconSettings,
  IconShieldLock,
  IconSun,
  IconX,
} from "@tabler/icons-react";
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DialogIcon } from "@/components/DialogIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SecretInput } from "@/components/ui/secret-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import type { Theme } from "@/hooks/useTheme";
import { toast } from "@/lib/toast";
import {
  checkForUpdates,
  openReleasePage,
  skipVersion,
  type UpdateCheckResult,
} from "@/lib/updates";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import {
  changeMasterPassword,
  disableMasterPassword,
  enableMasterPassword,
  hasMasterPassword,
  MASTER_PASSWORD_MIN_LENGTH,
} from "@/security/masterPassword";
import {
  AUTO_LOCK_MINUTE_OPTIONS,
  type SecurityPrefs,
} from "@/security/prefs";
import {
  DEFAULT_SERVER_PREFS,
  isValidPort,
  SERVER_PORT_MAX,
  SERVER_PORT_MIN,
  serverBaseUrl,
  type ServerPrefs,
} from "./serverPrefs";

type SettingsSection = "server" | "general" | "security" | "about";

const THEME_OPTIONS: { id: Theme; label: string; icon: typeof IconSun }[] = [
  { id: "light", label: "Light", icon: IconSun },
  { id: "dark", label: "Dark", icon: IconMoon },
  { id: "system", label: "System", icon: IconDeviceDesktop },
];

/** Keep the segmented control inside the rail (reset shadcn Tabs chrome). */
const SETTINGS_TAB_TRIGGER_CLASS = cn(
  "!h-auto min-h-0 min-w-[4.5rem] flex-1 shrink",
  "inline-flex items-center justify-center gap-[0.35rem]",
  "rounded-[calc(var(--radius-md)-0.2rem)] border-0 bg-transparent",
  "px-2 py-[0.55rem] text-[0.78rem] leading-none font-semibold",
  "text-ink-muted shadow-none",
  "after:!hidden after:content-none",
  "hover:bg-transparent hover:text-ink",
  "data-active:!bg-surface-solid data-active:!text-ink data-active:!shadow-(--shadow-sm)",
  "dark:data-active:!border-transparent dark:data-active:!bg-surface-solid dark:data-active:!text-ink",
  "max-[720px]:[&>span]:hidden",
);

const SETTINGS_SECTION_CLASS = cn(
  "mt-0 flex flex-col gap-[0.85rem]",
  "motion-safe:animate-[panel-rise_0.28s_var(--ease)_both]",
  "data-[state=inactive]:!hidden",
);

type SettingsDialogProps = {
  open: boolean;
  theme: Theme;
  serverPrefs: ServerPrefs;
  securityEnabled: boolean;
  securityPrefs: SecurityPrefs;
  onThemeChange: (theme: Theme) => void;
  onChangeServerPrefs: (prefs: ServerPrefs) => void;
  onSecurityChange: () => void;
  onSecurityPrefsChange: (prefs: SecurityPrefs) => void;
  onClose: () => void;
};

export function SettingsDialog({
  open,
  theme,
  serverPrefs,
  securityEnabled,
  securityPrefs,
  onThemeChange,
  onChangeServerPrefs,
  onSecurityChange,
  onSecurityPrefsChange,
  onClose,
}: SettingsDialogProps) {
  const [section, setSection] = useState<SettingsSection>("server");
  const [portText, setPortText] = useState(() => String(serverPrefs.port));
  const [securityOn, setSecurityOn] = useState(securityEnabled);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [removePassword, setRemovePassword] = useState("");
  const [securityBusy, setSecurityBusy] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(
    null,
  );
  const [bodyHeight, setBodyHeight] = useState<number | undefined>(undefined);
  const bodyInnerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSection("server");
    setPortText(String(serverPrefs.port));
    setSecurityOn(hasMasterPassword());
    setCurrentPassword("");
    setNextPassword("");
    setConfirmPassword("");
    setRemovePassword("");
    setSecurityBusy(false);
    setUpdateResult(null);
    setUpdateBusy(false);
    setBodyHeight(undefined);
  }, [open, serverPrefs]);

  useLayoutEffect(() => {
    if (!open) return;
    const node = bodyInnerRef.current;
    if (!node) return;

    const syncHeight = () => {
      setBodyHeight(node.scrollHeight);
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, section, securityOn, updateResult, updateBusy]);

  const trimmedPort = portText.trim();
  const parsedPort = Number.parseInt(trimmedPort, 10);
  const portValid = isValidPort(parsedPort);
  const dirty = trimmedPort !== String(serverPrefs.port);
  const atDefaults = parsedPort === DEFAULT_SERVER_PREFS.port;

  function applyServer() {
    if (!portValid) {
      toast.error(
        `Enter a port between ${SERVER_PORT_MIN} and ${SERVER_PORT_MAX}.`,
      );
      return;
    }
    onChangeServerPrefs({ ...serverPrefs, port: parsedPort });
    toast.success("Server settings saved", serverBaseUrl(parsedPort));
  }

  function requestClose() {
    if (securityBusy || updateBusy) return;
    if (dirty) {
      toast.warning("Unsaved changes", "Apply or Discard before closing.");
      return;
    }
    onClose();
  }

  function clearSecurityForm() {
    setCurrentPassword("");
    setNextPassword("");
    setConfirmPassword("");
    setRemovePassword("");
  }

  function updateSecurityPrefs(patch: Partial<SecurityPrefs>) {
    onSecurityPrefsChange({ ...securityPrefs, ...patch });
  }

  async function handleSetMasterPassword(e: FormEvent) {
    e.preventDefault();

    if (securityOn && !currentPassword) {
      toast.error("Enter your current master password.");
      return;
    }

    if (nextPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setSecurityBusy(true);
    try {
      const result = securityOn
        ? await changeMasterPassword(currentPassword, nextPassword)
        : await enableMasterPassword(nextPassword);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const wasOn = securityOn;
      setSecurityOn(true);
      clearSecurityForm();
      toast.success(
        wasOn
          ? "Master password updated."
          : `Master password set. ${APP_NAME} will ask for it on launch.`,
      );
      onSecurityChange();
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleRemoveMasterPassword(e: FormEvent) {
    e.preventDefault();

    if (!removePassword) {
      toast.error("Enter your master password to remove it.");
      return;
    }

    setSecurityBusy(true);
    try {
      const result = await disableMasterPassword(removePassword);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSecurityOn(false);
      clearSecurityForm();
      onSecurityPrefsChange({
        ...securityPrefs,
        autoLockEnabled: false,
        lockOnBlurEnabled: false,
      });
      toast.success(`Master password removed. ${APP_NAME} opens unlocked.`);
      onSecurityChange();
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleCheckForUpdates() {
    if (updateBusy) return;
    setUpdateBusy(true);
    setUpdateResult(null);
    try {
      const result = await checkForUpdates({ force: true });
      setUpdateResult(result);
      if (result.status === "up-to-date") {
        toast.success("You’re up to date.", `${APP_NAME} v${APP_VERSION}`);
      } else if (result.status === "available") {
        toast.info(`Update available: v${result.latest.version}`);
      } else if (result.status === "error") {
        toast.error(result.error);
      }
    } finally {
      setUpdateBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) requestClose();
      }}
    >
      <DialogContent size="settings" showCloseButton={false} className="gap-0">
        <div className="flex items-start justify-between gap-3">
          <DialogHeader>
            <DialogIcon>
              <IconSettings size={22} stroke={1.75} />
            </DialogIcon>
            <div>
              <DialogTitle>Settings</DialogTitle>
              <DialogDescription>
                Preferences for this app instance.
              </DialogDescription>
            </div>
          </DialogHeader>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-8 shrink-0 rounded-[var(--radius-xs)] text-ink-muted hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] hover:text-ink"
            aria-label="Close settings"
            onClick={requestClose}
          >
            <IconX size={18} stroke={1.75} aria-hidden />
          </Button>
        </div>

        <Tabs
          value={section}
          onValueChange={(value) => setSection(value as SettingsSection)}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <TabsList
            aria-label="Settings sections"
            className="relative z-10 !mt-4 !mb-[0.95rem] !flex !h-auto min-h-0 w-full shrink-0 flex-wrap items-stretch justify-stretch gap-1 overflow-visible rounded-[var(--radius-md)] border border-line bg-[var(--field-bg)] !p-[0.2rem] group-data-horizontal/tabs:!h-auto"
          >
            <TabsTrigger value="server" className={SETTINGS_TAB_TRIGGER_CLASS}>
              <IconServer2 size={16} stroke={1.75} aria-hidden />
              <span>Server</span>
            </TabsTrigger>
            <TabsTrigger value="general" className={SETTINGS_TAB_TRIGGER_CLASS}>
              <IconPalette size={16} stroke={1.75} aria-hidden />
              <span>General</span>
            </TabsTrigger>
            <TabsTrigger
              value="security"
              className={SETTINGS_TAB_TRIGGER_CLASS}
            >
              <IconShieldLock size={16} stroke={1.75} aria-hidden />
              <span>Security</span>
            </TabsTrigger>
            <TabsTrigger value="about" className={SETTINGS_TAB_TRIGGER_CLASS}>
              <IconInfoCircle size={16} stroke={1.75} aria-hidden />
              <span>About</span>
            </TabsTrigger>
          </TabsList>

          {section === "server" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-[0.85rem]">
              <div className="shrink-0 space-y-[0.85rem]">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[0.78rem] font-semibold">
                      Base URL
                    </Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 shrink-0 px-2 text-[0.72rem] text-ink-muted hover:text-ink"
                      disabled={atDefaults}
                      onClick={() =>
                        setPortText(String(DEFAULT_SERVER_PREFS.port))
                      }
                    >
                      <IconRefresh size={14} stroke={1.75} aria-hidden />
                      Defaults
                    </Button>
                  </div>
                  <p
                    className="m-0 truncate rounded-[var(--radius-sm)] border border-line bg-[var(--field-bg)] px-[0.85rem] py-2.5 font-mono text-[0.85rem] text-ink"
                    aria-live="polite"
                  >
                    {portValid
                      ? serverBaseUrl(parsedPort)
                      : "http://localhost:…"}
                  </p>
                  <p className="m-0 text-[0.75rem] leading-snug text-ink-muted">
                    Mock endpoints are served from this address while the server
                    is running.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="server-port"
                    className="text-[0.78rem] font-semibold"
                  >
                    Port
                  </Label>
                  <Input
                    id="server-port"
                    type="number"
                    inputMode="numeric"
                    min={SERVER_PORT_MIN}
                    max={SERVER_PORT_MAX}
                    step={1}
                    value={portText}
                    onChange={(e) => setPortText(e.currentTarget.value)}
                    aria-invalid={trimmedPort !== "" && !portValid}
                    aria-describedby="server-port-hint"
                    className="h-10"
                  />
                  <p
                    id="server-port-hint"
                    className={cn(
                      "m-0 text-[0.75rem] leading-snug",
                      trimmedPort !== "" && !portValid
                        ? "font-semibold text-destructive"
                        : "text-ink-muted",
                    )}
                  >
                    {trimmedPort !== "" && !portValid
                      ? `Pick a port between ${SERVER_PORT_MIN} and ${SERVER_PORT_MAX}.`
                      : `Ports below ${SERVER_PORT_MIN} need elevated permissions. Default is ${DEFAULT_SERVER_PREFS.port}.`}
                  </p>
                </div>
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
                    onClick={() => setPortText(String(serverPrefs.port))}
                  >
                    Discard
                  </Button>
                  <Button
                    type="button"
                    disabled={!dirty || !portValid}
                    onClick={applyServer}
                  >
                    <IconCheck size={16} stroke={1.75} aria-hidden />
                    <span>Apply</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "min-h-0 flex-1 overflow-x-hidden overflow-y-auto pr-[0.15rem] [scrollbar-width:thin]",
                bodyHeight !== undefined &&
                  "motion-safe:transition-[height] motion-safe:duration-300 motion-safe:ease-[var(--ease)]",
              )}
              style={
                bodyHeight !== undefined
                  ? { height: `min(${bodyHeight}px, 100%)` }
                  : undefined
              }
            >
              <div ref={bodyInnerRef} className="block">
                <TabsContent value="general" className={SETTINGS_SECTION_CLASS}>
                  <div className="flex flex-col gap-1.5">
                    <Label
                      id="appearance-label"
                      className="text-[0.78rem] font-semibold"
                    >
                      Appearance
                    </Label>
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
                </TabsContent>

                <TabsContent
                  value="security"
                  className={SETTINGS_SECTION_CLASS}
                >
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
                    className="flex flex-col gap-3"
                    onSubmit={handleSetMasterPassword}
                  >
                    {securityOn ? (
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor="mp-current"
                          className="text-[0.78rem] font-semibold"
                        >
                          Current master password
                        </Label>
                        <SecretInput
                          id="mp-current"
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) =>
                            setCurrentPassword(e.currentTarget.value)
                          }
                          placeholder="••••••••"
                          disabled={securityBusy}
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="mp-new"
                        className="text-[0.78rem] font-semibold"
                      >
                        {securityOn ? "New master password" : "Master password"}
                      </Label>
                      <SecretInput
                        id="mp-new"
                        autoComplete="new-password"
                        value={nextPassword}
                        onChange={(e) => setNextPassword(e.currentTarget.value)}
                        placeholder={`At least ${MASTER_PASSWORD_MIN_LENGTH} characters`}
                        disabled={securityBusy}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="mp-confirm"
                        className="text-[0.78rem] font-semibold"
                      >
                        Confirm master password
                      </Label>
                      <SecretInput
                        id="mp-confirm"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) =>
                          setConfirmPassword(e.currentTarget.value)
                        }
                        placeholder="••••••••"
                        disabled={securityBusy}
                      />
                    </div>

                    <div className="flex flex-wrap gap-[0.45rem]">
                      <Button
                        type="submit"
                        disabled={
                          securityBusy ||
                          !nextPassword ||
                          !confirmPassword ||
                          (securityOn && !currentPassword)
                        }
                      >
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
                      <Label
                        htmlFor="auto-lock-enabled"
                        className="text-[0.8125rem] font-semibold"
                      >
                        Auto-lock after inactivity
                      </Label>
                      <Switch
                        id="auto-lock-enabled"
                        checked={securityPrefs.autoLockEnabled}
                        disabled={!securityOn}
                        onCheckedChange={(checked) =>
                          updateSecurityPrefs({ autoLockEnabled: checked })
                        }
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="auto-lock-minutes"
                        className="text-[0.78rem] font-semibold"
                      >
                        Idle timeout
                      </Label>
                      <Select
                        value={String(securityPrefs.autoLockMinutes)}
                        onValueChange={(value) =>
                          updateSecurityPrefs({ autoLockMinutes: Number(value) })
                        }
                        disabled={!securityOn || !securityPrefs.autoLockEnabled}
                      >
                        <SelectTrigger
                          id="auto-lock-minutes"
                          className="!h-10 w-full min-w-0"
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
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <Label
                        htmlFor="lock-on-blur"
                        className="text-[0.8125rem] font-semibold"
                      >
                        Lock when app is hidden
                      </Label>
                      <Switch
                        id="lock-on-blur"
                        checked={securityPrefs.lockOnBlurEnabled}
                        disabled={!securityOn}
                        onCheckedChange={(checked) =>
                          updateSecurityPrefs({ lockOnBlurEnabled: checked })
                        }
                      />
                    </div>
                  </div>

                  {securityOn ? (
                    <form
                      className="flex flex-col gap-3 border-t border-line pt-3"
                      onSubmit={handleRemoveMasterPassword}
                    >
                      <p className="m-0 text-[0.8125rem] leading-snug text-ink-muted">
                        Removing the master password opens {APP_NAME} unlocked.
                      </p>
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor="mp-remove"
                          className="text-[0.78rem] font-semibold"
                        >
                          Confirm master password
                        </Label>
                        <SecretInput
                          id="mp-remove"
                          autoComplete="current-password"
                          value={removePassword}
                          onChange={(e) =>
                            setRemovePassword(e.currentTarget.value)
                          }
                          placeholder="••••••••"
                          disabled={securityBusy}
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="destructive"
                        disabled={securityBusy || !removePassword.trim()}
                      >
                        <span>
                          {securityBusy ? "Removing…" : "Remove master password"}
                        </span>
                      </Button>
                    </form>
                  ) : null}
                </TabsContent>

                <TabsContent
                  value="about"
                  className={cn(
                    SETTINGS_SECTION_CLASS,
                    "items-center px-2 py-6 text-center",
                  )}
                >
                  <p className="m-0 font-(family-name:--font-brand) text-2xl font-bold tracking-tight text-ink">
                    {APP_NAME}
                  </p>
                  <p className="mt-[0.35rem] mb-0 text-[0.95rem] font-semibold text-fox">
                    v{APP_VERSION}
                  </p>
                  <p className="m-0 text-[0.78rem] leading-[1.45] text-ink-muted">
                    Mock and publish APIs from one place.
                  </p>

                  <div className="mt-5 flex w-full max-w-72 flex-col items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 w-full"
                      disabled={updateBusy}
                      onClick={() => void handleCheckForUpdates()}
                    >
                      <IconRefresh size={16} stroke={1.75} aria-hidden />
                      <span>
                        {updateBusy ? "Checking…" : "Check for updates"}
                      </span>
                    </Button>

                    {updateResult?.status === "up-to-date" ? (
                      <p className="m-0 text-[0.78rem] font-semibold text-ink-muted">
                        You’re up to date.
                      </p>
                    ) : null}

                    {updateResult?.status === "available" ? (
                      <div className="flex w-full flex-col items-center gap-2">
                        <p className="m-0 text-[0.78rem] font-semibold text-ink">
                          v{updateResult.latest.version} is available
                          {updateResult.skipped ? " (skipped)" : ""}.
                        </p>
                        <div className="flex flex-wrap justify-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              void openReleasePage(
                                updateResult.latest.htmlUrl,
                              ).catch(() => {
                                toast.error("Could not open the release page.");
                              });
                            }}
                          >
                            <IconDownload size={16} stroke={1.75} aria-hidden />
                            <span>Open release</span>
                          </Button>
                          {!updateResult.skipped ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                skipVersion(updateResult.latest.version);
                                setUpdateResult({
                                  ...updateResult,
                                  skipped: true,
                                });
                                toast.message(
                                  `Skipped v${updateResult.latest.version}`,
                                );
                              }}
                            >
                              Skip this version
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    {updateResult?.status === "error" ? (
                      <p className="m-0 text-[0.78rem] font-semibold text-destructive">
                        {updateResult.error}
                      </p>
                    ) : null}
                  </div>
                </TabsContent>
              </div>
            </div>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
