import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsDialog } from "./index";
import { DEFAULT_SECURITY_PREFS } from "@/security/prefs";
import { DEFAULT_SERVER_PREFS } from "@/settings/serverPrefs";

const baseProps = {
  open: true,
  theme: "dark" as const,
  serverPrefs: DEFAULT_SERVER_PREFS,
  securityEnabled: false,
  securityPrefs: DEFAULT_SECURITY_PREFS,
  onThemeChange: vi.fn(),
  onChangeServerPrefs: vi.fn(),
  onSecurityChange: vi.fn(),
  onSecurityPrefsChange: vi.fn(),
  onClose: vi.fn(),
};

describe("SettingsDialog", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(baseProps.onChangeServerPrefs).mockClear();
  });

  it("does not show errors while typing the first host character", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    const host = screen.getByLabelText("Bind host");
    await user.clear(host);
    await user.type(host, "1");

    expect(host).toHaveValue("1");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps an in-progress host draft when prefs objects are cloned", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SettingsDialog {...baseProps} />);

    const host = screen.getByLabelText("Bind host");
    await user.clear(host);
    await user.type(host, "127.0.0.1");

    rerender(
      <SettingsDialog {...baseProps} serverPrefs={{ ...DEFAULT_SERVER_PREFS }} />,
    );

    expect(screen.getByLabelText("Bind host")).toHaveValue("127.0.0.1");
  });

  it("shows a host error under the field on invalid apply", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    const host = screen.getByLabelText("Bind host");
    await user.clear(host);
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(host).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a bind host",
    );
    expect(baseProps.onChangeServerPrefs).not.toHaveBeenCalled();
  });

  it("clears the host error after the user types again", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    const host = screen.getByLabelText("Bind host");
    await user.clear(host);
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await user.type(host, "0");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves a valid bind host and closes", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    const host = screen.getByLabelText("Bind host");
    await user.clear(host);
    await user.type(host, "127.0.0.1");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(baseProps.onChangeServerPrefs).toHaveBeenCalledWith({
      host: "127.0.0.1",
    });
  });

  it("does not show errors while typing the first master-password character", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    await user.click(screen.getByRole("tab", { name: "Security" }));
    await user.type(screen.getByLabelText("Master password"), "a");

    expect(screen.getByLabelText("Master password")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows master-password errors under the fields", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog {...baseProps} />);

    await user.click(screen.getByRole("tab", { name: "Security" }));
    await user.click(
      screen.getByRole("button", { name: "Set master password" }),
    );

    expect(screen.getByLabelText("Master password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(
      screen.getByText("Confirm the new master password."),
    ).toBeInTheDocument();
  });
});
