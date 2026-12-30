import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockNodeDialog } from "./index";

describe("MockNodeDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <MockNodeDialog
        open
        mode="create-resource"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.getByLabelText("Name")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps in-progress edits when the parent re-renders with a cloned entity", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <MockNodeDialog
        open
        mode="rename"
        entityId="r1"
        initialName="tasks"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "jobs");

    rerender(
      <MockNodeDialog
        open
        mode="rename"
        entityId="r1"
        initialName="tasks"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Name")).toHaveValue("jobs");
  });

  it("shows an under-field error for an empty name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <MockNodeDialog
        open
        mode="create-folder"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("clears the name error after the user types again", async () => {
    const user = userEvent.setup();
    render(
      <MockNodeDialog
        open
        mode="create-folder"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));
    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("creates a resource after valid input", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    render(
      <MockNodeDialog
        open
        mode="create-resource"
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "tasks");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(onSubmit).toHaveBeenCalledWith("tasks");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
