# Foxman Roadmap

Reference product: [mockapi.io](https://mockapi.io) — hosted REST mocking (projects, resources,
Faker-generated data, relations, query semantics, custom responses).
Foxman is the **local desktop** answer to it: no account, no quotas, works offline, and the
project file lives next to your code.

---

## Where we are today

| Area | State |
|---|---|
| UI shell | Next.js static export; overlay header, Atmosphere, ThemeToggle menu, command palette, projects list |
| Projects | Open a project into folders and saved HTTP / WebSocket requests; scratch HTTP and Socket tabs remain |
| Request client | HTTP (auth, body modes, history, cookies, cancel) and WebSocket connect/send/ping |
| Mock Server | Multi-project mocks; each project has its own port, env, tree, and run state; M0–M6 REST |
| Settings | Server / General / Security / About; Field forms; sticky Apply on Server |
| App lock | Optional master password, auto-lock, lock-on-hide; no vault |
| Server pref | Bind host (default `0.0.0.0`) in `foxman-server-prefs` and app-data `server-prefs.json`; listen port is per mock project |
| Updates | Startup prompt + About check against GitHub releases |
| CI / release | Draft GitHub Release; tests + `pnpm build` then macOS/Linux Tauri installers |
| Rust | HTTP/WS client commands plus mock server commands (`server_*`, `mock_*`) in `src-tauri/src/mock/` |

Request collections (folders + saved HTTP / WebSocket drafts) live on each project in `localStorage`. Mock projects (port, env, folders, resources, rows) persist as JSON in the app data dir; Rust owns serving state. Header order: Projects, Mock Server, HTTP, Socket. See [`docs/mock-server.md`](docs/mock-server.md).

---

## mockapi.io feature inventory

