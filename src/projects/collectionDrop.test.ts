import { describe, expect, it } from "vitest";
import { DEFAULT_HTTP_DRAFT } from "@/request/store";
import {
  findNode,
  isCollectionFolder,
  type CollectionNode,
} from "./collection";
import {
  applyCollectionDrop,
  collectionDropWouldChange,
  destParentFromCollectionDropAttr,
  resolveCollectionDropInto,
  resolveCollectionDropOnCrumb,
  resolveCollectionDropOnNode,
  resolveCollectionDropOnRoot,
  ratioYFromPointer,
  rowPlacementFromRatio,
} from "./collectionDrop";

function folder(
  id: string,
  name: string,
  children: CollectionNode[] = [],
): CollectionNode {
  return { id, kind: "folder", name, children };
}

function http(id: string, name: string): CollectionNode {
  return {
    id,
    kind: "http",
    name,
    draft: { ...DEFAULT_HTTP_DRAFT, url: "https://example.com" },
  };
}

const tree: CollectionNode[] = [
  folder("f1", "Auth", [
    http("h1", "Login"),
    folder("f2", "Tokens", [http("h2", "Refresh")]),
  ]),
  http("h3", "Health"),
  folder("f3", "Billing"),
];

describe("collection drop helpers", () => {
  it("maps pointer position to before, into, or after", () => {
    expect(rowPlacementFromRatio("folder", 0.1)).toBe("before");
    expect(rowPlacementFromRatio("folder", 0.5)).toBe("into");
    expect(rowPlacementFromRatio("folder", 0.9)).toBe("after");
    expect(rowPlacementFromRatio("http", 0.2)).toBe("before");
    expect(rowPlacementFromRatio("socket", 0.8)).toBe("after");
    expect(rowPlacementFromRatio("folder", -1)).toBe("before");
    expect(rowPlacementFromRatio("folder", 2)).toBe("after");
    expect(ratioYFromPointer(16, { top: 0, height: 32 })).toBe(0.5);
    expect(ratioYFromPointer(10, { top: 0, height: 0 })).toBe(0.5);
  });

  it("parses breadcrumb and root drop attributes", () => {
    expect(destParentFromCollectionDropAttr("root")).toBeNull();
    expect(destParentFromCollectionDropAttr("f1")).toBe("f1");
    expect(destParentFromCollectionDropAttr(undefined)).toBeUndefined();
    expect(destParentFromCollectionDropAttr("")).toBeUndefined();
  });

  it("nests a request into a folder and moves it back to root", () => {
    const into = resolveCollectionDropOnNode(tree, "h3", "f1", "into");
    expect(into).toMatchObject({
      ok: true,
      destParentId: "f1",
      hint: { type: "into", folderId: "f1" },
    });
    if (!into.ok) return;
    const nested = applyCollectionDrop(tree, "h3", into);
    expect(nested.ok).toBe(true);
    if (!nested.ok) return;
    const auth = findNode(nested.tree, "f1");
    expect(
      auth && isCollectionFolder(auth)
        ? auth.children.map((node) => node.id)
        : [],
    ).toEqual(["h1", "f2", "h3"]);

    const toRoot = resolveCollectionDropOnRoot(nested.tree, "h3");
    expect(toRoot.ok).toBe(true);
    if (!toRoot.ok) return;
    const rooted = applyCollectionDrop(nested.tree, "h3", toRoot);
    expect(rooted.ok).toBe(true);
    if (!rooted.ok) return;
    expect(rooted.tree.map((node) => node.id)).toEqual(["f1", "f3", "h3"]);
  });

  it("reorders among siblings from before/after placements", () => {
    const beforeAuth = resolveCollectionDropOnNode(tree, "h3", "f1", "before");
    expect(beforeAuth.ok).toBe(true);
    if (!beforeAuth.ok) return;
    const moved = applyCollectionDrop(tree, "h3", beforeAuth);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.tree.map((node) => node.id)).toEqual(["h3", "f1", "f3"]);

    const nestedAfter = resolveCollectionDropOnNode(tree, "h1", "f2", "after");
    expect(nestedAfter.ok).toBe(true);
    if (!nestedAfter.ok) return;
    const nestedMoved = applyCollectionDrop(tree, "h1", nestedAfter);
    expect(nestedMoved.ok).toBe(true);
    if (!nestedMoved.ok) return;
    const auth = findNode(nestedMoved.tree, "f1");
    expect(
      auth && isCollectionFolder(auth)
        ? auth.children.map((node) => node.id)
        : [],
    ).toEqual(["f2", "h1"]);
  });

  it("treats request into-drops as after, and crumbs as folder or root targets", () => {
    const onRequest = resolveCollectionDropOnNode(tree, "f3", "h3", "into");
    expect(onRequest).toMatchObject({
      ok: true,
      destParentId: null,
      destIndex: 2,
    });

    const crumbFolder = resolveCollectionDropOnCrumb(tree, "h3", "f1");
    expect(crumbFolder).toMatchObject({ ok: true, destParentId: "f1" });

    const crumbRoot = resolveCollectionDropOnCrumb(
      [folder("f1", "Auth", [http("h1", "Login")])],
      "h1",
      "root",
    );
    expect(crumbRoot).toMatchObject({ ok: true, destParentId: null });

    expect(resolveCollectionDropOnCrumb(tree, "h3", "h1")).toEqual({
      ok: false,
      error: "Folder not found.",
    });
    expect(resolveCollectionDropOnCrumb(tree, "h3", "")).toEqual({
      ok: false,
      error: "Folder not found.",
    });
  });

  it("rejects dropping a folder into itself or a descendant", () => {
    expect(resolveCollectionDropOnNode(tree, "f1", "f1", "into")).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
    expect(resolveCollectionDropOnNode(tree, "f1", "f2", "into")).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
    expect(resolveCollectionDropOnNode(tree, "f1", "h2", "after")).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
    expect(
      resolveCollectionDropInto(tree, "f1", "f2", {
        type: "into",
        folderId: "f2",
      }),
    ).toEqual({
      ok: false,
      error: "A folder cannot move into itself or a child folder.",
    });
    expect(resolveCollectionDropOnNode(tree, "h3", "missing", "into")).toEqual({
      ok: false,
      error: "Item not found.",
    });
  });

  it("rejects sibling name collisions and reports no-op drops", () => {
    const clash: CollectionNode[] = [
      folder("f1", "Auth", [http("h1", "Health")]),
      http("h2", "health"),
    ];
    expect(
      resolveCollectionDropInto(clash, "h2", "f1", {
        type: "into",
        folderId: "f1",
      }),
    ).toEqual({
      ok: false,
      error: "A sibling with this name already exists.",
    });

    const alreadyInside = resolveCollectionDropOnNode(tree, "h1", "f1", "into");
    expect(alreadyInside.ok).toBe(true);
    if (!alreadyInside.ok) return;
    expect(collectionDropWouldChange(tree, "h1", alreadyInside)).toBe(false);

    const reorder = resolveCollectionDropOnNode(tree, "h3", "f1", "before");
    expect(reorder.ok).toBe(true);
    if (!reorder.ok) return;
    expect(collectionDropWouldChange(tree, "h3", reorder)).toBe(true);
    expect(
      collectionDropWouldChange(tree, "f1", {
        ok: true,
        destParentId: "f2",
        hint: { type: "into", folderId: "f2" },
      }),
    ).toBe(false);
    expect(resolveCollectionDropOnRoot(tree, "missing")).toEqual({
      ok: false,
      error: "Item not found.",
    });
    expect(resolveCollectionDropOnNode(tree, "h3", "h1", "after").ok).toBe(true);
  });
});
