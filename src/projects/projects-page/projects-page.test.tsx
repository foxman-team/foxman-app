import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PROJECTS_STORAGE_KEY } from "@/projects/types";
import { ProjectsPage } from "./index";

function seedProject() {
  localStorage.setItem(
    PROJECTS_STORAGE_KEY,
    JSON.stringify({
      items: [
        {
          id: "p1",
          name: "Billing",
          description: "Invoices",
          createdAt: 1,
        },
      ],
    }),
  );
}

describe("ProjectsPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("imports a Postman v2.1 collection as a new project", async () => {
    const user = userEvent.setup();
    render(<ProjectsPage />);

    await user.click(screen.getByRole("button", { name: "Import Postman" }));
    await user.click(screen.getByLabelText("Postman JSON"));
    await user.paste(
      JSON.stringify({
        info: {
          name: "Imported API",
          schema:
            "https://schema.postman.com/json/collection/v2.1.0/collection.json",
        },
        item: [
          {
            name: "Health",
            request: { method: "GET", url: "https://api.example.com/health" },
          },
        ],
      }),
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByRole("heading", { name: "Imported API" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("treeitem", { name: /Health/ })).toBeInTheDocument();
  });

  it("opens a project and keeps the first URL keystroke on a new request", async () => {
    const user = userEvent.setup();
    seedProject();
    render(<ProjectsPage />);

    await user.click(screen.getByRole("button", { name: "Open Billing" }));
    expect(screen.getByRole("heading", { name: "Billing" })).toBeInTheDocument();
    expect(screen.getByText("No requests yet")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "New HTTP request" })[0]!);
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "List invoices");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByRole("treeitem", { name: /List invoices/ })).toBeInTheDocument();

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "h");

    expect(url).toHaveValue("h");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps an in-progress URL when the parent re-renders", async () => {
    const user = userEvent.setup();
    seedProject();
    const { rerender } = render(<ProjectsPage />);

    await user.click(screen.getByRole("button", { name: "Open Billing" }));
    await user.click(screen.getAllByRole("button", { name: "New HTTP request" })[0]!);
    await user.click(screen.getByRole("button", { name: "Create" }));

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "https://example.com/invoices");

    rerender(<ProjectsPage />);

    expect(screen.getByLabelText("URL")).toHaveValue(
      "https://example.com/invoices",
    );
  });
});