Everything the reference product exposes, as documented in its
[wiki](https://github.com/mockapi-io/docs/wiki):

1. **Projects** — each gets a unique base URL; all resources hang off it.
2. **Resources** — a named entity (`tasks`) with a field schema.
3. **Auto CRUD** — `GET /tasks`, `GET /tasks/:id`, `POST`, `PUT`, `PATCH`, `DELETE`.
4. **Faker generators** — per field, ~200 Faker.js methods (`name.fullName`, `date.recent`,
   `image.avatar`, `internet.email`, `datatype.uuid`, …).
5. **Data generation & editing** — generate N records; inspect/edit rows in a data modal.
6. **Relations** — parent/child resource tree → nested endpoints
   `/users/:userId/tasks/:taskId`, children reachable nested *and* flat.
7. **Filtering** — `search=` / `filter=` (any field) and `field_name=value` (single field).
8. **Pagination** — `page` \| `p`, `limit` \| `l`.
9. **Sorting** — `sortBy` \| `sortby` \| `orderBy` \| `orderby`, plus `order=asc|desc` (defaults `asc`).
10. **Custom responses** — per-endpoint body template with `$mockData`, `$count`, literal JSON,
    and inline Faker tokens (`$datatype.uuid`). Paid tier.
11. **Conventions** — expects `content-type: application/json`; body is JSON.
12. **Paid / unshipped** — collaboration; custom endpoints and webhooks are "coming soon".

### Where Foxman can beat it

Being a desktop app is the whole advantage — these have no equivalent upstream:

- Unlimited projects/resources; no signup, no network dependency.
- Project file on disk → commit it, review it in a PR, share it with the team.
- Live **request inspector** (every hit, timing, body) — impossible in a hosted free tier.
- **Latency / fault injection** for testing loading and error states.
- **OpenAPI and request-collection import** to bootstrap a mock from an existing spec.
- **Proxy + record/replay** against a real backend.
- **Publish**: expose on the LAN (phone/simulator on the same Wi-Fi) or through a tunnel.

---

## Architecture decisions to make before M1

These block the first slice; decide them explicitly rather than by accident.

| # | Decision | Options | Leaning |
|---|---|---|---|
| 1 | Multi-project addressing | slug prefix on one port vs a port per project | **Port per mock project**; global bind host default `0.0.0.0` |
| 2 | Faker implementation | Rust [`fake`](https://crates.io/crates/fake) vs generate in JS with `@faker-js/faker` and persist | JS generation (name-compatible with mockapi, richer catalog); Rust only serves stored rows |
| 3 | Storage | one JSON file per project in the app data dir vs SQLite | JSON — human-readable, git-friendly, matches "share the project file" |
| 4 | Source of truth | Rust owns state, UI queries it vs UI owns it, pushes to Rust | Rust owns it; the HTTP server must serve without a window |
| 5 | Record ids | mockapi-style incrementing `"1"` strings vs UUID | Incrementing strings, for drop-in URL parity |
| 6 | Schema typing | typed fields (string/number/bool/date/object/array) vs generator-only | Typed + generator — enables validation later |

Prefs must also move off `localStorage` (M0), since Rust needs to read them at startup.

---

## Milestones

Priorities: **P0** = MVP, **P1** = parity with mockapi.io, **P2** = differentiators.

### M0 · Foundations — P0

Make the Rust side real.

- Add `axum` + `tokio` to `src-tauri/Cargo.toml` (currently only `tauri`, `serde`, `serde_json`).
- `#[tauri::command]` handlers: `server_start`, `server_stop`, `server_status`; register via
  `.invoke_handler(...)` and hold per-project handles in managed state.
- Move prefs to an app-data-dir JSON store owned by Rust; keep `serverPrefs.ts` as the typed
  client for it. Update `src-tauri/capabilities/default.json` for any new plugin.
- `GET /__foxman/health` and a graceful "port already in use" error surfaced as a toast.
- UI: a run/stop control plus a status dot in the header.

**Done when:** you can start/stop the server from the app and `curl` the health route.

**Shipped:** axum + tokio, per-project `server_start` / `server_stop` / `server_status`, bind-host prefs, health route, port-in-use toast, independent start/stop, header status when any mock is running.

### M1 · Projects, resources, and CRUD — P0

- Data model: `Project { id, name, slug }`, `Resource { id, projectId, name, path, fields[], parentId }`,
  `Field { name, type, generator }`.
- Auto-generated routes per resource: list, get-by-id, create, update (PUT + PATCH), delete.
- In-memory store with a JSON snapshot per project, debounced to disk.
- First real UI surface: sidebar (projects → resources), resource editor (schema rows), empty states.
  `App.tsx` stops being a hero placeholder.

**Done when:** define `tasks` in the UI, then run the full CRUD cycle with `curl`.

**Shipped:** mock project list, per-project port and env, folder tree, schema editor, CRUD routes on `/{resource}`, JSON store `mock-store.json`.

### M2 · Query semantics — P0

Exact parity with the documented parameters, aliases included.

- Pagination `page`/`p`, `limit`/`l`; sorting `sortBy`/`sortby`/`orderBy`/`orderby` + `order`;
  filtering `search`/`filter` and `field_name=value`.
- `X-Total-Count` header, correct 404 body, `content-type: application/json` enforcement.

**Done when:** a mockapi.io URL works against Foxman by swapping only the host.

**Shipped:** pagination, sort, search/filter, field filters, `X-Total-Count`, JSON content-type, 404 body. Each mock project is its own origin (`http://host:port/{resource}`).

### M3 · Data generation & the data browser — P0

- Generator catalog keyed by mockapi/Faker.js names (`name.fullName`, `date.recent`, …) with
  a searchable picker on each schema row.
- "Generate N records", regenerate, and reset per resource.
- Data table: sort, inline edit, add/delete row, JSON import/export.

**Done when:** a resource goes from empty to 50 realistic rows in one click.

**Shipped:** JS generator catalog (Faker-style names, not the full Faker.js set), generate N, data table edit/add/delete, JSON import/export.

### M4 · Relations & nested endpoints — P1

- Parent/child links, auto foreign-key field, cascade delete.
- Nested routes (`/users/:userId/tasks`) alongside the flat ones.
- Resource-tree view mirroring mockapi's, with the generated endpoint list rendered per resource.

**Shipped:** parent/child links, auto foreign-key field, cascade delete, nested routes, endpoint list on the resource.

### M5 · Response control — P1

- Per-endpoint response template: `$mockData`, `$count`, static JSON, inline `$faker.*` tokens.
- Per-endpoint status code, delay, and an enable/disable switch.
- Global latency and error-rate injection; configurable CORS.

**Shipped:** per-endpoint enable, status, delay, and `$mockData` / `$count` templates. Deferred: inline `$faker.*` tokens, global latency/error rate, CORS settings UI (responses already send permissive CORS).

### M6 · Inspector & developer experience — P2

- Live request log streamed to the UI via Tauri events: method, path, status, duration, payload.
- Copy as `curl`, replay a request, filter the log.
- Import OpenAPI 3 / request collections; export the project.
- Per-endpoint code snippets (fetch / axios / curl).

**Shipped:** live request log via `foxman-mock-log`. Deferred: copy as curl, replay, log filters, OpenAPI import, snippets.

### M7 · Publish & share — P2

This is the second half of the tagline and currently has no design at all.

- Bind host defaults to `0.0.0.0` so other devices can connect. Show the reachable IP and a QR code for devices.
- Optional tunnel (cloudflared / ngrok) for a public URL.
- Portable `*.foxman.json` project file: export, import, commit.
- Decide whether "publish" ever means hosted — that implies accounts and a backend.

### M8 · Beyond parity — P2

- Concurrent mock projects already start independently (each with its own port). Remaining: proxy, scenarios, GraphQL/sockets.
- Proxy passthrough to a real API with record & replay.
- Stateful scenarios (sequenced responses, auth simulation, rate-limit simulation).
- Only after the REST story is solid: GraphQL, WebSocket, gRPC.

---

## Parity matrix

| mockapi.io | Foxman milestone | Priority |
|---|---|---|
| Projects with a base URL | M1 | P0 |
| Resources + schema | M1 | P0 |
| Auto CRUD endpoints | M1 | P0 |
| Pagination / sorting / filtering | M2 | P0 |
| Faker data generation | M3 | P0 |
| Data browser & manual edits | M3 | P0 |
| Relations → nested endpoints | M4 | P1 |
| Custom responses (`$mockData`, `$count`) | M5 | P1 |
| Custom status codes & delay | M5 | P1 |
| Custom endpoints ("coming soon" upstream) | M5 | P1 |
| Webhooks ("coming soon" upstream) | M8 | P2 |
| Collaboration (paid) | out of scope | — |
| Accounts, quotas, billing | out of scope | — |

---

## Out of scope

Accounts, billing, quotas, cloud hosting, and real-time collaboration. Foxman is local-first;
sharing happens through the project file and LAN/tunnel exposure, not a server we operate.

---

## First slice

Smallest path to something that actually mocks an API — roughly three PRs:

1. **M0** — axum + tokio, start/stop commands, Rust-owned prefs, health route, header status dot. **Shipped.**
2. **M1** — project/resource model, JSON persistence, generated CRUD routes, sidebar + schema editor. **Shipped.**
3. **M2 + M3** — query parameters and the generator catalog, so the data is worth querying. **Shipped.**
