# Foxman roadmap

The **source of truth** for mock-server work is [`../ROADMAP.md`](../ROADMAP.md) (milestones M0–M8). Update that file whenever a feature ships, moves, or is re-prioritized.

## Where we are

| Area | State |
| --- | --- |
| UI shell | Next.js static export; overlay header, Atmosphere, ThemeToggle, command palette, projects list |
| Projects | Open a project into a collection workspace: folders plus saved HTTP and WebSocket requests |
| Request client | HTTP auth/body/history/cookies + WebSocket connect/send/ping; scratch tabs plus save-to-project; Rust commands in Tauri |
| Settings | Server / General / Security / About; Field forms |
| App lock | Optional master password, auto-lock, lock-on-hide; no vault |
| Mock Server | Multi-project list; each mock has its own port, env, folder tree, CRUD, generators, inspector |
| Server pref | Bind host default **0.0.0.0** in `foxman-server-prefs` and app-data `server-prefs.json`; port is per mock project |
| Updates | GitHub `foxman-team/foxman-app`; startup prompt + About check |
| CI / release | Draft GitHub Release + macOS/Linux Tauri installers after tests and `pnpm build` |

Do not copy Foxinal-only product pieces (terminal, SFTP, vault, nested inventory chrome). Request-collection folders are in scope, including collection-tree drag-and-drop. Project-list nesting stays out. Mock Server has its own folder/resource tree. Keep the blue theme. LAN publish, tunnels, GraphQL, and mock sockets stay later milestones.
