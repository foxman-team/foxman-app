import { describe, expect, it } from "vitest";
import {
  collectDraftUnresolved,
  createEnvVar,
  enabledEnvMap,
  interpolateVars,
  unresolvedVarError,
} from "./vars";

describe("request vars", () => {
  it("interpolates {{variables}} and ignores disabled rows", () => {
    const vars = [
      createEnvVar({ id: "1", key: "baseUrl", value: "https://api.example.com" }),
      createEnvVar({
        id: "2",
        key: "token",
        value: "secret",
        enabled: false,
      }),
    ];

    expect(interpolateVars("{{baseUrl}}/invoices", vars)).toEqual({
      text: "https://api.example.com/invoices",
      unresolved: [],
    });
    expect(interpolateVars("Bearer {{token}}", vars).unresolved).toEqual([
      "token",
    ]);
    expect(enabledEnvMap(vars).has("token")).toBe(false);
  });

  it("leaves unknown tokens visible and reports them", () => {
    const result = interpolateVars("{{baseUrl}}/{{missing}}", [
      createEnvVar({ key: "baseUrl", value: "https://api.example.com" }),
    ]);
    expect(result.text).toBe("https://api.example.com/{{missing}}");
    expect(result.unresolved).toEqual(["missing"]);
    expect(unresolvedVarError(result.unresolved)).toBe(
      "Unresolved variable {{missing}}.",
    );
    expect(unresolvedVarError(["a", "b"])).toBe(
      "Unresolved variables: {{a}}, {{b}}.",
    );
  });

  it("trims names and keeps the first enabled duplicate", () => {
    const vars = [
      createEnvVar({ key: " host ", value: "one" }),
      createEnvVar({ key: "host", value: "two" }),
    ];
    expect(interpolateVars("{{ host }}", vars).text).toBe("one");
    expect(collectDraftUnresolved(["{{host}}", "{{missing}}"], vars)).toEqual([
      "missing",
    ]);
  });
});
