import { beforeEach, describe, expect, it } from "vitest";
import {
  AUTO_LOCK_MINUTE_OPTIONS,
  DEFAULT_SECURITY_PREFS,
  loadSecurityPrefs,
  saveSecurityPrefs,
  type SecurityPrefs,
} from "./prefs";

describe("security prefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns default prefs when storage is empty", () => {
    expect(loadSecurityPrefs()).toEqual(DEFAULT_SECURITY_PREFS);
  });

  it("saves and loads valid security preferences", () => {
    const customPrefs: SecurityPrefs = {
      autoLockEnabled: true,
      autoLockMinutes: 30,
      lockOnBlurEnabled: true,
    };
    saveSecurityPrefs(customPrefs);
    expect(loadSecurityPrefs()).toEqual(customPrefs);
  });

  it("falls back to default autoLockMinutes if an invalid duration is in storage", () => {
    localStorage.setItem(
      "foxman-security-prefs",
      JSON.stringify({
        autoLockEnabled: true,
        autoLockMinutes: 999,
        lockOnBlurEnabled: false,
      }),
    );

    const loaded = loadSecurityPrefs();
    expect(loaded.autoLockMinutes).toBe(DEFAULT_SECURITY_PREFS.autoLockMinutes);
    expect(loaded.autoLockEnabled).toBe(true);
  });

  it("falls back to defaults when storage JSON is corrupt", () => {
    localStorage.setItem("foxman-security-prefs", "{not-json");
    expect(loadSecurityPrefs()).toEqual(DEFAULT_SECURITY_PREFS);
  });

  it("exports valid minute options", () => {
    expect(AUTO_LOCK_MINUTE_OPTIONS).toContain(15);
    expect(AUTO_LOCK_MINUTE_OPTIONS).toContain(1);
    expect(AUTO_LOCK_MINUTE_OPTIONS).toContain(60);
  });
});
