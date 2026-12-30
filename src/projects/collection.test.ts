import { describe, expect, it } from "vitest";
import { DEFAULT_HTTP_DRAFT } from "@/request/store";
import {
  addCollectionNode,
  ancestorFolderIds,
  cloneCollectionTree,
  collectionPath,
  deleteCollectionNode,
  duplicateCollectionNode,
  filterCollectionTree,
  findNode,
  isCollectionFolder,
  listFolderOptions,
  moveCollectionNode,
  relocateCollectionNode,
  nextSiblingCopyName,
  normalizeCollectionTree,
  renameCollectionNode,
  siblingNameTaken,
  uniqueDefaultName,
  collectionMoveError,
  updateRequestDraft,
  type CollectionNode,
} from "./collection";

function folder(
  id: string,
  name: string,
  children: CollectionNode[] = [],
): CollectionNode {
  return { id, kind: "folder", name, children };
}

function http(id: string, name: string, url = "https://example.com"): CollectionNode {
  return {
    id,
    kind: "http",
    name,
    draft: { ...DEFAULT_HTTP_DRAFT, url, method: "GET" },
  };
}

describe("collection tree", () => {
  it("normalizes a missing or malformed tree", () => {
    expect(normalizeCollectionTree(undefined)).toEqual([]);
    expect(normalizeCollectionTree("nope")).toEqual([]);
    const tree = normalizeCollectionTree([
      { id: "f1", kind: "folder", name: "Auth", children: [{ id: 2 }] },
      { id: "h1", kind: "http", name: "List" },
      { id: "h1", kind: "http", name: "Dup id" },
      { id: "s1", kind: "socket", name: "Live", draft: { url: "wss://echo" } },
      null,
    ]);
    expect(tree).toHaveLength(3);
    expect(tree[0]).toMatchObject({ id: "f1", kind: "folder", children: [] });
    expect(tree[1]?.kind).toBe("http");
    if (tree[1]?.kind === "http") {
      expect(tree[1].draft.method).toBe("GET");
    }
    if (tree[2]?.kind === "socket") {
      expect(tree[2].draft.url).toBe("wss://echo");
    }
  });

  it("adds, renames, and rejects sibling name collisions", () => {
    let tree: CollectionNode[] = [];
    const added = addCollectionNode(tree, null, "folder", "Auth");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    tree = added.tree;

    const nested = addCollectionNode(tree, added.id!, "http", "Login");
    expect(nested.ok).toBe(true);
    if (!nested.ok) return;
    tree = nested.tree;

    expect(addCollectionNode(tree, added.id!, "socket", "login")).toEqual({
      ok: false,
      error: "A sibling with this name already exists.",
    });
    expect(addCollectionNode(tree, null, "http", "  ")).toEqual({
      ok: false,
      error: "Enter a name.",
    });

    const renamed = renameCollectionNode(tree, nested.id!, "Sign in");
    expect(renamed.ok).toBe(true);
    if (!renamed.ok) return;
    tree = renamed.tree;
    expect(findNode(tree, nested.id!)?.name).toBe("Sign in");
  });

  it("duplicates with a copy suffix and new ids", () => {
    const added = addCollectionNode([], null, "http", "List users");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const copy = duplicateCollectionNode(added.tree, added.id!);
    expect(copy.ok).toBe(true);
    if (!copy.ok) return;
    expect(copy.tree.map((node) => node.name)).toEqual([
      "List users",
      "List users copy",
    ]);
    expect(copy.id).not.toBe(added.id);
    expect(nextSiblingCopyName(copy.tree, "List users")).toBe(
      "List users copy 2",
    );
  });

  it("moves nodes and refuses moving a folder into itself", () => {
    const rootFolder = addCollectionNode([], null, "folder", "Auth");
    if (!rootFolder.ok) return;
    const child = addCollectionNode(rootFolder.tree, rootFolder.id!, "http", "Login");
    if (!child.ok) return;
    const other = addCollectionNode(child.tree, null, "folder", "Billing");
    if (!other.ok) return;

    const moved = moveCollectionNode(other.tree, child.id!, other.id!);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    const billing = findNode(moved.tree, other.id!);
    expect(billing && isCollectionFolder(billing) ? billing.children[0]?.name : "").toBe(
      "Login",
    );

    expect(moveCollectionNode(moved.tree, rootFolder.id!, rootFolder.id!)).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
  });

  it("reorders siblings and inserts at a destination index", () => {
    const tree: CollectionNode[] = [
      http("h1", "Alpha"),
      http("h2", "Bravo"),
      http("h3", "Charlie"),
    ];

    const toFront = relocateCollectionNode(tree, "h3", null, 0);
    expect(toFront.ok).toBe(true);
    if (!toFront.ok) return;
    expect(toFront.tree.map((node) => node.id)).toEqual(["h3", "h1", "h2"]);

    const afterFirst = relocateCollectionNode(toFront.tree, "h3", null, 2);
    expect(afterFirst.ok).toBe(true);
    if (!afterFirst.ok) return;
    expect(afterFirst.tree.map((node) => node.id)).toEqual(["h1", "h3", "h2"]);

    const noop = relocateCollectionNode(afterFirst.tree, "h3", null, 1);
    expect(noop.ok).toBe(true);
    if (!noop.ok) return;
    expect(noop.tree).toBe(afterFirst.tree);

    const nested: CollectionNode[] = [
      folder("f1", "Auth", [http("h1", "Login"), http("h2", "Logout")]),
      http("h3", "Health"),
    ];
    const intoFolder = relocateCollectionNode(nested, "h3", "f1", 1);
    expect(intoFolder.ok).toBe(true);
    if (!intoFolder.ok) return;
    const auth = findNode(intoFolder.tree, "f1");
    expect(
      auth && isCollectionFolder(auth) ? auth.children.map((node) => node.id) : [],
    ).toEqual(["h1", "h3", "h2"]);
    expect(intoFolder.tree.map((node) => node.id)).toEqual(["f1"]);
  });

  it("rejects invalid relocate targets", () => {
    const tree: CollectionNode[] = [
      folder("f1", "Auth", [folder("f2", "Tokens", [http("h1", "Login")])]),
      http("h2", "Health"),
      folder("f3", "Auth copy"),
    ];

    expect(relocateCollectionNode(tree, "missing", null)).toEqual({
      ok: false,
      error: "Item not found.",
    });
    expect(relocateCollectionNode(tree, "h1", "missing")).toEqual({
      ok: false,
      error: "Folder not found.",
    });
    expect(relocateCollectionNode(tree, "f1", "f2")).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
    expect(relocateCollectionNode(tree, "h2", "f1")).toEqual({
      ok: true,
      tree: expect.anything(),
      id: "h2",
    });
    expect(
      relocateCollectionNode(
        [folder("f1", "Auth", [http("h1", "Health")]), http("h2", "health")],
        "h2",
        "f1",
      ),
    ).toEqual({
      ok: false,
      error: "A sibling with this name already exists.",
    });
    expect(moveCollectionNode(tree, "h1", "f2")).toEqual({
      ok: true,
      tree,
      id: "h1",
    });
    expect(collectionMoveError(tree, "f1", "f2")).toBe(
      "A folder cannot move into itself or a child folder.",
    );
    expect(collectionMoveError(tree, "h1", "f2")).toBeNull();
  });

  it("deletes a node and updates a request draft", () => {
    const added = addCollectionNode([], null, "http", "Ping");
    if (!added.ok) return;
    const saved = updateRequestDraft(added.tree, added.id!, {
      ...DEFAULT_HTTP_DRAFT,
      url: "https://api.example.com/ping",
      method: "POST",
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const node = findNode(saved.tree, added.id!);
    expect(node?.kind === "http" ? node.draft.url : "").toBe(
      "https://api.example.com/ping",
    );

    const removed = deleteCollectionNode(saved.tree, added.id!);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.tree).toEqual([]);
  });

  it("filters by name, method, or URL and lists folders", () => {
    const tree: CollectionNode[] = [
      folder("f1", "Auth", [http("h1", "Login", "https://api.example.com/login")]),
      http("h2", "Health", "https://api.example.com/health"),
    ];
    expect(filterCollectionTree(tree, "login")[0]?.kind).toBe("folder");
    expect(filterCollectionTree(tree, "health")).toHaveLength(1);
    expect(filterCollectionTree(tree, "get").length).toBeGreaterThan(0);
    expect(listFolderOptions(tree).map((item) => item.path)).toEqual([
      "Project root",
      "Auth",
    ]);
    expect(ancestorFolderIds(tree, "h1")).toEqual(["f1"]);
    expect(collectionPath(tree, "h1").map((node) => node.id)).toEqual([
      "f1",
      "h1",
    ]);
    expect(collectionPath(tree, "h2").map((node) => node.name)).toEqual([
      "Health",
    ]);
    expect(collectionPath(tree, null)).toEqual([]);
    expect(collectionPath(tree, "missing")).toEqual([]);
    expect(siblingNameTaken(tree, "auth")).toBe(true);
    expect(uniqueDefaultName(tree, "folder")).toBe("New folder");
    const cloned = cloneCollectionTree(tree);
    expect(cloned[0]?.id).not.toBe("f1");
  });
});
