import { beforeEach, describe, expect, it } from "vitest";
import {
  filterGenerators,
  generateRecords,
  generateValue,
  GENERATOR_CATALOG,
} from "./generators";
import { normalizeStore } from "./normalize";
import {
  clearMockLogs,
  desktopServerAvailable,
  loadMockLogs,
  persistServerPrefs,
  readMockServerStatus,
  startMockServer,
  stopMockServer,
  syncServerPrefs,
} from "./server";
import { nextMockPort, resourcePath, slugify, uniqueSlug } from "./slug";
import {
  createMockFolder,
  createMockProject,
  createMockResource,
  deleteMockFolder,
  deleteMockProject,
  deleteMockResource,
  loadMockStore,
  peekMockStore,
  renameMockFolder,
  renameMockResource,
  setResourceRecords,
  updateMockEnv,
  updateMockProject,
  updateMockResource,
} from "./store";
import {
  buildMockTree,
  folderDescendantIds,
  loadMockUi,
  nestedResourceUrl,
  resourceUrl,
  saveMockUi,
} from "./tree";
import { defaultFields, FIELD_TYPES } from "./types";

describe("mock helpers", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("slugifies names and keeps slugs unique", () => {
    expect(slugify("Billing API")).toBe("billing-api");
    expect(slugify("   ")).toBe("project");
    expect(slugify("__foxman")).toBe("foxman");
    expect(uniqueSlug("billing", ["billing"])).toBe("billing-2");
    expect(resourcePath("{{version}}/tasks")).toBe("{{version}}/tasks");
    expect(nextMockPort([4545, 4546])).toBe(4547);
  });

  it("normalizes a stored project and builds a tree", () => {
    expect(normalizeStore(null).projects).toEqual([]);
    const store = normalizeStore({
      projects: [
        {
          id: "p1",
          name: "Billing",
          slug: "Billing",
          folders: [
            { id: "f1", parentId: null, name: "Catalog" },
            { id: "f2", parentId: "f1", name: "Nested" },
          ],
          resources: [
            {
              id: "r1",
              folderId: "f1",
              name: "Tasks",
              path: "Tasks",
              fields: [],
              records: [{ title: "One" }, { id: 2, title: "Two" }],
              nextId: 0,
            },
            {
              id: "r2",
              folderId: "missing",
              name: "Users",
              path: "",
              fields: [{ name: "email", fieldType: "nope" }],
              records: "bad",
            },
          ],
        },
        { name: "skip" },
      ],
    });
    expect(store.projects[0]?.slug).toBe("billing");
    expect(store.projects[0]?.resources[0]?.path).toBe("tasks");
    expect(store.projects[0]?.resources[0]?.records[0]?.id).toBe("1");
    expect(store.projects[0]?.resources[1]?.folderId).toBeNull();
    const tree = buildMockTree(store.projects[0]!);
    expect(tree[0]?.kind).toBe("folder");
    expect(
      folderDescendantIds(store.projects[0]!.folders, "f1"),
    ).toEqual(["f1", "f2"]);
    expect(store.projects[0]?.port).toBe(4545);
    expect(store.projects[0]?.env).toEqual([]);
    const withEnv = {
      ...store.projects[0]!,
      env: [{ id: "e1", enabled: true, key: "version", value: "v1" }],
    };
    expect(resourceUrl("http://localhost:4545/", withEnv, "{{version}}/tasks")).toBe(
      "http://localhost:4545/v1/tasks",
    );
    expect(
      nestedResourceUrl("http://localhost:4545", withEnv, "users", "tasks"),
    ).toBe("http://localhost:4545/users/:id/tasks");
    saveMockUi("p1");
    expect(loadMockUi().openProjectId).toBe("p1");
  });

  it("generates records from field generators", () => {
    const { records, nextId } = generateRecords(defaultFields(), 3, 1);
    expect(records).toHaveLength(3);
    expect(records[0]?.id).toBe("1");
    expect(nextId).toBe(4);
    for (const item of GENERATOR_CATALOG) {
      expect(generateValue(item.id, "string")).toBeDefined();
    }
    for (const fieldType of FIELD_TYPES) {
      expect(generateValue("", fieldType)).toBeDefined();
    }
    expect(filterGenerators("email").some((item) => item.id.includes("email"))).toBe(
      true,
    );
    expect(filterGenerators("").length).toBe(GENERATOR_CATALOG.length);
  });

  it("creates, updates, and deletes mock catalog items in local storage", async () => {
    expect(await createMockProject({ name: "  " })).toEqual({
      ok: false,
      error: "Enter a project name.",
    });
    const created = await createMockProject({
      name: "Billing API",
      description: "Invoices",
    });
    expect(created.ok).toBe(true);
    const projectId = created.id!;
    expect(
      await updateMockProject(projectId, {
        name: "Billing",
        slug: "billing",
        description: "Updated",
        port: 4546,
      }),
    ).toEqual({ ok: true });
    expect(
      await updateMockProject("missing", {
        name: "X",
        slug: "x",
        description: "",
        port: 4545,
      }),
    ).toEqual({
      ok: false,
      error: "Project not found.",
    });
    expect(
      await updateMockEnv(projectId, [
        { id: "e1", enabled: true, key: "version", value: "v1" },
      ]),
    ).toEqual({ ok: true });
    expect((await loadMockStore()).projects[0]?.env[0]?.value).toBe("v1");

    const folder = await createMockFolder(projectId, null, "Catalog");
    expect(folder.ok).toBe(true);
    expect(await createMockFolder(projectId, null, " ")).toEqual({
      ok: false,
      error: "Enter a name.",
    });
    expect(await renameMockFolder(projectId, folder.id!, "Core")).toEqual({
      ok: true,
    });

    const parent = await createMockResource(projectId, folder.id!, "users");
    expect(parent.ok).toBe(true);
    const child = await createMockResource(
      projectId,
      folder.id!,
      "tasks",
      parent.id!,
    );
    expect(child.ok).toBe(true);
    expect(await createMockResource(projectId, null, "users")).toEqual({
      ok: false,
      error: "A resource with this path already exists.",
    });

    const store = await loadMockStore();
    const resource = store.projects[0]!.resources.find((item) => item.id === child.id)!;
    expect(resource.fields.some((field) => field.name === "userId")).toBe(true);
    expect(
      await updateMockResource(projectId, { ...resource, path: "jobs" }),
    ).toEqual({ ok: true });
    expect(await renameMockResource(projectId, child.id!, "Jobs")).toEqual({
      ok: true,
    });
    expect(
      await setResourceRecords(projectId, child.id!, [{ id: "1", name: "A" }], 2),
    ).toEqual({ ok: true });

    expect(await deleteMockResource(projectId, parent.id!)).toEqual({ ok: true });
    expect(await deleteMockFolder(projectId, folder.id!)).toEqual({ ok: true });
    expect(await deleteMockProject(projectId)).toEqual({ ok: true });
    expect((await loadMockStore()).projects).toEqual([]);
    expect(peekMockStore().projects).toEqual([]);
  });

  it("covers browser-only server helpers", async () => {
    expect(desktopServerAvailable()).toBe(false);
    expect(await syncServerPrefs()).toEqual({ host: "0.0.0.0" });
    await persistServerPrefs({ host: "127.0.0.1" });
    expect(
      await startMockServer("p1").catch((error: Error) => error.message),
    ).toMatch(/desktop app/);
    expect(await stopMockServer("p1")).toEqual({
      running: false,
      projects: [],
    });
    expect(await readMockServerStatus()).toEqual({
      running: false,
      projects: [],
    });
    expect(await loadMockLogs()).toEqual([]);
    await clearMockLogs();
  });
});
