import { beforeEach, describe, expect, it } from "vitest";
import {
  loadProjectsLayout,
  loadProjectsSort,
  saveProjectsLayout,
  saveProjectsSort,
} from "./viewPrefs";

describe("projects viewPrefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("loads default layout as list", () => {
    expect(loadProjectsLayout()).toBe("list");
  });

  it("persists and loads grid layout", () => {
    saveProjectsLayout("grid");
    expect(loadProjectsLayout()).toBe("grid");
  });

  it("loads default sort as asc", () => {
    expect(loadProjectsSort()).toBe("asc");
  });

  it("persists and loads desc sort", () => {
    saveProjectsSort("desc");
    expect(loadProjectsSort()).toBe("desc");
  });
});
