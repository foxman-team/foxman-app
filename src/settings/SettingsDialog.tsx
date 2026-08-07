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
  IconSun,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  DEFAULT_SERVER_PREFS,
  isValidPort,
  SERVER_PORT_MAX,
  SERVER_PORT_MIN,
  serverBaseUrl,
  type ServerPrefs,
} from "./serverPrefs";

type SettingsSection = "server" | "general" | "about";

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
  onThemeChange: (theme: Theme) => void;
  onChangeServerPrefs: (prefs: ServerPrefs) => void;
  onClose: () => void;
};

export function SettingsDialog({
  open,
  theme,
  serverPrefs,
  onThemeChange,
  onChangeServerPrefs,
  onClose,
}: SettingsDialogProps) {
  const [section, setSection] = useState<SettingsSection>("server");
  const [portText, setPortText] = useState(() => String(serverPrefs.port));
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
  }, [open, section, updateResult, updateBusy]);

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
    if (updateBusy) return;
    if (dirty) {
      toast.warning("Unsaved changes", "Apply or Discard before closing.");
      return;
    }
    onClose();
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
