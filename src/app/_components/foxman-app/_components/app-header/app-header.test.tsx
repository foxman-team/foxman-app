import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppHeader } from "./index";

const props = {
  view: "projects" as const,
  theme: "system" as const,
  themeLabel: "System",
  securityEnabled: false,
  onSelectView: vi.fn(),
  onSelectTheme: vi.fn(),
  onOpenCommandPalette: vi.fn(),
  onOpenSettings: vi.fn(),
  onLock: vi.fn(),
};

describe("AppHeader", () => {
  it("switches primary views from the nav", async () => {
    const user = userEvent.setup();
    render(<AppHeader {...props} />);

    await user.click(screen.getByRole("button", { name: "Mock Server" }));
    expect(props.onSelectView).toHaveBeenCalledWith("mock");

    await user.click(screen.getByRole("button", { name: "HTTP" }));
    expect(props.onSelectView).toHaveBeenCalledWith("http");

    await user.click(screen.getByRole("button", { name: "Socket" }));
    expect(props.onSelectView).toHaveBeenCalledWith("socket");
  });
});
