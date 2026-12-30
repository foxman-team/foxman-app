import { beforeEach, describe, expect, it } from "vitest";
import { clearHttpHistory, loadHttpHistory, pushHttpHistory, restoreHttpDraft } from "./history";
import { DEFAULT_HTTP_DRAFT } from "./store";

describe("http history", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stores, restores, and clears local history", () => {
    const items = pushHttpHistory({
      method: "GET",
      url: "https://example.com",
      status: 200,
      durationMs: 12,
      error: "",
      draft: { ...DEFAULT_HTTP_DRAFT, url: "https://example.com" },
    });
    expect(items).toHaveLength(1);
    expect(loadHttpHistory()[0]?.url).toBe("https://example.com");
    expect(restoreHttpDraft(items[0]!).url).toBe("https://example.com");
    clearHttpHistory();
    expect(loadHttpHistory()).toHaveLength(0);
  });
});
