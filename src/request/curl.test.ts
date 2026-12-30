import { describe, expect, it } from "vitest";
import { draftToCurl, parseCurl } from "./curl";
import { DEFAULT_HTTP_DRAFT } from "./store";

describe("curl helpers", () => {
  it("exports a GET request as curl", () => {
    const curl = draftToCurl({
      ...DEFAULT_HTTP_DRAFT,
      url: "https://example.com/tasks",
    });
    expect(curl).toContain("curl");
    expect(curl).toContain("https://example.com/tasks");
    expect(curl).toContain("Accept: application/json");
  });

  it("imports method, headers, and a JSON body", () => {
    const draft = parseCurl(
      `curl -X POST 'https://example.com/tasks' -H 'Content-Type: application/json' --data-raw '{"name":"Ada"}'`,
    );
    expect(draft.method).toBe("POST");
    expect(draft.url).toBe("https://example.com/tasks");
    expect(draft.bodyMode).toBe("json");
    expect(draft.body).toContain("Ada");
  });
});
