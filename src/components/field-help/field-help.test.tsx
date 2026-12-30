import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldHelp } from "./index";

describe("FieldHelp", () => {
  it("opens a popover with the help content", async () => {
    const user = userEvent.setup();
    render(
      <FieldHelp label="About server port" title="Server port">
        <p>Port the local mock server will listen on.</p>
      </FieldHelp>,
    );

    expect(screen.queryByText("Server port")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "About server port" }));

    expect(screen.getByText("Server port")).toBeInTheDocument();
    expect(
      screen.getByText("Port the local mock server will listen on."),
    ).toBeInTheDocument();
  });
});
