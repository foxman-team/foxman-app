# Projects

Foxman projects are the home for saved API work. Each project holds a **request collection**: nested folders plus HTTP and WebSocket requests. Projects themselves stay a flat list — no project nesting. The collection tree supports drag-and-drop; the project list does not.

The **Mock Server** tab is separate from request collections and has its own folder/resource tree. See [`mock-server.md`](mock-server.md).

## Data

- `ProjectItem { id, name, description, createdAt, tree, env }`
- `env` is a list of `{ id, enabled, key, value }` project variables. Missing `env` on older records migrates to `[]`
- `tree` is a list of collection nodes:
  - `{ id, kind: "folder", name, children }`
  - `{ id, kind: "http", name, draft }` — full HTTP editor draft
  - `{ id, kind: "socket", name, draft }` — full WebSocket editor draft
- Storage: `localStorage` key `foxman-projects`
- Missing `tree` on older records migrates to `[]`
- Project names unique case-insensitively, app-wide
- Folder and request names unique among siblings, case-insensitively
- Duplicate names become `"X copy"`, `"X copy 2"`, …
- Duplicate projects copy the collection tree and the environment
- Last open project: `foxman-open-project`
- Per-project tree UI (expanded folders, selected request): `foxman-collection-ui`

Scratch HTTP / Socket drafts (`foxman-http-draft`, `foxman-socket-draft`) stay separate. Saving a scratch request into a project copies the current editor draft; it does not delete the scratch draft.

## UI

- `ProjectsPage` — search (⌘F, Escape clears), list/grid, A–Z / Z–A
- Open a project card to enter the collection workspace (still under the Projects nav)
- **Projects** in the workspace header returns to the list
- Collection breadcrumbs sit under the project title as a compact bordered ribbon: **Projects / project / ancestor folders / selected folder or request**. Ancestors are muted; the current crumb uses the blue `--fox` color. Click **Projects** to return to the list, the project name to clear the selection (project root), a folder to select that folder, or the request crumb to keep that request selected
- Workspace: left tree (folders + HTTP method chips + WebSocket rows), right the existing HTTP or Socket editor. The tree and editor sit side by side from the `md` breakpoint; on narrower widths they stack
- Empty project: invite to add a folder or request
- Tree actions: new folder, new HTTP request, new WebSocket request, rename, duplicate, move, delete
- Drag a folder or request onto a folder to nest it, onto the empty tree area or project crumb to move it to the project root, or onto a breadcrumb folder to nest it there. Drop on the top or bottom of a row to reorder among siblings. Invalid drops are rejected: a folder cannot move into itself or a descendant, and sibling names stay unique. Drop targets highlight with `--fox`. The Move dialog remains available. Drag-and-drop is off while collection search is active
- Search in a project matches folder/request name, HTTP method, and URL
- `ProjectDialog` modes: `create` | `edit` | `duplicate` (duplicate copies the collection tree and env)
- **Import Postman** on the project list accepts Collection Format v2.1 JSON (`info.schema` containing `v2.1.0` or the official v2.1 schema URL) or a current Postman environment export (`values[]` with key/value/enabled). Import creates a new project from a collection (name, description, folders, requests, and collection `variable` rows). An environment export creates a project named after the environment with those variables and an empty collection. Collection v1 and v2.0 are rejected with an under-field error. Files stay on this device; there is no Postman login or cloud API
- Inside an open project, **Import Postman** appends a v2.1 collection to the tree (sibling names stay unique) and merges collection variables into the project env. An environment export merges into that project's env
- **Environment** on an open project edits key / value / enabled rows. Disabled rows are ignored at send time. Duplicate keys are rejected under the field
- Collection import maps nested folders, HTTP method/URL/query/headers, body modes `raw` (JSON or text), `urlencoded`, and `formdata` text parts, plus bearer/basic/apikey auth. Collection and folder auth inherit when a request uses `inherit` or omits auth. `noauth` stays none. Unsupported body or auth still imports: leftover raw/graphql/file content is kept as text when possible. A request whose URL starts with `ws`/`wss`, or whose item type is websocket, becomes a socket request. Path tokens such as `:id` are filled from the request URL `variable` list when a value is present. `{{variable}}` tokens stay in the saved draft
- Layout prefs: `foxman-projects-layout` / `foxman-projects-sort`

## Mutations

`useProjects` returns `SaveResult` so dialogs can show inline field errors. `createProject` may also return the new `id`. `moveNode` accepts an optional destination index for sibling reorder. Editing a saved request autosaves the draft into that node. Parent re-renders must not wipe in-progress editor input.
