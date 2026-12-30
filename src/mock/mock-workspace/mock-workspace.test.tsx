import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockWorkspace } from "./index";

describe("MockWorkspace", () => {
  it("shows the desktop-only banner and empty state in the browser", async () => {
    render(<MockWorkspace bindHost="0.0.0.0" />);

    expect(
      screen.getByText(/mock HTTP server runs in the desktop app/i),
    ).toBeInTheDocument();
    expect(await screen.findByText("No mock projects yet")).toBeInTheDocument();
  });

  it("creates a mock project from the empty state", async () => {
    const user = userEvent.setup();
    render(<MockWorkspace bindHost="0.0.0.0" />);

    await screen.findByText("No mock projects yet");
    await user.click(screen.getAllByRole("button", { name: "New mock project" })[0]!);
    await user.type(screen.getByLabelText("Name"), "Billing API");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Billing API" })).toBeInTheDocument();
    });
  });
});
