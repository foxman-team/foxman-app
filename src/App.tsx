import { Atmosphere } from "@/components/Atmosphere";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/hooks/useTheme";
import { APP_NAME, APP_VERSION } from "@/lib/version";

function App() {
  const { theme, cycleTheme, label: themeLabel } = useTheme();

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
        <ThemeToggle theme={theme} label={themeLabel} onCycle={cycleTheme} />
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
        </div>
      </main>
    </div>
  );
}

export default App;
