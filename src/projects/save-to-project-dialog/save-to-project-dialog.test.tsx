import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProjectItem } from "@/projects/types";
import { SaveToProjectDialog } from "./index";

const projects: ProjectItem[] = [
  { id: "p1", name: "Billing", description: "", createdAt: 1, tree: [], env: [] },
];

describe("SaveToProjectDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <SaveToProjectDialog
        open
        kind="http"
        projects={projects}
        defaultName=""
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.getByLabelText("Name")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps in-progress edits when the parent re-renders with a cloned project list", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <SaveToProjectDialog
        open
        kind="http"
        projects={projects}
        defaultName="Saved request"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "List invoices");

    rerender(
      <SaveToProjectDialog
        open
        kind="http"
        projects={projects.map((item) => ({ ...item }))}
        defaultName="Saved request"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Name")).toHaveValue("List invoices");
  });

  it("shows an under-field error for an empty name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <SaveToProjectDialog
        open
        kind="socket"
        projects={projects}
        defaultName=""
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears the name error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <SaveToProjectDialog
        open
        kind="http"
        projects={projects}
        defaultName=""
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves a request after valid input", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    render(
      <SaveToProjectDialog
        open
        kind="http"
        projects={projects}
        defaultName=""
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "List invoices");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith({
      projectId: "p1",
      folderId: null,
      name: "List invoices",
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
