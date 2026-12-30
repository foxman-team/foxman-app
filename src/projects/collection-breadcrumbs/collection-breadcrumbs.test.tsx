import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_HTTP_DRAFT } from "@/request/store";
import type { CollectionNode } from "@/projects/collection";
import { CollectionBreadcrumbs } from "./index";

const folder: CollectionNode = {
  id: "f1",
  kind: "folder",
  name: "Auth",
  children: [],
};

const request: CollectionNode = {
  id: "h1",
  kind: "http",
  name: "Login",
  draft: DEFAULT_HTTP_DRAFT,
};

describe("CollectionBreadcrumbs", () => {
  it("highlights the project crumb at the collection root", () => {
    render(
      <CollectionBreadcrumbs
        projectName="Billing"
        path={[]}
        onGoToProjects={vi.fn()}
        onGoToProject={vi.fn()}
        onSelectCrumb={vi.fn()}
      />,
    );

    const current = screen.getByRole("button", { name: "Billing" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("text-fox");
    expect(screen.getByRole("button", { name: "Projects" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("shows ancestor folders and the selected request as the current crumb", () => {
    render(
      <CollectionBreadcrumbs
        projectName="Billing"
        path={[folder, request]}
        onGoToProjects={vi.fn()}
        onGoToProject={vi.fn()}
        onSelectCrumb={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Login" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Auth" })).toHaveClass(
      "text-ink-muted",
    );
    expect(screen.getByRole("button", { name: "Billing" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("navigates from crumbs to projects, project root, or a folder", async () => {
    const user = userEvent.setup();
    const onGoToProjects = vi.fn();
    const onGoToProject = vi.fn();
    const onSelectCrumb = vi.fn();

    render(
      <CollectionBreadcrumbs
        projectName="Billing"
        path={[folder, request]}
        onGoToProjects={onGoToProjects}
        onGoToProject={onGoToProject}
        onSelectCrumb={onSelectCrumb}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Projects" }));
    await user.click(screen.getByRole("button", { name: "Billing" }));
    await user.click(screen.getByRole("button", { name: "Auth" }));
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(onGoToProjects).toHaveBeenCalledTimes(1);
    expect(onGoToProject).toHaveBeenCalledTimes(1);
    expect(onSelectCrumb).toHaveBeenNthCalledWith(1, folder);
    expect(onSelectCrumb).toHaveBeenNthCalledWith(2, request);
  });

  it("highlights folder and root crumbs as drop targets", () => {
    render(
      <CollectionBreadcrumbs
        projectName="Billing"
        path={[folder, request]}
        onGoToProjects={vi.fn()}
        onGoToProject={vi.fn()}
        onSelectCrumb={vi.fn()}
        dnd={{
          enabled: true,
          dropTargetId: "f1",
          onCrumbDragOver: vi.fn(),
          onCrumbDrop: vi.fn(),
        }}
      />,
    );

    expect(screen.getByRole("button", { name: "Auth" })).toHaveClass(
      "border-fox/50",
    );
    expect(screen.getByRole("button", { name: "Billing" })).not.toHaveClass(
      "border-fox/50",
    );
    expect(screen.getByRole("button", { name: "Login" })).not.toHaveAttribute(
      "data-collection-drop",
    );
  });

  it("forwards drag-over and drop on folder and root crumbs", () => {
    const onCrumbDragOver = vi.fn();
    const onCrumbDrop = vi.fn();
    render(
      <CollectionBreadcrumbs
        projectName="Billing"
        path={[folder, request]}
        onGoToProjects={vi.fn()}
        onGoToProject={vi.fn()}
        onSelectCrumb={vi.fn()}
        dnd={{
          enabled: true,
          dropTargetId: "root",
          onCrumbDragOver,
          onCrumbDrop,
        }}
      />,
    );

    const auth = screen.getByRole("button", { name: "Auth" });
    const root = screen.getByRole("button", { name: "Billing" });
    fireEvent.dragOver(auth);
    fireEvent.drop(auth);
    fireEvent.dragOver(root);
    fireEvent.drop(root);

    expect(onCrumbDragOver).toHaveBeenCalledWith("f1", expect.anything());
    expect(onCrumbDrop).toHaveBeenCalledWith("f1", expect.anything());
    expect(onCrumbDragOver).toHaveBeenCalledWith("root", expect.anything());
    expect(onCrumbDrop).toHaveBeenCalledWith("root", expect.anything());
    expect(root).toHaveClass("border-fox/50");
  });
});
