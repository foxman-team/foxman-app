import { describe, expect, it } from "vitest";
import { composeHttpUrl, validateHttpDraft } from "./http";
import { DEFAULT_HTTP_DRAFT } from "./store";

describe("http draft", () => {
  it("requires a valid http URL", () => {
    expect(validateHttpDraft({ ...DEFAULT_HTTP_DRAFT, url: "" })).toBe(
      "Enter a request URL.",
    );
    expect(
      validateHttpDraft({ ...DEFAULT_HTTP_DRAFT, url: "ws://localhost" }),
    ).toBe("URL must start with http:// or https://.");
  });

  it("composes query params onto the URL", () => {
    expect(
      composeHttpUrl({
        ...DEFAULT_HTTP_DRAFT,
        url: "http://localhost:4545/tasks",
        params: [
          {
            id: "1",
            enabled: true,
            key: "limit",
            value: "5",
          },
        ],
      }),
    ).toBe("http://localhost:4545/tasks?limit=5");
  });

  it("rejects invalid JSON bodies", () => {
    expect(
      validateHttpDraft({
        ...DEFAULT_HTTP_DRAFT,
        bodyMode: "json",
        body: "{",
      }),
    ).toBe("Enter valid JSON.");
  });
});
