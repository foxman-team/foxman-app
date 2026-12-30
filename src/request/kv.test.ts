import { describe, expect, it } from "vitest";
import { createKvRow, enabledPairs, ensureTrailingKvRow, filledKvCount } from "./kv";

describe("kv helpers", () => {
  it("keeps a trailing empty row and skips disabled keys", () => {
    const rows = ensureTrailingKvRow([
      createKvRow({ key: "Accept", value: "application/json" }),
    ]);
    expect(rows).toHaveLength(2);
    expect(enabledPairs(rows)).toEqual([
      { name: "Accept", value: "application/json" },
    ]);
    expect(filledKvCount(rows)).toBe(1);
  });
});
