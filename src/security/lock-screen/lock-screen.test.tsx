import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/security/masterPassword", async () => {
  const actual = await vi.importActual<
    typeof import("@/security/masterPassword")
  >("@/security/masterPassword");
  return {
    ...actual,
    verifyMasterPassword: vi.fn(),
  };
});

import { verifyMasterPassword } from "@/security/masterPassword";
import { LockScreen } from "./index";

describe("LockScreen", () => {
  beforeEach(() => {
    vi.mocked(verifyMasterPassword).mockReset();
  });

  it("does not show an error while typing the first password character", async () => {
    const user = userEvent.setup();
    render(
      <LockScreen
        theme="light"
        themeLabel="Light"
        onSelectTheme={vi.fn()}
        onUnlock={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Master password"), "a");

    expect(screen.getByLabelText("Master password")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the empty password error under the field", async () => {
    const user = userEvent.setup();
    render(
      <LockScreen
        theme="light"
        themeLabel="Light"
        onSelectTheme={vi.fn()}
        onUnlock={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unlock" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter your master password.",
    );
    expect(verifyMasterPassword).not.toHaveBeenCalled();
  });

  it("clears the error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <LockScreen
        theme="light"
        themeLabel="Light"
        onSelectTheme={vi.fn()}
        onUnlock={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unlock" }));
    await user.type(screen.getByLabelText("Master password"), "a");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("unlocks after a valid password", async () => {
    const user = userEvent.setup();
    const onUnlock = vi.fn();
    vi.mocked(verifyMasterPassword).mockResolvedValue({ ok: true });
    render(
      <LockScreen
        theme="light"
        themeLabel="Light"
        onSelectTheme={vi.fn()}
        onUnlock={onUnlock}
      />,
    );

    await user.type(screen.getByLabelText("Master password"), "secret-pass");
    await user.click(screen.getByRole("button", { name: "Unlock" }));

    expect(verifyMasterPassword).toHaveBeenCalledWith("secret-pass");
    expect(onUnlock).toHaveBeenCalled();
  });
});
