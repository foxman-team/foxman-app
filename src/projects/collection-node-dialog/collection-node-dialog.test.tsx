import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CollectionNodeDialog } from "./index";

describe("CollectionNodeDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <CollectionNodeDialog
        open
        mode="create-http"
        initialName=""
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
      <CollectionNodeDialog
        open
        mode="rename"
        entityId="h1"
        initialName="Login"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Sign in");

    rerender(
      <CollectionNodeDialog
        open
        mode="rename"
        entityId="h1"
        initialName="Login"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Name")).toHaveValue("Sign in");
  });

  it("shows an under-field error for an empty name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <CollectionNodeDialog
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
      <CollectionNodeDialog
        open
        mode="create-socket"
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create" }));
    await user.type(screen.getByLabelText("Name"), "a");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("creates a request after valid input", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    render(
      <CollectionNodeDialog
        open
        mode="create-http"
        initialName=""
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "List tasks");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(onSubmit).toHaveBeenCalledWith("List tasks");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
