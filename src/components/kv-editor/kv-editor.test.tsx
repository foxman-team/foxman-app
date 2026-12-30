import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KvEditor } from "./index";
import { createKvRow } from "@/request/kv";

describe("KvEditor", () => {
  it("keeps the first keystroke and adds a trailing row", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <KvEditor
        rows={[createKvRow({ id: "row-1" })]}
        onChange={onChange}
      />,
    );

    await user.type(screen.getByLabelText("Key 1"), "A");

    expect(onChange).toHaveBeenCalled();
    const next = onChange.mock.calls[onChange.mock.calls.length - 1]?.[0] as ReturnType<
      typeof createKvRow
    >[];
    expect(next[0]?.key).toBe("A");
    expect(next).toHaveLength(2);
  });
});
