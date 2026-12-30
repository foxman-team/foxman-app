import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  applyTheme,
  nextTheme,
  readStoredTheme,
  themeLabel,
  useTheme,
} from "./useTheme";

describe("theme helpers", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
  });

  it("defaults to system when storage is empty", () => {
    expect(readStoredTheme()).toBe("system");
  });

  it("reads a stored theme", () => {
    localStorage.setItem("foxman-theme", "dark");
    expect(readStoredTheme()).toBe("dark");
  });

  it("cycles light → dark → system", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("system");
    expect(nextTheme("system")).toBe("light");
  });

  it("labels each theme", () => {
    expect(themeLabel("light")).toBe("Light");
    expect(themeLabel("dark")).toBe("Dark");
    expect(themeLabel("system")).toBe("System");
  });

  it("applies dark class when theme is dark", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

describe("useTheme", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persists the selected theme and cycles", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("system");

    act(() => {
      result.current.setTheme("light");
    });
    expect(result.current.theme).toBe("light");
    expect(localStorage.getItem("foxman-theme")).toBe("light");

    act(() => {
      result.current.cycleTheme();
    });
    expect(result.current.theme).toBe("dark");
  });
});
