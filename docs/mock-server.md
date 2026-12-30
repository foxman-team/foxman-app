# Mock Server

Foxman serves local REST mocks from the **Mock Server** view. The HTTP process lives in Rust (`src-tauri/src/mock/`) so routes keep answering even when the UI is idle. The browser preview (`pnpm dev`) can edit projects, but start/stop needs the desktop app.

The Mock Server tab is a list of mock projects, like the Projects tab. Each mock project has its own config, folder/resource tree, data, env, listen port, and run state. Projects start and stop independently.

## Start and stop

1. Open **Mock Server** (header order: Projects, Mock Server, HTTP, Socket).
2. Create a mock project and set its **port** (default **4545**, then the next free port).
3. Optionally set **Settings → Server** bind host (default **0.0.0.0**) so other devices can connect.
4. Click **Start** on that project. Other mock projects can stay stopped.
5. Health check: `GET http://localhost:{port}/__foxman/health`.

If the port is already used by another running Foxman mock, start fails with that project’s name. If the OS already has a listener on the port, start fails with a port-in-use error.

## URLs

Each running mock project is its own origin:

```
http://localhost:{port}/{resource}
http://localhost:{port}/{resource}/{id}
```

Child resources also answer nested routes:

```
GET /{parent}/{parentId}/{child}
GET /{parent}/{parentId}/{child}/{childId}
```

Flat child routes stay available. Displayed URLs substitute `{{variable}}` from that mock project’s env (`src/request/vars.ts`). Unknown names stay unchanged.

## Environment

Each mock project has a key/value env, independent of request-collection projects. Enabled rows resolve `{{name}}` in resource paths and endpoint templates at request time, and in the workspace URL labels.

## Resources

Each mock project has its own folder tree, separate from request collections. A resource has a path, typed fields (`string`, `number`, `boolean`, `date`, `object`, `array`), and a generator name per field.

Auto CRUD:

- `GET` list, `GET` by id
- `POST`, `PUT`, `PATCH`, `DELETE`

Record ids are incrementing strings (`"1"`, `"2"`, …).

List queries:

- pagination `page`/`p`, `limit`/`l`
- sort `sortBy`/`sortby`/`orderBy`/`orderby` and `order=asc|desc`
- `search`/`filter` across fields
- `field_name=value`
- `X-Total-Count` on list responses
- JSON `Content-Type` required on write methods
- missing records return `404` with `{ "error": "Not found" }`

## Data

Generate N rows from the field generators, edit the table, import or export JSON.

## Persistence

Rust owns the serving copy.

| File | Location |
| --- | --- |
| Store | app data dir `mock-store.json` (projects include `port` and `env`) |
| Bind host | app data dir `server-prefs.json` (`{ "host": "0.0.0.0" }`) |

On macOS the app data dir is `~/Library/Application Support/com.foxman/`. The UI also keeps `foxman-server-prefs` in `localStorage` and, in the browser preview, `foxman-mock-store`. Old prefs that only stored a global `port` migrate to the default bind host.

Tauri commands: `server_start` / `server_stop` (by `projectId`), `server_status`, `server_prefs_load`, `server_prefs_save`, `mock_get_store`, `mock_replace_store`, `mock_logs`, `mock_clear_logs`. Events: `foxman-mock-log` (includes `projectId`).

Rust binds `host:projectPort` from the saved bind host and that project’s port.

## Out of scope here

Accounts, cloud sync, tunnels, GraphQL, and mock WebSocket/gRPC.
