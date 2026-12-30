import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/request/http", async () => {
  const actual = await vi.importActual<typeof import("@/request/http")>(
    "@/request/http",
  );
  return {
    ...actual,
    sendHttpRequest: vi.fn(),
  };
});

import { sendHttpRequest } from "@/request/http";
import { DEFAULT_HTTP_DRAFT, saveHttpDraft } from "@/request/store";
import { HttpWorkspace } from "./index";

describe("HttpWorkspace", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(sendHttpRequest).mockReset();
  });

  it("stacks the response panel below the request editor", () => {
    render(<HttpWorkspace />);

    const url = screen.getByLabelText("URL");
    const form = url.closest("form");
    const response = screen.getByRole("heading", { name: "Response" });
    const stack = form?.parentElement;

    expect(form).not.toBeNull();
    expect(stack).toHaveClass("flex-col");
    expect(stack).not.toHaveClass("grid-cols-2");
    expect(
      form!.compareDocumentPosition(response) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps the first URL keystroke and shows no error", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "h");

    expect(url).toHaveValue("h");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps an in-progress URL when the parent re-renders", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<HttpWorkspace />);
    const url = screen.getByLabelText("URL");
    await user.clear(url);
    await user.type(url, "https://example.com");

    rerender(<HttpWorkspace />);

    expect(screen.getByLabelText("URL")).toHaveValue("https://example.com");
  });

  it("shows an empty URL error under the field", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.clear(screen.getByLabelText("URL"));
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByLabelText("URL")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a request URL.");
    expect(sendHttpRequest).not.toHaveBeenCalled();
  });

  it("clears the URL error after typing", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.clear(screen.getByLabelText("URL"));
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.type(screen.getByLabelText("URL"), "https://example.com");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends a valid request and shows the response", async () => {
    const user = userEvent.setup();
    vi.mocked(sendHttpRequest).mockResolvedValue({
      status: 200,
      statusText: "OK",
      headers: [{ name: "content-type", value: "application/json" }],
      body: '{"ok":true}',
      durationMs: 12,
      sizeBytes: 11,
      truncated: false,
    });
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(sendHttpRequest).toHaveBeenCalled();
    expect(await screen.findByText("200 OK")).toBeInTheDocument();
    expect(screen.getByText(/"ok": true/)).toBeInTheDocument();
  });

  it("keeps the first auth token keystroke", async () => {
    const user = userEvent.setup();
    saveHttpDraft({
      ...DEFAULT_HTTP_DRAFT,
      auth: { ...DEFAULT_HTTP_DRAFT.auth, type: "bearer" },
    });
    render(<HttpWorkspace />);
    await user.click(screen.getByRole("tab", { name: "Auth" }));
    const token = screen.getByLabelText("Token");
    await user.type(token, "a");

    expect(token).toHaveValue("a");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps the first cURL keystroke and shows no error", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Import cURL" }));
    const command = screen.getByLabelText("cURL command");
    await user.type(command, "c");

    expect(command).toHaveValue("c");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps an in-progress cURL command when the parent re-renders", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Import cURL" }));
    await user.type(
      screen.getByLabelText("cURL command"),
      "curl 'https://example.com/tasks'",
    );

    rerender(<HttpWorkspace />);

    expect(screen.getByLabelText("cURL command")).toHaveValue(
      "curl 'https://example.com/tasks'",
    );
  });

  it("shows an empty cURL error under the field", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Import cURL" }));
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(screen.getByLabelText("cURL command")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Paste a curl command.");
  });

  it("clears the cURL error after typing", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Import cURL" }));
    await user.click(screen.getByRole("button", { name: "Import" }));
    await user.type(screen.getByLabelText("cURL command"), "c");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("imports a curl command and closes the dialog", async () => {
    const user = userEvent.setup();
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("button", { name: "Import cURL" }));
    await user.click(screen.getByLabelText("cURL command"));
    await user.paste("curl -X POST 'https://example.com/tasks'");
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("URL")).toHaveValue("https://example.com/tasks");
  });

  it("shows invalid JSON under the body field", async () => {
    const user = userEvent.setup();
    saveHttpDraft({ ...DEFAULT_HTTP_DRAFT, bodyMode: "json" });
    render(<HttpWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Body" }));
    const body = document.getElementById("http-body") as HTMLTextAreaElement;
    await user.click(body);
    await user.paste("{");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(body).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter valid JSON.");
    expect(sendHttpRequest).not.toHaveBeenCalled();
  });

  it("shows an unresolved variable error under the URL", async () => {
    const user = userEvent.setup();
    render(
      <HttpWorkspace
        persistScratch={false}
        initialDraft={{
          ...DEFAULT_HTTP_DRAFT,
          url: "{{baseUrl}}/health",
        }}
        env={[]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unresolved variable {{baseUrl}}.",
    );
    expect(sendHttpRequest).not.toHaveBeenCalled();
  });

  it("sends with project env vars substituted", async () => {
    const user = userEvent.setup();
    vi.mocked(sendHttpRequest).mockResolvedValue({
      status: 200,
      statusText: "OK",
      headers: [],
      body: "ok",
      durationMs: 4,
      sizeBytes: 2,
      truncated: false,
    });
    render(
      <HttpWorkspace
        persistScratch={false}
        initialDraft={{
          ...DEFAULT_HTTP_DRAFT,
          url: "{{baseUrl}}/health",
        }}
        env={[
          {
            id: "e1",
            enabled: true,
            key: "baseUrl",
            value: "https://api.example.com",
          },
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(sendHttpRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://api.example.com/health" }),
      expect.anything(),
    );
  });
});
