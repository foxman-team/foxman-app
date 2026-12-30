import { describe, expect, it } from "vitest";
import {
  cloneEnv,
  duplicateEnvKeys,
  envFromPairs,
  mergeEnv,
  normalizeEnv,
  persistableEnv,
} from "./env";

describe("project env", () => {
  it("normalizes rows and treats disabled or enabled false as off", () => {
    expect(normalizeEnv(null)).toEqual([]);
    const rows = normalizeEnv([
      { id: "a", key: "baseUrl", value: "https://api.example.com" },
      { key: "token", value: "x", disabled: true },
      { key: "skip", value: "y", enabled: false },
      { key: "", value: "" },
      "bad",
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[1]?.enabled).toBe(false);
    expect(rows[2]?.enabled).toBe(false);
  });

  it("merges by key and clones with new ids", () => {
    const existing = envFromPairs([{ key: "baseUrl", value: "old" }]);
    const incoming = envFromPairs([
      { key: "baseUrl", value: "new" },
      { key: "token", value: "abc", enabled: false },
    ]);
    const merged = mergeEnv(existing, incoming);
    expect(merged.find((row) => row.key === "baseUrl")?.value).toBe("new");
    expect(merged.find((row) => row.key === "token")?.enabled).toBe(false);
    const cloned = cloneEnv(merged);
    expect(cloned[0]?.id).not.toBe(merged[0]?.id);
    expect(cloned[0]?.value).toBe(merged[0]?.value);
  });

  it("strips blank rows and finds duplicate keys", () => {
    const rows = persistableEnv([
      { id: "1", enabled: true, key: "  a  ", value: "1" },
      { id: "2", enabled: true, key: "", value: "" },
    ]);
    expect(rows).toEqual([{ id: "1", enabled: true, key: "a", value: "1" }]);
    expect(
      duplicateEnvKeys([
        { id: "1", enabled: true, key: "a", value: "1" },
        { id: "2", enabled: true, key: "a", value: "2" },
      ]),
    ).toEqual(["a"]);
  });
});
