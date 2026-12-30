import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useProjects } from "./useProjects";

describe("useProjects", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with an empty list", () => {
    const { result } = renderHook(() => useProjects());
    expect(result.current.items).toEqual([]);
  });

  it("creates a project and rejects a blank or duplicate name", () => {
    const { result } = renderHook(() => useProjects());

    act(() => {
      expect(result.current.createProject({ name: "  ", description: "" })).toEqual(
        { ok: false, error: "Enter a project name." },
      );
    });

    act(() => {
      expect(
        result.current.createProject({ name: "Billing", description: "Invoices" }),
      ).toEqual(expect.objectContaining({ ok: true }));
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.name).toBe("Billing");
    expect(result.current.items[0]?.tree).toEqual([]);

    act(() => {
      expect(
        result.current.createProject({ name: "billing", description: "" }),
      ).toEqual({
        ok: false,
        error: "A project with this name already exists.",
      });
    });
  });

  it("updates, deletes, and previews a duplicate name", () => {
    const { result } = renderHook(() => useProjects());

    act(() => {
      result.current.createProject({ name: "Billing", description: "" });
    });
    const id = result.current.items[0]!.id;

    act(() => {
      expect(
        result.current.updateProject(id, { name: "Ledger", description: "AR" }),
      ).toEqual({ ok: true });
    });
    expect(result.current.items[0]?.name).toBe("Ledger");

    expect(result.current.buildDuplicateInput(result.current.items[0]!)).toEqual({
      name: "Ledger copy",
      description: "AR",
    });

    act(() => {
      expect(
        result.current.updateProject("missing", { name: "X", description: "" }),
      ).toEqual({ ok: false, error: "Project not found." });
    });

    act(() => {
      expect(result.current.deleteProject(id)).toBe(true);
    });
    expect(result.current.items).toEqual([]);
    act(() => {
      expect(result.current.deleteProject(id)).toBe(false);
    });
  });

  it("duplicates a project with a cloned collection tree", () => {
    const { result } = renderHook(() => useProjects());

    act(() => {
      result.current.createProject({ name: "Billing", description: "AR" });
    });
    const source = result.current.items[0]!;

    act(() => {
      expect(
        result.current.addNode(source.id, null, "http", "List invoices"),
      ).toEqual(expect.objectContaining({ ok: true }));
    });

    act(() => {
      expect(
        result.current.duplicateProject(result.current.items[0]!, {
          name: "Billing copy",
          description: "AR",
        }),
      ).toEqual(expect.objectContaining({ ok: true }));
    });

    const copy = result.current.items.find((item) => item.name === "Billing copy");
    expect(copy?.tree).toHaveLength(1);
    expect(copy?.tree[0]?.name).toBe("List invoices");
    expect(copy?.tree[0]?.id).not.toBe(result.current.items[0]?.tree[0]?.id);
  });

  it("moves and reorders collection nodes", () => {
    const { result } = renderHook(() => useProjects());

    act(() => {
      result.current.createProject({ name: "Billing", description: "" });
    });
    const projectId = result.current.items[0]!.id;

    act(() => {
      result.current.addNode(projectId, null, "folder", "Auth");
      result.current.addNode(projectId, null, "http", "Health");
    });
    const folderId = result.current.items[0]!.tree[0]!.id;
    const healthId = result.current.items[0]!.tree[1]!.id;

    act(() => {
      expect(result.current.moveNode(projectId, healthId, folderId)).toEqual(
        expect.objectContaining({ ok: true }),
      );
    });
    const folder = result.current.items[0]!.tree[0];
    expect(folder?.kind === "folder" ? folder.children[0]?.name : "").toBe(
      "Health",
    );

    act(() => {
      expect(result.current.moveNode(projectId, healthId, null, 0)).toEqual(
        expect.objectContaining({ ok: true }),
      );
    });
    expect(result.current.items[0]!.tree.map((node) => node.name)).toEqual([
      "Health",
      "Auth",
    ]);
  });

  it("imports a Postman collection as a new project and into an open project", () => {
    const { result } = renderHook(() => useProjects());
    const parsed = {
      kind: "collection" as const,
      name: "Billing",
      description: "Invoices",
      tree: [
        {
          id: "h1",
          kind: "http" as const,
          name: "Health",
          draft: {
            method: "GET" as const,
            url: "{{baseUrl}}/health",
            params: [],
            headers: [],
            bodyMode: "none" as const,
            body: "",
            urlencoded: [],
            form: [],
            auth: {
              type: "none" as const,
              token: "",
              username: "",
              password: "",
              apiKeyName: "X-API-Key",
              apiKeyValue: "",
              apiKeyIn: "header" as const,
            },
            settings: {
              timeoutMs: 30_000,
              followRedirects: true,
              validateSsl: true,
              sendCookies: true,
            },
          },
        },
      ],
      env: [{ id: "e1", enabled: true, key: "baseUrl", value: "https://api.example.com" }],
    };

    act(() => {
      expect(result.current.importAsNewProject(parsed)).toEqual(
        expect.objectContaining({ ok: true, name: "Billing" }),
      );
    });
    expect(result.current.items[0]?.env[0]?.key).toBe("baseUrl");
    expect(result.current.items[0]?.tree[0]?.name).toBe("Health");

    const id = result.current.items[0]!.id;
    act(() => {
      expect(
        result.current.importIntoProject(id, {
          kind: "environment",
          name: "Staging",
          env: [
            { id: "e2", enabled: true, key: "token", value: "abc" },
            { id: "e3", enabled: false, key: "baseUrl", value: "https://staging.example.com" },
          ],
        }),
      ).toEqual({ ok: true });
    });
    expect(
      result.current.items[0]?.env.find((row) => row.key === "baseUrl")?.value,
    ).toBe("https://staging.example.com");
    act(() => {
      expect(
        result.current.saveProjectEnv(id, [
          {
            id: "e4",
            enabled: true,
            key: "baseUrl",
            value: "https://live.example.com",
          },
        ]),
      ).toEqual({ ok: true });
    });
    expect(result.current.items[0]?.env[0]?.value).toBe(
      "https://live.example.com",
    );
  });
});
