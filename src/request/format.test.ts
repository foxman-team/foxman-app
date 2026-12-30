import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, prettyBody, statusTone } from "./format";

describe("request format", () => {
  it("formats size, duration, json, and status tone", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatDuration(42)).toBe("42 ms");
    expect(prettyBody('{"ok":true}')).toContain('"ok": true');
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.0 MB");
    expect(formatDuration(1500)).toBe("1.50 s");
    expect(prettyBody("   ")).toBe("   ");
    expect(prettyBody("not json")).toBe("not json");
    expect(statusTone(201)).toBe("success");
    expect(statusTone(301)).toBe("redirect");
    expect(statusTone(404)).toBe("error");
  });
});
