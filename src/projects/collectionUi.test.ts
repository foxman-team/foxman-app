import { beforeEach, describe, expect, it } from "vitest";
import {
  clearCollectionUi,
  loadCollectionUi,
  loadOpenProjectId,
  saveCollectionUi,
  saveOpenProjectId,
} from "./collectionUi";

describe("collection ui prefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("round-trips the open project and tree UI state", () => {
    expect(loadOpenProjectId()).toBeNull();
    saveOpenProjectId("p1");
    expect(loadOpenProjectId()).toBe("p1");
    saveOpenProjectId(null);
    expect(loadOpenProjectId()).toBeNull();

    saveCollectionUi("p1", { expandedIds: ["f1", "f1"], selectedId: "h1" });
    expect(loadCollectionUi("p1")).toEqual({
      expandedIds: ["f1"],
      selectedId: "h1",
    });
    clearCollectionUi("p1");
    expect(loadCollectionUi("p1")).toEqual({
      expandedIds: [],
      selectedId: null,
    });
  });

  it("falls back when storage is corrupt", () => {
    localStorage.setItem("foxman-collection-ui", "{");
    expect(loadCollectionUi("p1").selectedId).toBeNull();
  });
});
