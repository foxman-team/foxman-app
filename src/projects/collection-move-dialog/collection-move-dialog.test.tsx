import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CollectionMoveDialog } from "./index";

const options = [
  { id: null, path: "Project root" },
  { id: "f1", path: "Auth" },
];

describe("CollectionMoveDialog", () => {
  it("keeps the current destination when the parent re-renders", async () => {
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <CollectionMoveDialog
        open
        entityId="h1"
        itemName="Login"
        currentParentId={null}
        options={options}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    rerender(
      <CollectionMoveDialog
        open
        entityId="h1"
        itemName="Login"
        currentParentId={null}
        options={[...options]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByLabelText("Destination")).toHaveTextContent(
      "Project root",
    );
  });

  it("shows an under-field error when the move is rejected", async () => {
    const user = userEvent.setup();
    render(
      <CollectionMoveDialog
        open
        entityId="h1"
        itemName="Login"
        currentParentId={null}
        options={options}
        onClose={vi.fn()}
        onSubmit={vi.fn().mockReturnValue({
          ok: false,
          error: "A sibling with this name already exists.",
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Move" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A sibling with this name already exists.",
    );
  });

  it("moves the item after a valid destination", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockReturnValue({ ok: true });
    render(
      <CollectionMoveDialog
        open
        entityId="h1"
        itemName="Login"
        currentParentId={null}
        options={options}
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Move" }));

    expect(onSubmit).toHaveBeenCalledWith(null);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
