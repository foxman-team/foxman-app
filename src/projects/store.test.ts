import { beforeEach, describe, expect, it } from "vitest";
import { createCollectionNode } from "./collection";
import {
  loadProjects,
  normalizeProjectItems,
  persistAddNode,
  saveProjects,
} from "./store";
import { PROJECTS_STORAGE_KEY } from "./types";

describe("projects store", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("drops malformed records instead of throwing", () => {
    localStorage.setItem(
      PROJECTS_STORAGE_KEY,
      JSON.stringify({
        items: [
          { id: "ok", name: "Keep", description: "", createdAt: 1 },
          { id: 2, name: "Bad" },
          null,
        ],
      }),
    );

    expect(loadProjects().items).toEqual([
      { id: "ok", name: "Keep", description: "", createdAt: 1, tree: [], env: [] },
    ]);
  });

  it("round-trips a saved list", () => {
    saveProjects({
      items: [
        { id: "p1", name: "Billing", description: "", createdAt: 1, tree: [], env: [] },
      ],
    });
    expect(loadProjects().items[0]?.name).toBe("Billing");
  });

  it("returns an empty list for missing or corrupt storage", () => {
    expect(loadProjects().items).toEqual([]);
    localStorage.setItem(PROJECTS_STORAGE_KEY, "{bad");
    expect(loadProjects().items).toEqual([]);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify({ items: "nope" }));
    expect(loadProjects().items).toEqual([]);
  });

  it("fills a missing description and createdAt", () => {
    const [item] = normalizeProjectItems([
      { id: "p2", name: "Orders" },
    ]);
    expect(item?.description).toBe("");
    expect(typeof item?.createdAt).toBe("number");
    expect(item?.tree).toEqual([]);
    expect(item?.env).toEqual([]);
  });

  it("persists a saved request onto a project tree", () => {
    saveProjects({
      items: [
        { id: "p1", name: "Billing", description: "", createdAt: 1, tree: [], env: [] },
      ],
    });
    const node = createCollectionNode("http", "List invoices");
    expect(persistAddNode("p1", null, node)).toEqual({ ok: true });
    expect(loadProjects().items[0]?.tree[0]?.name).toBe("List invoices");
    expect(persistAddNode("missing", null, node)).toEqual({
      ok: false,
      error: "Project not found.",
    });
  });

  it("migrates a missing tree to an empty collection", () => {
    const [item] = normalizeProjectItems([
      { id: "p3", name: "Legacy", description: "", createdAt: 1 },
    ]);
    expect(item?.tree).toEqual([]);
    expect(item?.env).toEqual([]);
  });
});

