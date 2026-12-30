import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_HTTP_DRAFT } from "@/request/store";
import type { ProjectItem } from "@/projects/types";
import { ProjectWorkspace } from "./index";

const project: ProjectItem = {
  id: "p1",
  name: "Billing",
  description: "",
  createdAt: 1,
  env: [],
  tree: [
    {
      id: "h1",
      kind: "http",
      name: "List invoices",
      draft: { ...DEFAULT_HTTP_DRAFT, url: "https://api.example.com/invoices" },
    },
  ],
};

const handlers = {
  onBack: vi.fn(),
  onEditProject: vi.fn(),
  onAddNode: vi.fn().mockReturnValue({ ok: true, id: "n2" }),
  onRenameNode: vi.fn().mockReturnValue({ ok: true }),
  onDeleteNode: vi.fn().mockReturnValue({ ok: true }),
  onDuplicateNode: vi.fn().mockReturnValue({ ok: true, id: "h2" }),
  onMoveNode: vi.fn().mockReturnValue({ ok: true }),
  onSaveDraft: vi.fn().mockReturnValue({ ok: true }),
  onSaveEnv: vi.fn().mockReturnValue({ ok: true }),
  onImportPostman: vi.fn().mockReturnValue({ ok: true }),
};

describe("ProjectWorkspace", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("loads the saved request and keeps the first URL keystroke", async () => {
    const user = userEvent.setup();
    render(<ProjectWorkspace project={project} {...handlers} />);

    expect(screen.getByLabelText("URL")).toHaveValue(
      "https://api.example.com/invoices",
    );

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "h");

    expect(url).toHaveValue("h");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not wipe the URL when the parent re-renders with a cloned project", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ProjectWorkspace project={project} {...handlers} />,
    );

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "https://example.com/live");

    rerender(
      <ProjectWorkspace
        project={{ ...project, tree: project.tree.map((node) => ({ ...node })) }}
        {...handlers}
      />,
    );

    expect(screen.getByLabelText("URL")).toHaveValue("https://example.com/live");
  });

  it("shows the collection path and follows crumb clicks", async () => {
    const user = userEvent.setup();
    const nested: ProjectItem = {
      id: "p1",
      name: "Billing",
      description: "",
      createdAt: 1,
      env: [],
      tree: [
        {
          id: "f1",
          kind: "folder",
          name: "Auth",
          children: [
            {
              id: "f2",
              kind: "folder",
              name: "Tokens",
              children: [
                {
                  id: "h1",
                  kind: "http",
                  name: "Refresh",
                  draft: {
                    ...DEFAULT_HTTP_DRAFT,
                    url: "https://api.example.com/refresh",
                  },
                },
              ],
            },
          ],
        },
      ],
    };

    render(<ProjectWorkspace project={nested} {...handlers} />);

    const crumbs = screen.getByRole("navigation", { name: "Collection path" });
    expect(
      within(crumbs)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Projects", "Billing", "Auth", "Tokens", "Refresh"]);
    expect(within(crumbs).getByRole("button", { name: "Refresh" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(within(crumbs).getByRole("button", { name: "Tokens" }));
    expect(screen.getByText("“Tokens” is a folder")).toBeInTheDocument();
    expect(within(crumbs).getByRole("button", { name: "Tokens" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(within(crumbs).getByRole("button", { name: "Auth" }));
    expect(screen.getByText("“Auth” is a folder")).toBeInTheDocument();

    await user.click(within(crumbs).getByRole("button", { name: "Billing" }));
    expect(screen.getByText("Select a request")).toBeInTheDocument();
    expect(within(crumbs).getByRole("button", { name: "Billing" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(screen.getByRole("treeitem", { name: /Refresh/ }));
    expect(screen.getByLabelText("URL")).toHaveValue(
      "https://api.example.com/refresh",
    );

    await user.click(within(crumbs).getByRole("button", { name: "Projects" }));
    expect(handlers.onBack).toHaveBeenCalledTimes(1);
  });

  it("drops a request into a folder and back onto the project root", () => {
    const nested: ProjectItem = {
      id: "p1",
      name: "Billing",
      description: "",
      createdAt: 1,
      env: [],
      tree: [
        {
          id: "f1",
          kind: "folder",
          name: "Auth",
          children: [],
        },
        {
          id: "h1",
          kind: "http",
          name: "List invoices",
          draft: {
            ...DEFAULT_HTTP_DRAFT,
            url: "https://api.example.com/invoices",
          },
        },
      ],
    };

    render(<ProjectWorkspace project={nested} {...handlers} />);

    const transfer = {
      data: {} as Record<string, string>,
      effectAllowed: "all",
      dropEffect: "none",
      setData(type: string, value: string) {
        this.data[type] = value;
      },
      getData(type: string) {
        return this.data[type] ?? "";
      },
    };

    const requestRow = document.querySelector(
      '[data-collection-node-id="h1"]',
    ) as HTMLElement;
    const folderRow = document.querySelector(
      '[data-collection-node-id="f1"]',
    ) as HTMLElement;
    vi.spyOn(folderRow, "getBoundingClientRect").mockReturnValue({
      top: 0,
      height: 40,
      bottom: 40,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 0,
      toJSON() {
        return {};
      },
    });

    fireEvent.dragStart(requestRow, { dataTransfer: transfer });
    fireEvent.dragOver(folderRow, { dataTransfer: transfer, clientY: 20 });
    fireEvent.drop(folderRow, { dataTransfer: transfer, clientY: 20 });

    expect(handlers.onMoveNode).toHaveBeenCalledWith("h1", "f1", undefined);

    handlers.onMoveNode.mockClear();
    const root = document.querySelector(
      '[data-collection-drop="root"]:not([data-collection-drop-kind])',
    ) as HTMLElement;
    fireEvent.dragStart(requestRow, { dataTransfer: transfer });
    fireEvent.dragOver(root, { dataTransfer: transfer });
    fireEvent.drop(root, { dataTransfer: transfer });

    expect(handlers.onMoveNode).toHaveBeenCalledWith("h1", null, 2);
  });

  it("closes the row actions menu before the delete confirm opens", async () => {
    const user = userEvent.setup();
    render(<ProjectWorkspace project={project} {...handlers} />);

    await user.click(
      screen.getByRole("button", { name: "Actions for List invoices" }),
    );
    expect(screen.getByRole("button", { name: "Rename" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(
      screen.getByRole("heading", { name: "Delete request" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Rename" }),
    ).not.toBeInTheDocument();
  });
});

