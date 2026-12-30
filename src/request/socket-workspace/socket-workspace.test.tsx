import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/request/socket", async () => {
  const actual = await vi.importActual<typeof import("@/request/socket")>(
    "@/request/socket",
  );
  return {
    ...actual,
    connectSocket: vi.fn(),
    disconnectSocket: vi.fn().mockResolvedValue(undefined),
    sendSocketMessage: vi.fn().mockResolvedValue(undefined),
  };
});

import { connectSocket } from "@/request/socket";
import { DEFAULT_SOCKET_DRAFT, saveSocketDraft } from "@/request/store";
import { SocketWorkspace } from "./index";

describe("SocketWorkspace", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(connectSocket).mockReset();
  });

  it("keeps the first URL keystroke and shows no error", async () => {
    const user = userEvent.setup();
    render(<SocketWorkspace />);

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "w");

    expect(url).toHaveValue("w");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps an in-progress URL when the parent re-renders", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SocketWorkspace />);
    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "ws://localhost:4545/ws");

    rerender(<SocketWorkspace />);

    expect(screen.getByLabelText("URL")).toHaveValue("ws://localhost:4545/ws");
  });

  it("shows an empty URL error under the field", async () => {
    const user = userEvent.setup();
    render(<SocketWorkspace />);

    await user.clear(screen.getByLabelText("URL"));
    await user.click(screen.getByRole("button", { name: "Connect" }));

    expect(screen.getByLabelText("URL")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a WebSocket URL.",
    );
    expect(connectSocket).not.toHaveBeenCalled();
  });

  it("clears the URL error after typing", async () => {
    const user = userEvent.setup();
    render(<SocketWorkspace />);

    await user.clear(screen.getByLabelText("URL"));
    await user.click(screen.getByRole("button", { name: "Connect" }));
    await user.type(screen.getByLabelText("URL"), "ws://localhost:4545");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("connects and can send a message", async () => {
    const user = userEvent.setup();
    vi.mocked(connectSocket).mockImplementation(async (_id, _draft, onEvent) => {
      onEvent({ id: "1", kind: "open", data: "" });
      return () => {};
    });
    render(<SocketWorkspace />);

    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(
      await screen.findByRole("button", { name: "Disconnect" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Message"), "ping");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("Sent").closest("li")).toHaveTextContent("ping");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
  });

  it("keeps the first message keystroke after connect", async () => {
    const user = userEvent.setup();
    vi.mocked(connectSocket).mockImplementation(async (_id, _draft, onEvent) => {
      onEvent({ id: "1", kind: "open", data: "" });
      return () => {};
    });
    render(<SocketWorkspace />);

    await user.click(screen.getByRole("button", { name: "Connect" }));
    const message = await screen.findByLabelText("Message");
    await user.type(message, "h");

    expect(message).toHaveValue("h");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows invalid JSON under the message field", async () => {
    const user = userEvent.setup();
    vi.mocked(connectSocket).mockImplementation(async (_id, _draft, onEvent) => {
      onEvent({ id: "1", kind: "open", data: "" });
      return () => {};
    });
    saveSocketDraft({ ...DEFAULT_SOCKET_DRAFT, messageMode: "json" });
    render(<SocketWorkspace />);

    await user.click(screen.getByRole("button", { name: "Connect" }));
    await user.click(screen.getByLabelText("Message"));
    await user.paste("{");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByLabelText("Message")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Enter valid JSON.");
  });

  it("shows an unresolved variable error under the URL", async () => {
    const user = userEvent.setup();
    render(
      <SocketWorkspace
        persistScratch={false}
        initialDraft={{
          ...DEFAULT_SOCKET_DRAFT,
          url: "{{wsUrl}}/socket",
        }}
        env={[]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Connect" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unresolved variable {{wsUrl}}.",
    );
    expect(connectSocket).not.toHaveBeenCalled();
  });
});
