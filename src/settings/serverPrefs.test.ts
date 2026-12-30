import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SERVER_PREFS,
  displayBindHost,
  isValidBindHost,
  isValidPort,
  loadServerPrefs,
  saveServerPrefs,
  serverBaseUrl,
} from "./serverPrefs";

describe("serverPrefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("accepts ports in range", () => {
    expect(isValidPort(4545)).toBe(true);
    expect(isValidPort(1024)).toBe(true);
    expect(isValidPort(80)).toBe(false);
    expect(isValidPort(4545.5)).toBe(false);
  });

  it("accepts bind hosts and maps all-interfaces to localhost for display", () => {
    expect(isValidBindHost("0.0.0.0")).toBe(true);
    expect(isValidBindHost("127.0.0.1")).toBe(true);
    expect(isValidBindHost("http://0.0.0.0")).toBe(true);
    expect(isValidBindHost("")).toBe(false);
    expect(displayBindHost("0.0.0.0")).toBe("localhost");
    expect(serverBaseUrl("0.0.0.0", 4545)).toBe("http://localhost:4545");
  });

  it("migrates old port-only storage to the default bind host", () => {
    localStorage.setItem("foxman-server-prefs", JSON.stringify({ port: 4545 }));
    expect(loadServerPrefs()).toEqual(DEFAULT_SERVER_PREFS);
    saveServerPrefs({ host: "127.0.0.1" });
    expect(loadServerPrefs().host).toBe("127.0.0.1");
  });

  it("returns the default host when storage is empty", () => {
    expect(loadServerPrefs()).toEqual(DEFAULT_SERVER_PREFS);
  });
});
