# Architecture

Foxman is a local-first desktop app for mocking and publishing APIs. The shell is built on **Tauri ~2.12** (Rust, `tao` ≥ 0.37.2) and **Next.js 16 Static Export / React 19**. The local mock HTTP server is documented in [`mock-server.md`](mock-server.md). The HTTP and WebSocket request client is documented in [`request-client.md`](request-client.md).

Foxman shares Foxinal’s frontend conventions and chrome, with a **blue** brand. It does **not** include Foxinal’s terminal, SFTP, vault, or nested inventory chrome. Request collections inside a project use folders and saved HTTP / WebSocket items, with drag-and-drop on that collection tree only.

Production builds are native Tauri installers uploaded to a draft GitHub Release. There is no Docker image and no `foxman-web` sibling.

## Directory structure

```
foxman-app/
├── src/
│   ├── app/                     # Next.js App Router (static export)
│   │   ├── _components/foxman-app/
│   │   ├── layout.tsx           # Root layout, single <main>, fonts, Toaster
│   │   └── page.tsx             # Client entry rendering FoxmanApp (ssr: false)
│   ├── components/              # Shared UI, folder-per-component
│   ├── hooks/
│   ├── lib/                     # utils, toast, version, updates, shortcuts
│   ├── mock/                    # Mock Server view, schema, data table
│   ├── projects/                # Project list, collection trees, workspace
│   ├── request/                 # HTTP + WebSocket client workspaces
│   ├── security/                # App lock (no vault)
│   └── settings/
├── src-tauri/                   # Tauri 2, opener + dialog, HTTP/WS, axum mock server
├── scripts/                     # set-version.mjs, release.mjs
├── .github/workflows/           # release.yml — tests, then Tauri bundles
├── docs/
├── dev.sh                       # ./dev.sh → pnpm tauri dev
└── ROADMAP.md
```

## Runtime

- `src/app/page.tsx` loads `FoxmanApp` with `dynamic(..., { ssr: false })` so `localStorage` is available.
- `FoxmanApp` gates on the optional master password, then renders the overlay header + Projects / Mock Server / HTTP / Socket views.
- Projects persist in `localStorage` (`foxman-projects`), including each project’s request-collection tree and environment variables. Postman Collection v2.1 JSON and current environment exports can be imported from a local file. Opening a project stays in the Projects view. Mock projects (port, env, folders, resources) persist as JSON in the app data dir (`mock-store.json`); Rust owns that serving state. Bind host lives in `foxman-server-prefs` and `server-prefs.json` (default `0.0.0.0`).
- Each mock project binds the global host plus its own port. Commands: `server_start` / `server_stop` with `projectId`, `server_status`. Health: `GET /__foxman/health`. Routes are `/{resource}` on that project’s origin.
- HTTP requests go through the `http_request` / `http_cancel` commands. WebSocket sessions use `ws_connect` / `ws_send` / `ws_ping` / `ws_disconnect` and `foxman-ws` events.
- Startup update check uses the public GitHub latest-release API (`src/lib/updates.ts`).
- Tauri commands, when added, must be `async` / `spawn_blocking`, registered in `src-tauri/src/lib.rs`, and allowed in `capabilities/default.json`.

## Related documentation

- [UI & styling](ui-and-styling.md)
- [Frontend style guide](style-guide/README.md)
- [App lock](security.md)
- [Projects](projects.md)
- [Request client](request-client.md)
- [Mock server](mock-server.md)
- [Development workflow](development-workflow.md)
- [Roadmap](roadmap.md)
