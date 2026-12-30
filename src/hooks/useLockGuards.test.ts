import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useLockGuards } from "./useLockGuards";

const idlePrefs = {
  autoLockEnabled: true,
  autoLockMinutes: 1,
  lockOnBlurEnabled: false,
};

const hidePrefs = {
  autoLockEnabled: false,
  autoLockMinutes: 15,
  lockOnBlurEnabled: true,
};

describe("useLockGuards", () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
  });

  it("locks after idle when auto-lock is enabled", () => {
    vi.useFakeTimers();
    const onLock = vi.fn();
    renderHook(() =>
      useLockGuards({
        enabled: true,
        prefs: idlePrefs,
        onLock,
      }),
    );

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onLock).toHaveBeenCalledTimes(1);
  });

  it("does not lock when disabled or suspended", () => {
    vi.useFakeTimers();
    const onLock = vi.fn();
    renderHook(() =>
      useLockGuards({
        enabled: false,
        prefs: idlePrefs,
        onLock,
      }),
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onLock).not.toHaveBeenCalled();

    const { rerender } = renderHook(
      ({ suspended }) =>
        useLockGuards({
          enabled: true,
          suspended,
          prefs: idlePrefs,
          onLock,
        }),
      { initialProps: { suspended: true } },
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onLock).not.toHaveBeenCalled();
    rerender({ suspended: false });
  });

  it("locks when the document becomes hidden", () => {
    const onLock = vi.fn();
    renderHook(() =>
      useLockGuards({
        enabled: true,
        prefs: hidePrefs,
        onLock,
      }),
    );

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(onLock).toHaveBeenCalledTimes(1);
  });
});
