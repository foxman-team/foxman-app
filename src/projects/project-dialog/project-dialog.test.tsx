import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectDialog } from "./index";
import type { ProjectItem } from "@/projects/types";

const project: ProjectItem = {
  id: "p1",
  name: "Billing",
  description: "Invoices",
  createdAt: 1,
  tree: [],
  env: [],
};

describe("ProjectDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <ProjectDialog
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
      <ProjectDialog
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
      <ProjectDialog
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
      <ProjectDialog
        open
        mode="create"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a project name.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears the name error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <ProjectDialog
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
      <ProjectDialog
        open
        mode="create"
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Billing API");
    await user.type(screen.getByLabelText("Description"), "Invoices");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Billing API",
        description: "Invoices",
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
