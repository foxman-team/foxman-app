import { describe, expect, it } from "vitest";
import { applyHttpAuth, authIsConfigured, encodeBasicAuth, normalizeHttpAuth } from "./auth";
import { DEFAULT_HTTP_DRAFT } from "./store";
import { createKvRow } from "./kv";

describe("http auth", () => {
  it("normalizes missing auth to none", () => {
    expect(normalizeHttpAuth(undefined).type).toBe("none");
    expect(authIsConfigured(DEFAULT_HTTP_DRAFT.auth)).toBe(false);
  });

  it("adds a bearer header unless Authorization is already set", () => {
    const applied = applyHttpAuth({
      ...DEFAULT_HTTP_DRAFT,
      auth: { ...DEFAULT_HTTP_DRAFT.auth, type: "bearer", token: "abc" },
    });
    expect(applied.headers.some((row) => row.key === "Authorization" && row.value === "Bearer abc")).toBe(true);

    const kept = applyHttpAuth({
      ...DEFAULT_HTTP_DRAFT,
      headers: [createKvRow({ key: "Authorization", value: "Bearer keep" })],
      auth: { ...DEFAULT_HTTP_DRAFT.auth, type: "bearer", token: "abc" },
    });
    expect(kept.headers.filter((row) => row.key === "Authorization")).toHaveLength(1);
    expect(kept.headers[0]?.value).toBe("Bearer keep");
  });

  it("encodes basic auth and can place an API key on the query", () => {
    expect(encodeBasicAuth("ada", "secret")).toBe(btoa("ada:secret"));
    const applied = applyHttpAuth({
      ...DEFAULT_HTTP_DRAFT,
      auth: {
        ...DEFAULT_HTTP_DRAFT.auth,
        type: "apikey",
        apiKeyName: "api_key",
        apiKeyValue: "k",
        apiKeyIn: "query",
      },
    });
    expect(applied.params.some((row) => row.key === "api_key" && row.value === "k")).toBe(true);
  });
});
