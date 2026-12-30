# Request client

Foxman includes a local request client for calling APIs. It is separate from the mock HTTP server in [`ROADMAP.md`](../ROADMAP.md). History, drafts, cookies, and saved project requests stay on device. Outbound traffic is only the HTTP or WebSocket calls the user starts.

## Views

Header nav switches **Projects**, **Mock Server**, **HTTP**, and **Socket**. The last view is stored in `foxman-app-view`.

The **HTTP** and **Socket** tabs are scratch clients for one-off calls. **Save to project** copies the current draft into a project collection (choose project, optional folder, and name). Opening a saved request from a project loads that draft into the same editors.

Project requests keep `{{variable}}` tokens in the editor. At send or connect time Foxman substitutes enabled project env rows (`src/request/vars.ts`). Unresolved names stay visible in the field and show an error under the URL, for example `Unresolved variable {{baseUrl}}.`. Disabled env rows are ignored. Scratch HTTP and Socket tabs can pick a project environment; with **No environment**, `{{tokens}}` stay unresolved.

The **Mock Server** tab is a separate list of mock projects; see [`mock-server.md`](mock-server.md). Request-client env substitution, when present, lives on HTTP/Socket drafts and does not own mock-project env.

## HTTP

- Methods: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS
- URL, query params, headers, and body (`none` / `json` / `text` / `urlencoded` / `form`)
- `{{variable}}` substitution from the open project's env (or the scratch env picker) happens on URL, query, headers, body, and auth at send time
- Auth helpers: Bearer, Basic, and API key (header or query). A matching header or query row the user already set is kept
- Settings: timeout (1–300000 ms, default 30000), follow redirects, validate SSL certificates, send stored cookies
- **Import cURL** and **Copy cURL** sit next to the HTTP title
- Send with the button or ⌘/Ctrl+Enter; **Cancel** aborts an in-flight call
- The request editor sits on top and the response panel sits underneath, full width, on the scratch HTTP tab and when a saved HTTP request is opened from a project collection
- Response shows status, duration, size, Pretty/Raw body, search, copy, headers, and cookies
- Local history (`foxman-http-history`) can restore or replay a request
- Cookie jar (`foxman-http-cookies`) stores `Set-Cookie` values from desktop responses
- Scratch draft persists in `foxman-http-draft`
- Saved project requests store the same draft shape on the collection node

In the Tauri shell, `http_request` sends the call from Rust so CORS does not block it. `http_cancel` aborts that request by id. `pnpm dev` in a browser falls back to `fetch`. Browser preview cannot read `Set-Cookie`, skip TLS checks, or always observe redirect bodies when follow-redirects is off.

Only `http://` and `https://` URLs are allowed. Response bodies shown in the UI are capped at 2 MB. Invalid JSON bodies show an error under the Body field.

Form-data currently sends text parts. Binary file bodies and multipart file uploads are not in this client yet.

## WebSocket

- Connect / disconnect / reconnect to `ws://` or `wss://`
- URL, Details, and Connect sit on one row; params, handshake headers, and subprotocols stay collapsed until opened
- `{{variable}}` substitution uses the same project env as HTTP, including the scratch env picker
- Query rows are appended to the socket URL
- Send Text or JSON messages; invalid JSON shows an error under the message field
- Desktop runtime can send a ping (`ws_ping`) and reports ping/pong in the transcript
- Transcript: filter, kind filter, auto-scroll, copy message, timestamps, compact JSON, Clear, pinned composer
- Scratch draft persists in `foxman-socket-draft`
- Saved project requests store the same draft shape on the collection node

Tauri uses `ws_connect`, `ws_send`, `ws_ping`, `ws_disconnect`, and the `foxman-ws` event. Browser preview uses the native `WebSocket` API, can pass subprotocols, and cannot set custom handshake headers or send ping frames.

## Shortcuts

- `Cmd/Ctrl+K` — Command palette (includes HTTP, WebSocket, open project, and new request when a project is open)
- `Cmd/Ctrl+Enter` — Send HTTP request or WebSocket message
