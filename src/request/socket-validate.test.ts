import { describe, expect, it } from "vitest";
import { validateSocketDraft, validateSocketMessage } from "./socket";

describe("validateSocketDraft", () => {
  it("requires a ws URL", () => {
    expect(validateSocketDraft({ url: "" })).toBe("Enter a WebSocket URL.");
    expect(validateSocketDraft({ url: "https://example.com" })).toBe(
      "URL must start with ws:// or wss://.",
    );
    expect(validateSocketDraft({ url: "ws://localhost:4545" })).toBeNull();
  });

  it("requires valid JSON in JSON mode", () => {
    expect(validateSocketMessage("{", "json")).toBe("Enter valid JSON.");
    expect(validateSocketMessage('{"ok":true}', "json")).toBeNull();
    expect(validateSocketMessage("ping", "text")).toBeNull();
  });
});
