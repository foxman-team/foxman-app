# UI & Styling

Foxman uses the same liquid-glass system as Foxinal, with a **blue** brand.

## Stack

- Tailwind CSS v4 tokens in `src/index.css`
- shadcn/ui under `src/components/ui/*`
- Tabler icons (`@tabler/icons-react`), prefer `stroke={1.75}`
- System UI for chrome (`--font-ui`); Space Grotesk for the wordmark / unlock hero
- Sonner toasts (`src/lib/toast.ts`)

## Theme

- Modes: `light`, `dark`, `system` (default) — `foxman-theme` via `useTheme`
- Brand tokens keep `--fox*` names but hold blue: `--fox` / `--fox-deep` `#2563eb` / `#1d4ed8` (light), `#2563eb` / `#3b82f6` (dark); `--fox-bright` `#3b82f6` / `#60a5fa`
- Dark tokens live in `.dark, [data-theme="dark"]` **and** the `prefers-color-scheme: dark` → `[data-theme="system"]` block
- Overlay titlebar: `titleBarStyle: Overlay`; header is a `data-tauri-drag-region`; extra top padding on macOS Tauri for traffic lights
- Header chrome matches Foxinal density: clamp padding, `1.65rem` brand mark, primary nav pills, command-palette search field, outline action buttons
- Collection breadcrumbs use a compact `rounded-sm` pill (`border-line/70`, `bg-surface/60`, light blur) with chevron separators, ghost crumb buttons, muted ancestors, and the current crumb in `--fox`
- Selected tabs and nav pills use a blue `--fox` fill plus `border-fox/35` so the active state stays visible in light theme
- Dialog overlay uses a cool blue scrim (`--overlay`); delete confirms keep the shared dialog chrome with a danger icon and a red action. Dark `--error` stays a saturated red so Delete does not wash out to salmon

## Forms

- Wrap controls in `Field` / `FieldGroup`
- Validation errors sit **under** the field
- Password fields have no bullet placeholders

## Keyboard

- `Cmd/Ctrl+K` — Command palette
- `Cmd/Ctrl+,` — Settings
- `Cmd/Ctrl+F` — Project search, or collection search while a project is open
- `Cmd/Ctrl+L` — Lock (when master password is enabled)
- `Cmd/Ctrl+Enter` — Send the HTTP request or WebSocket message
