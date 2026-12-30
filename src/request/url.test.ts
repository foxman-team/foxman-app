import { describe, expect, it } from "vitest";
import { applyQueryParams, isHttpUrl, isSocketUrl } from "./url";
import { createKvRow } from "./kv";

describe("request urls", () => {
  it("accepts http and websocket schemes", () => {
    expect(isHttpUrl("https://example.com")).toBe(true);
    expect(isHttpUrl("ws://localhost")).toBe(false);
    expect(isSocketUrl("wss://example.com/socket")).toBe(true);
    expect(isSocketUrl("https://example.com")).toBe(false);
  });

  it("appends enabled query rows", () => {
    const url = applyQueryParams("http://localhost:4545/tasks", [
      createKvRow({ key: "page", value: "2" }),
      createKvRow({ enabled: false, key: "limit", value: "10" }),
      createKvRow({ key: "", value: "skip" }),
    ]);
    expect(url).toBe("http://localhost:4545/tasks?page=2");
  });

  it("splits query rows from a URL", async () => {
    const { splitUrlQuery } = await import("./url");
    const split = splitUrlQuery("https://example.com/tasks?page=2");
    expect(split.base).toBe("https://example.com/tasks");
    expect(split.params[0]?.key).toBe("page");
  });
});
