# Development & Build Workflows

Guidelines for setting up the environment, running the app locally, adding features, and building distribution packages for macOS and Linux.

---

## Prerequisites

- **Node.js**: LTS (v20+)
- **Package Manager**: [pnpm](https://pnpm.io/)
- **Rust**: Latest stable toolchain (`rustup update stable`); Tauri 2.12 needs rustc ≥ 1.90
- **Tauri Prerequisites**: See [Tauri 2 Prerequisites](https://tauri.app/start/prerequisites/)
- **Tauri line**: keep Rust `tauri` / `tauri-build` and JS `@tauri-apps/api` / `@tauri-apps/cli` on **2.12** (`~2.12`). That pulls `tao` ≥ 0.37.2, which stops the macOS 27 Writing Tools `sendEvent:` abort. Do not `cargo update` onto 2.13+ without an explicit upgrade.

Foxman ships as native Tauri installers (`.dmg`, `.AppImage`, `.deb`, `.rpm`). There is no Docker production image and no marketing-site sibling repo.

---

## Commands

### Development

```bash
pnpm install
./dev.sh              # full app — pnpm tauri dev; Next :1420
pnpm tauri dev        # same, without the helper wrapper
pnpm dev              # frontend only
```

`./dev.sh` installs frontend deps if `node_modules` is missing and prefixes logs with `[app]`. Ctrl+C stops the runner.

### Testing

```bash
pnpm typecheck
pnpm test                 # Vitest + React Testing Library
pnpm test:coverage        # v8 coverage; 80% lines/functions/statements, 70% branches
pnpm test:watch
pnpm test:rust
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
```

Frontend coverage includes `src/lib`, `src/security`, `src/projects` helpers, `src/request` helpers, `src/mock` helpers, settings prefs, hooks, and shared chrome. Large orchestrators (`project-dialog`, collection dialogs, `projects-page`, `project-workspace`, `lock-screen`, `settings-dialog`, HTTP/Socket workspaces, Mock Server workspace and dialogs) stay tested as flows but are excluded from the threshold set, matching Foxinal.

Rust tests start the mock server on an ephemeral port and cover health plus a CRUD resource (`pnpm test:rust`).

Form and dialog tests live next to the component (`<name>.test.tsx`). Cover the process: first keystroke shows no field error, a parent re-render with a cloned entity keeps in-progress input, invalid submit shows the error under the field, typing clears that error, and a valid save succeeds.

### Building & Packaging

```bash
pnpm build            # Next.js static export to out/
pnpm tauri build      # installers under src-tauri/target/release/bundle/
```

---

## Versioning & Releases

`pnpm version:*` runs `scripts/release.mjs`: preflight git, typecheck/test/test:rust, bump via `scripts/set-version.mjs`, `cargo update -p foxman --offline`, commit `chore: release vX.Y.Z`, annotated tag, push.

```bash
pnpm version:patch
pnpm version:minor
pnpm version:major
pnpm version:set 0.2.0
node scripts/release.mjs --bump patch --no-push
node scripts/set-version.mjs 0.2.0   # bump files only, no git
```

CI: `.github/workflows/release.yml`

1. `prepare` resolves the version once and creates or reuses a draft GitHub Release.
2. `publish-tauri` matrix (macOS arm64, macOS x64, Linux x64) runs `pnpm test`, `pnpm test:rust`, and `pnpm build`, then uploads installers into that same `releaseId`.

Trigger: push tag `v*` or Actions → **release** → Run workflow. Restore-point tags must **not** use `v*` — those trigger the release workflow.

macOS builds are unsigned. After installing, users run `xattr -cr /Applications/foxman.app`.

Prefer org/repo Workflow permissions → **Read and write**. If that is locked, set secret `RELEASE_TOKEN` (PAT with contents write).

---

## Related Documentation

- [System Architecture](architecture.md)
- [Agent & Contributor Guide](../AGENTS.md)
- [Roadmap](roadmap.md)
