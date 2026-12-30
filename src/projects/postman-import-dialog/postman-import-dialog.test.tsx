import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { POSTMAN_V21_SCHEMA } from "@/projects/postmanImport";
import { PostmanImportDialog } from "./index";

const v21 = JSON.stringify({
  info: { name: "Billing", schema: POSTMAN_V21_SCHEMA },
  item: [],
});

describe("PostmanImportDialog", () => {
  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <PostmanImportDialog
        open
        onClose={vi.fn()}
        onImport={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Postman JSON"), "a");

    expect(screen.getByLabelText("Postman JSON")).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps in-progress JSON when the parent re-renders", async () => {
    const user = userEvent.setup();
    const onImport = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <PostmanImportDialog open onClose={vi.fn()} onImport={onImport} />,
    );

    await user.type(screen.getByLabelText("Postman JSON"), "draft");
    rerender(
      <PostmanImportDialog open onClose={vi.fn()} onImport={onImport} />,
    );

    expect(screen.getByLabelText("Postman JSON")).toHaveValue("draft");
  });

  it("shows an under-field error for empty or old collection JSON", async () => {
    const user = userEvent.setup();
    const onImport = vi.fn();
    render(
      <PostmanImportDialog open onClose={vi.fn()} onImport={onImport} />,
    );

    await user.click(screen.getByRole("button", { name: "Import" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Paste or choose a Postman JSON file.",
    );

    await user.click(screen.getByLabelText("Postman JSON"));
    await user.paste(
      JSON.stringify({
        info: {
          name: "Old",
          schema:
            "https://schema.getpostman.com/json/collection/v2.0.0/collection.json",
        },
        item: [],
      }),
    );
    await user.click(screen.getByRole("button", { name: "Import" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Foxman only imports Postman Collection v2.1 JSON.",
    );
    expect(onImport).not.toHaveBeenCalled();
  });

  it("clears the error after typing", async () => {
    const user = userEvent.setup();
    render(
      <PostmanImportDialog
        open
        onClose={vi.fn()}
        onImport={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Import" }));
    await user.type(screen.getByLabelText("Postman JSON"), "a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("imports valid v2.1 JSON and closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onImport = vi.fn().mockReturnValue({ ok: true });
    render(
      <PostmanImportDialog open onClose={onClose} onImport={onImport} />,
    );

    await user.click(screen.getByLabelText("Postman JSON"));
    await user.paste(v21);
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "collection", name: "Billing" }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
