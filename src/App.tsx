import { IconSettings } from "@tabler/icons-react";
import { useState } from "react";
import { Atmosphere } from "@/components/Atmosphere";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";
import { APP_NAME, APP_VERSION } from "@/lib/version";
import { SettingsDialog } from "@/settings/SettingsDialog";
import {
  loadServerPrefs,
  saveServerPrefs,
  serverBaseUrl,
  type ServerPrefs,
} from "@/settings/serverPrefs";

function App() {
  const { theme, setTheme, cycleTheme, label: themeLabel } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverPrefs, setServerPrefs] = useState<ServerPrefs>(() =>
    loadServerPrefs(),
  );

  function changeServerPrefs(prefs: ServerPrefs) {
    saveServerPrefs(prefs);
    setServerPrefs(prefs);
  }

  return (
    <div className="relative flex h-full min-h-dvh flex-col overflow-hidden">
      <Atmosphere />
      <header className="relative z-10 flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9 rounded-[22%]" />
          <div className="leading-tight">
            <p
              className="font-[family-name:var(--font-brand)] text-lg font-bold tracking-[-0.045em] text-ink"
              style={{ animation: "brand-settle 0.7s var(--ease-fox) both" }}
            >
              {APP_NAME}
            </p>
            <p className="text-xs font-medium text-ink-muted">v{APP_VERSION}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle theme={theme} label={themeLabel} onCycle={cycleTheme} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open settings"
            onClick={() => setSettingsOpen(true)}
          >
            <IconSettings size={18} stroke={1.75} aria-hidden />
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 pb-16">
        <div
          className="max-w-md text-center"
          style={{ animation: "panel-rise 0.55s var(--ease-fox) both" }}
        >
          <h1 className="font-[family-name:var(--font-brand)] text-3xl font-bold tracking-[-0.04em] text-ink">
            Mock &amp; publish APIs
          </h1>
          <p className="mt-3 text-sm font-medium leading-relaxed text-ink-muted">
            Empty shell ready — same Foxteam stack as Foxinal. Build the product
            from here.
          </p>
          <p className="mt-4 text-xs font-medium text-ink-muted">
            Mock server port:{" "}
            <span className="font-mono text-ink">
              {serverBaseUrl(serverPrefs.port)}
            </span>
          </p>
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen}
        theme={theme}
        serverPrefs={serverPrefs}
        onThemeChange={setTheme}
        onChangeServerPrefs={changeServerPrefs}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
