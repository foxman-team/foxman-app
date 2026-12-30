"use client";

import { IconDownload, IconRefresh } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import {
  openReleasePage,
  skipVersion,
  type UpdateCheckResult,
} from "@/lib/updates";
import { APP_NAME, APP_VERSION } from "@/lib/version";

type SettingsAboutSectionProps = {
  updateBusy: boolean;
  updateResult: UpdateCheckResult | null;
  onCheckForUpdates: () => void;
  onSkipVersion: (result: Extract<UpdateCheckResult, { status: "available" }>) => void;
};

export function SettingsAboutSection({
  updateBusy,
  updateResult,
  onCheckForUpdates,
  onSkipVersion,
}: SettingsAboutSectionProps) {
  return (
    <>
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
          onClick={onCheckForUpdates}
        >
          <IconRefresh size={16} stroke={1.75} aria-hidden />
          <span>{updateBusy ? "Checking…" : "Check for updates"}</span>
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
                  void openReleasePage(updateResult.latest.htmlUrl).catch(
                    () => {
                      toast.error("Could not open the release page.");
                    },
                  );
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
                    onSkipVersion(updateResult);
                    toast.message(`Skipped v${updateResult.latest.version}`);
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
    </>
  );
}
