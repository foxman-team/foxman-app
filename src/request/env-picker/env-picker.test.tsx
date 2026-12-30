import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProjectItem } from "@/projects/types";
import { EnvPicker } from "./index";

const projects: ProjectItem[] = [
  {
    id: "p1",
    name: "Billing",
    description: "",
    createdAt: 1,
    tree: [],
    env: [],
  },
];

describe("EnvPicker", () => {
  it("hides when there are no projects", () => {
    const { container } = render(
      <EnvPicker
        id="http-env-project"
        projects={[]}
        value={null}
        onChange={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("lets the user pick a project environment", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <EnvPicker
        id="http-env-project"
        projects={projects}
        value={null}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByLabelText("Environment"));
    await user.click(screen.getByRole("option", { name: "Billing" }));
    expect(onChange).toHaveBeenCalledWith("p1");
  });
});
