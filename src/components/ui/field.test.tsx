import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field, FieldGroup } from "./field";
import { Input } from "./input";

describe("Field", () => {
  it("wires label, hint, and aria-describedby to the control", () => {
    render(
      <Field label="Name" htmlFor="demo-name" hint="Optional">
        <Input id="demo-name" />
      </Field>,
    );

    const input = screen.getByLabelText("Name");
    expect(input).toHaveAttribute("aria-describedby", "demo-name-hint");
    expect(screen.getByText("Optional")).toHaveAttribute("id", "demo-name-hint");
  });

  it("replaces the hint with an under-field error", () => {
    render(
      <Field
        label="Name"
        htmlFor="demo-name"
        hint="Optional"
        error="Enter a name."
      >
        <Input id="demo-name" />
      </Field>,
    );

    expect(screen.getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name.");
    expect(screen.queryByText("Optional")).not.toBeInTheDocument();
  });

  it("opens field help from the label", async () => {
    const user = userEvent.setup();
    render(
      <Field
        label="Port"
        htmlFor="demo-port"
        help="The local mock server listens on this port."
        helpTitle="Server port"
      >
        <Input id="demo-port" />
      </Field>,
    );

    await user.click(screen.getByRole("button", { name: "About Port" }));
    expect(screen.getByText("Server port")).toBeInTheDocument();
    expect(
      screen.getByText("The local mock server listens on this port."),
    ).toBeInTheDocument();
  });
});

describe("FieldGroup", () => {
  it("shows a legend, hint, then an under-field error", () => {
    const { rerender } = render(
      <FieldGroup legend="Appearance" htmlFor="theme" hint="Default is System">
        <span>controls</span>
      </FieldGroup>,
    );
    expect(screen.getByText("Appearance")).toBeInTheDocument();
    expect(screen.getByText("Default is System")).toBeInTheDocument();

    rerender(
      <FieldGroup
        legend="Appearance"
        htmlFor="theme"
        hint="Default is System"
        error="Pick a theme."
      >
        <span>controls</span>
      </FieldGroup>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a theme.");
    expect(screen.queryByText("Default is System")).not.toBeInTheDocument();
  });
});

