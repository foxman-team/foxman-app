import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockProjectDialog } from "./index";
import type { MockProject } from "@/mock/types";

const project: MockProject = {
  id: "p1",
  name: "Billing",
  slug: "billing",
  description: "Invoices",
  createdAt: 1,
  port: 4545,
  env: [],
  folders: [],
  resources: [],
};

describe("MockProjectDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.getByLabelText("Name")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps in-progress edits when the parent re-renders with a cloned project", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <MockProjectDialog
        open
        mode="edit"
        initialProject={project}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Billing v2");

    rerender(
      <MockProjectDialog
        open
        mode="edit"
        initialProject={{ ...project }}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Name")).toHaveValue("Billing v2");
  });

  it("shows an under-field error for an empty name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a project name.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears the name error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));
    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("creates a project after valid input", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Billing API");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Billing API",
        slug: "billing-api",
        port: 4545,
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("does not show a port error while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    const port = screen.getByLabelText("Port");
    await user.clear(port);
    await user.type(port, "5");

    expect(port).toHaveValue("5");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a port error under the field on invalid submit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Billing");
    const port = screen.getByLabelText("Port");
    await user.clear(port);
    await user.type(port, "80");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(port).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a port between");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears the port error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <MockProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Billing");
    const port = screen.getByLabelText("Port");
    await user.clear(port);
    await user.type(port, "80");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await user.type(port, "0");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
