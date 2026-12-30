import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { sendHttpRequest } from "./http";
import { DEFAULT_HTTP_DRAFT } from "./store";

describe("sendHttpRequest", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(invoke).mockReset();
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
  });

  it("uses fetch outside Tauri", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 200,
        statusText: "OK",
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => '{"ok":true}',
      }),
    );

    const result = await sendHttpRequest({
      ...DEFAULT_HTTP_DRAFT,
      url: "https://example.com/health",
    });

    expect(result.status).toBe(200);
    expect(result.body).toContain("ok");
  });

  it("sends JSON through Tauri when the runtime is present", async () => {
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      value: {},
      configurable: true,
    });
    vi.mocked(invoke).mockResolvedValue({
      status: 201,
      statusText: "Created",
      headers: [],
      body: "{}",
      durationMs: 4,
      sizeBytes: 2,
      truncated: false,
    });

    const result = await sendHttpRequest({
      ...DEFAULT_HTTP_DRAFT,
      method: "POST",
      url: "http://localhost:4545/tasks",
      bodyMode: "json",
      body: '{"name":"Ada"}',
    });

    expect(invoke).toHaveBeenCalledWith(
      "http_request",
      expect.objectContaining({
        payload: expect.objectContaining({
          method: "POST",
          body: '{"name":"Ada"}',
          bodyMode: "json",
        }),
      }),
    );
    expect(result.status).toBe(201);
  });

  it("rejects an invalid draft before sending", async () => {
    await expect(
      sendHttpRequest({ ...DEFAULT_HTTP_DRAFT, url: "" }),
    ).rejects.toThrow("Enter a request URL.");
  });
});
