import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProjectItem } from "@/projects/types";
import { ProjectEnvDialog } from "./index";

const project: ProjectItem = {
  id: "p1",
  name: "Billing",
  description: "",
  createdAt: 1,
  tree: [],
  env: [{ id: "e1", enabled: true, key: "baseUrl", value: "https://api.example.com" }],
};

describe("ProjectEnvDialog", () => {
  it("keeps environment help free of third-party product names", async () => {
    const user = userEvent.setup();
    render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={vi.fn()}
        onSave={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "About Variables" }));
    expect(screen.getByText(/Use tokens such as \{\{baseUrl\}\}/)).toBeInTheDocument();
    expect(screen.queryByText(/Postman/)).not.toBeInTheDocument();
  });

  it("does not show errors while typing the first character", async () => {
    const user = userEvent.setup();
    render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={vi.fn()}
        onSave={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    const key = screen.getByLabelText("Key 1");
    await user.clear(key);
    await user.type(key, "b");

    expect(key).toHaveValue("b");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps in-progress edits when the parent re-renders with a cloned project", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockReturnValue({ ok: true });
    const { rerender } = render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    const value = screen.getByLabelText("Value 1");
    await user.clear(value);
    await user.type(value, "https://live.example.com");

    rerender(
      <ProjectEnvDialog
        open
        project={{ ...project, env: project.env.map((row) => ({ ...row })) }}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    expect(screen.getByLabelText("Value 1")).toHaveValue(
      "https://live.example.com",
    );
  });

  it("shows an under-field error for duplicate keys", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.type(screen.getByLabelText("Key 2"), "baseUrl");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Variable “baseUrl” is listed more than once.",
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("clears the error after typing", async () => {
    const user = userEvent.setup();
    render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={vi.fn()}
        onSave={vi.fn().mockReturnValue({ ok: true })}
      />,
    );

    await user.type(screen.getByLabelText("Key 2"), "baseUrl");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.clear(screen.getByLabelText("Key 2"));
    await user.type(screen.getByLabelText("Key 2"), "token");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("saves variables and closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn().mockReturnValue({ ok: true });
    render(
      <ProjectEnvDialog
        open
        project={project}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ key: "baseUrl", value: "https://api.example.com" }),
      ]),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
