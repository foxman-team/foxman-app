import {
  collectionMoveError,
  findNode,
  findParentId,
  getSiblings,
  isCollectionFolder,
  relocateCollectionNode,
  type CollectionNode,
  type TreeMutation,
} from "./collection";

export const COLLECTION_DROP_ROOT = "root";
export const COLLECTION_DRAG_TYPE = "application/x-foxman-collection-node";

export type CollectionRowPlacement = "before" | "into" | "after";

export type CollectionDropHint =
  | { type: "root" }
  | { type: "into"; folderId: string }
  | { type: "before"; nodeId: string }
  | { type: "after"; nodeId: string }
  | { type: "crumb"; dropId: string };

export type CollectionDropResolution =
  | {
      ok: true;
      destParentId: string | null;
      destIndex?: number;
      hint: CollectionDropHint;
    }
  | { ok: false; error: string };

export function ratioYFromPointer(
  clientY: number,
  rect: { top: number; height: number },
): number {
  if (rect.height <= 0) return 0.5;
  return (clientY - rect.top) / rect.height;
}

export function rowPlacementFromRatio(
  kind: CollectionNode["kind"],
  ratioY: number,
): CollectionRowPlacement {
  const y = Math.min(1, Math.max(0, ratioY));
  if (kind === "folder") {
    if (y < 0.28) return "before";
    if (y > 0.72) return "after";
    return "into";
  }
  return y < 0.5 ? "before" : "after";
}

/** `root` → project root (`null`). A folder id → that folder. Anything else → missing. */
export function destParentFromCollectionDropAttr(
  value: string | undefined | null,
): string | null | undefined {
  if (!value) return undefined;
  if (value === COLLECTION_DROP_ROOT) return null;
  return value;
}

function siblingInsertIndex(
  tree: CollectionNode[],
  overId: string,
  placement: "before" | "after",
): { destParentId: string | null; destIndex: number } | null {
  const parentId = findParentId(tree, overId);
  if (parentId === undefined) return null;
  const siblings = getSiblings(tree, parentId);
  if (!siblings) return null;
  const overIndex = siblings.findIndex((item) => item.id === overId);
  if (overIndex < 0) return null;
  return {
    destParentId: parentId,
    destIndex: placement === "before" ? overIndex : overIndex + 1,
  };
}

function withResolvedMove(
  tree: CollectionNode[],
  draggedId: string,
  destParentId: string | null,
  destIndex: number | undefined,
  hint: CollectionDropHint,
): CollectionDropResolution {
  const error = collectionMoveError(tree, draggedId, destParentId, destIndex);
  if (error) return { ok: false, error };
  return { ok: true, destParentId, destIndex, hint };
}

export function resolveCollectionDropOnRoot(
  tree: CollectionNode[],
  draggedId: string,
): CollectionDropResolution {
  return withResolvedMove(tree, draggedId, null, tree.length, { type: "root" });
}

export function resolveCollectionDropInto(
  tree: CollectionNode[],
  draggedId: string,
  destParentId: string | null,
  hint: CollectionDropHint,
): CollectionDropResolution {
  return withResolvedMove(tree, draggedId, destParentId, undefined, hint);
}

export function resolveCollectionDropOnCrumb(
  tree: CollectionNode[],
  draggedId: string,
  dropId: string,
): CollectionDropResolution {
  const destParentId = destParentFromCollectionDropAttr(dropId);
  if (destParentId === undefined) {
    return { ok: false, error: "Folder not found." };
  }
  if (destParentId !== null) {
    const folder = findNode(tree, destParentId);
    if (!folder || !isCollectionFolder(folder)) {
      return { ok: false, error: "Folder not found." };
    }
  }
  return resolveCollectionDropInto(tree, draggedId, destParentId, {
    type: "crumb",
    dropId,
  });
}

export function resolveCollectionDropOnNode(
  tree: CollectionNode[],
  draggedId: string,
  overId: string,
  placement: CollectionRowPlacement,
): CollectionDropResolution {
  const over = findNode(tree, overId);
  if (!over) return { ok: false, error: "Item not found." };

  if (placement === "into") {
    if (!isCollectionFolder(over)) {
      return resolveCollectionDropOnNode(tree, draggedId, overId, "after");
    }
    return resolveCollectionDropInto(tree, draggedId, over.id, {
      type: "into",
      folderId: over.id,
    });
  }

  const insert = siblingInsertIndex(tree, overId, placement);
  if (!insert) return { ok: false, error: "Item not found." };
  return withResolvedMove(tree, draggedId, insert.destParentId, insert.destIndex, {
    type: placement,
    nodeId: overId,
  });
}

export function applyCollectionDrop(
  tree: CollectionNode[],
  draggedId: string,
  resolution: Extract<CollectionDropResolution, { ok: true }>,
): TreeMutation {
  return relocateCollectionNode(
    tree,
    draggedId,
    resolution.destParentId,
    resolution.destIndex,
  );
}

export function collectionDropWouldChange(
  tree: CollectionNode[],
  draggedId: string,
  resolution: Extract<CollectionDropResolution, { ok: true }>,
): boolean {
  const result = applyCollectionDrop(tree, draggedId, resolution);
  return result.ok && result.tree !== tree;
}
