import { describe, expect, it } from "vitest";
import {
  createId,
  defaultProjectInput,
  emptyProjects,
  formatCreatedAt,
  matchesProjectSearch,
  nextCopyName,
  normalizeProjectInput,
  projectInputFromItem,
  projectNameExists,
  type ProjectItem,
} from "./types";

const items: ProjectItem[] = [
  {
    id: "1",
    name: "Billing",
    description: "Invoices",
    createdAt: 1,
    tree: [],
    env: [],
  },
];

describe("project types", () => {
  it("requires a trimmed name", () => {
    expect(normalizeProjectInput({ name: "  ", description: "x" })).toBeNull();
    expect(
      normalizeProjectInput({ name: "  Billing  ", description: "  hi  " }),
    ).toEqual({ name: "Billing", description: "hi" });
  });

  it("treats names as unique case-insensitively", () => {
    expect(projectNameExists(items, "billing")).toBe(true);
    expect(projectNameExists(items, "billing", "1")).toBe(false);
  });

  it("builds copy names", () => {
    expect(nextCopyName(items, "Billing")).toBe("Billing copy");
    expect(
      nextCopyName(
        [
          ...items,
          {
            id: "2",
            name: "Billing copy",
            description: "",
            createdAt: 2,
            tree: [],
            env: [],
          },
        ],
        "Billing",
      ),
    ).toBe("Billing copy 2");
  });

  it("matches name or description", () => {
    expect(matchesProjectSearch(items[0], "inv")).toBe(true);
    expect(matchesProjectSearch(items[0], "zzz")).toBe(false);
    expect(matchesProjectSearch(items[0], "  ")).toBe(true);
  });

  it("builds empty/default inputs and copy ids", () => {
    expect(emptyProjects()).toEqual({ items: [] });
    expect(defaultProjectInput()).toEqual({ name: "", description: "" });
    expect(projectInputFromItem(items[0])).toEqual({
      name: "Billing",
      description: "Invoices",
    });
    expect(createId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(formatCreatedAt(1_700_000_000_000)).toMatch(/\d/);
  });
});

