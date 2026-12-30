import { describe, expect, it } from "vitest";
import { isApplePlatform } from "./shortcuts";

describe("isApplePlatform", () => {
  it("returns a boolean for the current navigator", () => {
    expect(typeof isApplePlatform()).toBe("boolean");
  });
});
