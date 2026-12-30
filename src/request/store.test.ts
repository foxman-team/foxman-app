import { beforeEach, describe, expect, it } from "vitest";
import {
  loadAppView,
  loadHttpDraft,
  loadScratchEnvProjectId,
  loadSocketDraft,
  saveAppView,
  saveHttpDraft,
  saveScratchEnvProjectId,
  saveSocketDraft,
  DEFAULT_HTTP_DRAFT,
  DEFAULT_SOCKET_DRAFT,
} from "./store";

describe("request store", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("round-trips the HTTP draft and view", () => {
    saveHttpDraft({ ...DEFAULT_HTTP_DRAFT, url: "https://example.com" });
    expect(loadHttpDraft().url).toBe("https://example.com");
    expect(loadHttpDraft().settings.timeoutMs).toBe(30_000);
    saveAppView("socket");
    expect(loadAppView()).toBe("socket");
    saveAppView("mock");
    expect(loadAppView()).toBe("mock");
  });

  it("round-trips the socket draft and falls back on bad storage", () => {
    saveSocketDraft({ ...DEFAULT_SOCKET_DRAFT, url: "wss://echo.example" });
    expect(loadSocketDraft().url).toBe("wss://echo.example");

    localStorage.setItem("foxman-http-draft", "{");
    expect(loadHttpDraft().url).toBe(DEFAULT_HTTP_DRAFT.url);
    localStorage.setItem("foxman-app-view", "unknown");
    expect(loadAppView()).toBe("projects");
    saveScratchEnvProjectId("p1");
    expect(loadScratchEnvProjectId()).toBe("p1");
    saveScratchEnvProjectId(null);
    expect(loadScratchEnvProjectId()).toBeNull();
  });
});
