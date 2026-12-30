import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  connectSocket,
  disconnectSocket,
  sendSocketMessage,
} from "./socket";
import { DEFAULT_SOCKET_DRAFT } from "./store";

class MockWebSocket {
  static OPEN = 1;
  readyState = MockWebSocket.OPEN;
  listeners = new Map<string, Array<(event?: { data?: unknown; reason?: string }) => void>>();

  constructor(public url: string) {
    queueMicrotask(() => this.emit("open"));
  }

  addEventListener(
    type: string,
    listener: (event?: { data?: unknown; reason?: string }) => void,
  ) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  emit(type: string, event?: { data?: unknown; reason?: string }) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  send = vi.fn();
  close = vi.fn(() => this.emit("close", { reason: "" }));
}

describe("socket client", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    vi.mocked(listen).mockReset();
    vi.mocked(listen).mockResolvedValue(() => {});
    vi.stubGlobal("WebSocket", MockWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
  });

  it("connects, sends, and disconnects in the browser", async () => {
    const events: string[] = [];
    const unlisten = await connectSocket("s1", DEFAULT_SOCKET_DRAFT, (event) => {
      events.push(event.kind);
    });

    await vi.waitFor(() => {
      expect(events).toContain("open");
    });

    await sendSocketMessage("s1", "ping");
    await disconnectSocket("s1");
    unlisten();
    expect(events).toContain("open");
  });

  it("uses Tauri commands when the runtime is present", async () => {
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      value: {},
      configurable: true,
    });
    const unlisten = vi.fn();
    vi.mocked(listen).mockResolvedValue(unlisten);
    vi.mocked(invoke).mockResolvedValue(undefined);

    await connectSocket("s2", DEFAULT_SOCKET_DRAFT, () => {});
    await sendSocketMessage("s2", "ping");
    await disconnectSocket("s2");

    expect(invoke).toHaveBeenCalledWith(
      "ws_connect",
      expect.objectContaining({
        payload: expect.objectContaining({ id: "s2" }),
      }),
    );
    expect(invoke).toHaveBeenCalledWith("ws_send", {
      payload: { id: "s2", message: "ping" },
    });
    expect(invoke).toHaveBeenCalledWith("ws_disconnect", { id: "s2" });
  });

  it("sends ping through Tauri", async () => {
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      value: {},
      configurable: true,
    });
    vi.mocked(invoke).mockResolvedValue(undefined);
    const { pingSocket } = await import("./socket");
    await pingSocket("s3");
    expect(invoke).toHaveBeenCalledWith("ws_ping", { id: "s3" });
  });
});
