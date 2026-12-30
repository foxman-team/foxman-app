import { describe, expect, it } from "vitest";
import { DEFAULT_HTTP_DRAFT, DEFAULT_SOCKET_DRAFT } from "./store";
import { resolveHttpDraft, resolveSocketDraft } from "./resolveDraft";
import { createEnvVar } from "./vars";

const env = [
  createEnvVar({ key: "baseUrl", value: "https://api.example.com" }),
  createEnvVar({ key: "wsUrl", value: "wss://echo.example" }),
  createEnvVar({ key: "token", value: "abc" }),
  createEnvVar({ key: "off", value: "nope", enabled: false }),
];

describe("resolve drafts", () => {
  it("substitutes env vars in an HTTP draft", () => {
    const result = resolveHttpDraft(
      {
        ...DEFAULT_HTTP_DRAFT,
        url: "{{baseUrl}}/invoices",
        headers: [
          {
            id: "h1",
            enabled: true,
            key: "Authorization",
            value: "Bearer {{token}}",
          },
        ],
        auth: { ...DEFAULT_HTTP_DRAFT.auth, type: "bearer", token: "{{token}}" },
      },
      env,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.url).toBe("https://api.example.com/invoices");
    expect(result.draft.headers[0]?.value).toBe("Bearer abc");
    expect(result.draft.auth.token).toBe("abc");
  });

  it("rejects unresolved or disabled HTTP variables", () => {
    expect(
      resolveHttpDraft({ ...DEFAULT_HTTP_DRAFT, url: "{{off}}/x" }, env),
    ).toEqual({ ok: false, error: "Unresolved variable {{off}}." });
  });

  it("substitutes socket URL vars", () => {
    const result = resolveSocketDraft(
      { ...DEFAULT_SOCKET_DRAFT, url: "{{wsUrl}}/socket" },
      env,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.url).toBe("wss://echo.example/socket");
  });
});
