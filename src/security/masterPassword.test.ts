import { beforeEach, describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  changeMasterPassword,
  clearMasterPasswordRecord,
  disableMasterPassword,
  enableMasterPassword,
  hasMasterPassword,
  loadMasterPasswordRecord,
  MASTER_PASSWORD_MIN_LENGTH,
  validateMasterPasswordInput,
  verifyMasterPassword,
} from "./masterPassword";

describe("masterPassword", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("round-trips base64 bytes", () => {
    const bytes = new Uint8Array([0, 1, 255, 128]);
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(
      Array.from(bytes),
    );
  });

  it("rejects short passwords", () => {
    expect(validateMasterPasswordInput("1234567")).toBe(
      `Use at least ${MASTER_PASSWORD_MIN_LENGTH} characters.`,
    );
    expect(validateMasterPasswordInput("12345678")).toBeNull();
  });

  it("enables and verifies a password", async () => {
    const enabled = await enableMasterPassword("super-secret");
    expect(enabled.ok).toBe(true);
    expect(hasMasterPassword()).toBe(true);

    const wrong = await verifyMasterPassword("nope");
    expect(wrong).toEqual({ ok: false, error: "Incorrect master password." });

    const ok = await verifyMasterPassword("super-secret");
    expect(ok).toEqual({ ok: true });
  });

  it("rejects enabling when a password is already set", async () => {
    await enableMasterPassword("super-secret");
    const again = await enableMasterPassword("another-secret");
    expect(again).toEqual({
      ok: false,
      error: "A master password is already set.",
    });
  });

  it("changes and disables with the current password", async () => {
    await enableMasterPassword("super-secret");
    const changed = await changeMasterPassword("super-secret", "next-secret");
    expect(changed.ok).toBe(true);
    expect((await verifyMasterPassword("next-secret")).ok).toBe(true);

    const disabled = await disableMasterPassword("next-secret");
    expect(disabled.ok).toBe(true);
    expect(hasMasterPassword()).toBe(false);
  });

  it("returns an error when verifying with no password set", async () => {
    expect(await verifyMasterPassword("anything")).toEqual({
      ok: false,
      error: "No master password is set.",
    });
  });

  it("ignores corrupt stored records", () => {
    localStorage.setItem("foxman-master-password", "{bad");
    expect(loadMasterPasswordRecord()).toBeNull();
    localStorage.setItem(
      "foxman-master-password",
      JSON.stringify({ version: 1, salt: "abc" }),
    );
    expect(loadMasterPasswordRecord()).toBeNull();
    clearMasterPasswordRecord();
  });
});
