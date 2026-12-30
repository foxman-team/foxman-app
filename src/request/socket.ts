import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime } from "@/lib/utils";
import { enabledPairs } from "./kv";
import { parseSubprotocols } from "./store";
import type { SocketDraft } from "./types";
import { applyQueryParams, isSocketUrl } from "./url";

export type SocketEvent = {
  id: string;
  kind: "open" | "message" | "close" | "error" | "ping" | "pong";
  data: string;
};

export function composeSocketUrl(draft: Pick<SocketDraft, "url" | "params">): string | null {
  try {
    return applyQueryParams(draft.url, draft.params ?? []);
  } catch {
    return null;
  }
}

export function validateSocketDraft(
  draft: Pick<SocketDraft, "url"> & Partial<Pick<SocketDraft, "params" | "message" | "messageMode">>,
): string | null {
  if (!draft.url.trim()) return "Enter a WebSocket URL.";
  const composed = composeSocketUrl({
    url: draft.url,
    params: draft.params ?? [],
  });
  if (!composed || !isSocketUrl(composed)) {
    return "URL must start with ws:// or wss://.";
  }
  return null;
}

export function validateSocketMessage(
  message: string,
  mode: SocketDraft["messageMode"],
): string | null {
  if (!message.trim()) return "Enter a message.";
  if (mode === "json") {
    try {
      JSON.parse(message);
    } catch {
      return "Enter valid JSON.";
    }
  }
  return null;
}

type BrowserSession = {
  socket: WebSocket;
};

const browserSessions = new Map<string, BrowserSession>();

export async function connectSocket(
  id: string,
  draft: SocketDraft,
  onEvent: (event: SocketEvent) => void,
): Promise<UnlistenFn> {
  const error = validateSocketDraft(draft);
  if (error) throw new Error(error);
  const url = composeSocketUrl(draft);
  if (!url) throw new Error("URL must start with ws:// or wss://.");
  const protocols = parseSubprotocols(draft.subprotocols);

  if (isTauriRuntime()) {
    const unlisten = await listen<SocketEvent>("foxman-ws", (event) => {
      if (event.payload.id === id) onEvent(event.payload);
    });
    try {
      await invoke("ws_connect", {
        payload: {
          id,
          url,
          headers: enabledPairs(draft.headers),
          subprotocols: protocols,
        },
      });
    } catch (err) {
      unlisten();
      throw err;
    }
    return unlisten;
  }

  const socket = protocols.length
    ? new WebSocket(url, protocols)
    : new WebSocket(url);
  browserSessions.set(id, { socket });
  socket.addEventListener("open", () =>
    onEvent({ id, kind: "open", data: socket.protocol || "" }),
  );
  socket.addEventListener("message", (event) =>
    onEvent({
      id,
      kind: "message",
      data: typeof event.data === "string" ? event.data : "[binary message]",
    }),
  );
  socket.addEventListener("error", () =>
    onEvent({ id, kind: "error", data: "WebSocket error." }),
  );
  socket.addEventListener("close", (event) => {
    browserSessions.delete(id);
    onEvent({ id, kind: "close", data: event.reason });
  });

  return () => {
    socket.close();
    browserSessions.delete(id);
  };
}

export async function sendSocketMessage(id: string, message: string) {
  if (isTauriRuntime()) {
    await invoke("ws_send", { payload: { id, message } });
    return;
  }
  const session = browserSessions.get(id);
  if (!session || session.socket.readyState !== WebSocket.OPEN) {
    throw new Error("Not connected.");
  }
  session.socket.send(message);
}

export async function pingSocket(id: string) {
  if (isTauriRuntime()) {
    await invoke("ws_ping", { id });
    return;
  }
  throw new Error("Ping is available in the desktop app.");
}

export async function disconnectSocket(id: string) {
  if (isTauriRuntime()) {
    await invoke("ws_disconnect", { id });
    return;
  }
  browserSessions.get(id)?.socket.close();
  browserSessions.delete(id);
}
