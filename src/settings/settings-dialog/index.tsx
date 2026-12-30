"use client";

import {
  IconInfoCircle,
  IconPalette,
  IconServer2,
  IconSettings,
  IconShieldLock,
  IconX,
} from "@tabler/icons-react";
import {
  type FormEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { DialogIcon } from "@/components/dialog-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  type UpdateCheckResult,
} from "@/lib/updates";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import {
  changeMasterPassword,
  disableMasterPassword,
  enableMasterPassword,
  hasMasterPassword,
  validateMasterPasswordInput,
} from "@/security/masterPassword";
import type { SecurityPrefs } from "@/security/prefs";
import {
  DEFAULT_SERVER_PREFS,
  displayBindHost,
  isValidBindHost,
  normalizeBindHost,
  type ServerPrefs,
} from "@/settings/serverPrefs";
import { SettingsAboutSection } from "./_components/settings-about-section";
import { SettingsGeneralSection } from "./_components/settings-general-section";
import { SettingsSecuritySection, type SecurityErrors } from "./_components/settings-security-section";
import { SettingsServerSection } from "./_components/settings-server-section";

type SettingsSection = "server" | "general" | "security" | "about";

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
  "motion-safe:animate-[settings-panel-in_0.18s_var(--ease-fox)_both]",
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
  const [hostText, setHostText] = useState(() => serverPrefs.host);
  const [hostError, setHostError] = useState<string | undefined>();
  const [securityOn, setSecurityOn] = useState(securityEnabled);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [removePassword, setRemovePassword] = useState("");
  const [securityErrors, setSecurityErrors] = useState<SecurityErrors>({});
  const [securityBusy, setSecurityBusy] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(
    null,
  );
  const [bodyHeight, setBodyHeight] = useState<number | undefined>(undefined);
  const bodyInnerRef = useRef<HTMLDivElement | null>(null);
  const serverPrefsRef = useRef(serverPrefs);
  serverPrefsRef.current = serverPrefs;

  useEffect(() => {
    if (!open) return;
    setSection("server");
    setHostText(serverPrefsRef.current.host);
    setHostError(undefined);
    setSecurityOn(hasMasterPassword());
    setCurrentPassword("");
    setNextPassword("");
    setConfirmPassword("");
    setRemovePassword("");
    setSecurityErrors({});
    setSecurityBusy(false);
    setUpdateResult(null);
    setUpdateBusy(false);
    setBodyHeight(undefined);
  }, [open]);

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

  const trimmedHost = hostText.trim();
  const dirty = trimmedHost !== serverPrefs.host;

  function applyServer() {
    if (!isValidBindHost(trimmedHost)) {
      setHostError("Enter a bind host such as 0.0.0.0.");
      return;
    }
    const host = normalizeBindHost(trimmedHost);
    setHostError(undefined);
    setHostText(host);
    onChangeServerPrefs({ host });
    toast.success(
      "Server settings saved",
      `http://${displayBindHost(host)}:<project port>`,
    );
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
    setSecurityErrors({});
  }

  async function handleSetMasterPassword(e: FormEvent) {
    e.preventDefault();
    const nextErrors: SecurityErrors = {};
    if (securityOn && !currentPassword) {
      nextErrors.current = "Enter your current master password.";
    }
    const passwordError = validateMasterPasswordInput(nextPassword);
    if (passwordError) nextErrors.next = passwordError;
    if (!confirmPassword) {
      nextErrors.confirm = "Confirm the new master password.";
    } else if (nextPassword !== confirmPassword) {
      nextErrors.confirm = "New passwords do not match.";
    }
    if (nextErrors.current || nextErrors.next || nextErrors.confirm) {
      setSecurityErrors(nextErrors);
      return;
    }

    setSecurityBusy(true);
    setSecurityErrors({});
    try {
      const result = securityOn
        ? await changeMasterPassword(currentPassword, nextPassword)
        : await enableMasterPassword(nextPassword);
      if (!result.ok) {
        const lower = result.error.toLowerCase();
        if (lower.includes("least") || lower.includes("character")) {
          setSecurityErrors({ next: result.error });
        } else if (securityOn) {
          setSecurityErrors({ current: result.error });
        } else {
          toast.error(result.error);
        }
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
      setSecurityErrors({ remove: "Enter your master password to remove it." });
      return;
    }

    setSecurityBusy(true);
    setSecurityErrors({});
    try {
      const result = await disableMasterPassword(removePassword);
      if (!result.ok) {
        setSecurityErrors({ remove: result.error });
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
            <SettingsServerSection
              hostText={hostText}
              savedHost={serverPrefs.host}
              hostError={hostError}
              onHostTextChange={(value) => {
                setHostText(value);
                if (hostError) setHostError(undefined);
              }}
              onResetDefaults={() => setHostText(DEFAULT_SERVER_PREFS.host)}
              onDiscard={() => {
                setHostText(serverPrefs.host);
                setHostError(undefined);
              }}
              onApply={applyServer}
            />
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
                  <SettingsGeneralSection
                    theme={theme}
                    onThemeChange={onThemeChange}
                  />
                </TabsContent>

                <TabsContent
                  value="security"
                  className={SETTINGS_SECTION_CLASS}
                >
                  <SettingsSecuritySection
                    securityOn={securityOn}
                    securityBusy={securityBusy}
                    securityPrefs={securityPrefs}
                    currentPassword={currentPassword}
                    nextPassword={nextPassword}
                    confirmPassword={confirmPassword}
                    removePassword={removePassword}
                    errors={securityErrors}
                    onCurrentPasswordChange={setCurrentPassword}
                    onNextPasswordChange={setNextPassword}
                    onConfirmPasswordChange={setConfirmPassword}
                    onRemovePasswordChange={setRemovePassword}
                    onClearError={(key) =>
                      setSecurityErrors((prev) => ({
                        ...prev,
                        [key]: undefined,
                      }))
                    }
                    onSetMasterPassword={(e) => void handleSetMasterPassword(e)}
                    onRemoveMasterPassword={(e) =>
                      void handleRemoveMasterPassword(e)
                    }
                    onSecurityPrefsChange={(patch) =>
                      onSecurityPrefsChange({ ...securityPrefs, ...patch })
                    }
                  />
                </TabsContent>

                <TabsContent
                  value="about"
                  className={cn(
                    SETTINGS_SECTION_CLASS,
                    "items-center px-2 py-6 text-center",
                  )}
                >
                  <SettingsAboutSection
                    updateBusy={updateBusy}
                    updateResult={updateResult}
                    onCheckForUpdates={() => void handleCheckForUpdates()}
                    onSkipVersion={(result) =>
                      setUpdateResult({ ...result, skipped: true })
                    }
                  />
                </TabsContent>
              </div>
            </div>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
