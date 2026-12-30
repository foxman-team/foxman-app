import { normalizeHttpDraft, normalizeSocketDraft } from "@/request/store";
import type { HttpDraft, HttpMethod, SocketDraft } from "@/request/types";
import { createId } from "./types";

export type CollectionFolder = {
  id: string;
  kind: "folder";
  name: string;
  children: CollectionNode[];
};

export type CollectionHttp = {
  id: string;
  kind: "http";
  name: string;
  draft: HttpDraft;
};

export type CollectionSocket = {
  id: string;
  kind: "socket";
  name: string;
  draft: SocketDraft;
};

export type CollectionNode = CollectionFolder | CollectionHttp | CollectionSocket;

export type CollectionRequest = CollectionHttp | CollectionSocket;

export type CollectionKind = CollectionNode["kind"];

export type FolderOption = {
  id: string | null;
  path: string;
};

const NAME_TAKEN = "A sibling with this name already exists.";
const NAME_REQUIRED = "Enter a name.";
const NODE_MISSING = "Item not found.";
const FOLDER_MISSING = "Folder not found.";
const MOVE_INTO_SELF = "A folder cannot move into itself or a child folder.";

export function isCollectionFolder(
  node: CollectionNode,
): node is CollectionFolder {
  return node.kind === "folder";
}

export function isCollectionRequest(
  node: CollectionNode,
): node is CollectionRequest {
  return node.kind === "http" || node.kind === "socket";
}

export function emptyCollectionTree(): CollectionNode[] {
  return [];
}

export function defaultCollectionName(kind: CollectionKind): string {
  if (kind === "folder") return "New folder";
  if (kind === "socket") return "New WebSocket";
  return "New request";
}

export function normalizeCollectionName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed ? trimmed : null;
}

export function siblingNameTaken(
  siblings: CollectionNode[],
  name: string,
  excludeId?: string,
): boolean {
  const needle = name.trim().toLowerCase();
  if (!needle) return false;
  return siblings.some(
    (node) =>
      node.id !== excludeId && node.name.trim().toLowerCase() === needle,
  );
}

export function nextSiblingCopyName(
  siblings: CollectionNode[],
  baseName: string,
): string {
  const root = baseName.trim() || "Untitled";
  const first = `${root} copy`;
  if (!siblingNameTaken(siblings, first)) return first;

  let n = 2;
  while (siblingNameTaken(siblings, `${root} copy ${n}`)) {
    n += 1;
  }
  return `${root} copy ${n}`;
}

export function uniqueDefaultName(
  siblings: CollectionNode[],
  kind: CollectionKind,
): string {
  const base = defaultCollectionName(kind);
  if (!siblingNameTaken(siblings, base)) return base;
  let n = 2;
  while (siblingNameTaken(siblings, `${base} ${n}`)) {
    n += 1;
  }
  return `${base} ${n}`;
}

function normalizeNode(raw: unknown): CollectionNode | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id) return null;
  if (typeof item.name !== "string") return null;
  const name = item.name.trim() || "Untitled";

  if (item.kind === "folder") {
    return {
      id: item.id,
      kind: "folder",
      name,
      children: normalizeCollectionTree(item.children),
    };
  }
  if (item.kind === "http") {
    return {
      id: item.id,
      kind: "http",
      name,
      draft: normalizeHttpDraft(item.draft),
    };
  }
  if (item.kind === "socket") {
    return {
      id: item.id,
      kind: "socket",
      name,
      draft: normalizeSocketDraft(item.draft),
    };
  }
  return null;
}

export function normalizeCollectionTree(raw: unknown): CollectionNode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const nodes: CollectionNode[] = [];
  for (const entry of raw) {
    const node = normalizeNode(entry);
    if (!node || seen.has(node.id)) continue;
    seen.add(node.id);
    nodes.push(node);
  }
  return nodes;
}

export function findNode(
  tree: CollectionNode[],
  id: string,
): CollectionNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    if (isCollectionFolder(node)) {
      const found = findNode(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function findParentId(
  tree: CollectionNode[],
  id: string,
  parentId: string | null = null,
): string | null | undefined {
  for (const node of tree) {
    if (node.id === id) return parentId;
    if (isCollectionFolder(node)) {
      const found = findParentId(node.children, id, node.id);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

export function getSiblings(
  tree: CollectionNode[],
  parentId: string | null,
): CollectionNode[] | null {
  if (parentId === null) return tree;
  const parent = findNode(tree, parentId);
  if (!parent || !isCollectionFolder(parent)) return null;
  return parent.children;
}

function mapTree(
  tree: CollectionNode[],
  visit: (nodes: CollectionNode[]) => CollectionNode[],
): CollectionNode[] {
  return visit(
    tree.map((node) =>
      isCollectionFolder(node)
        ? { ...node, children: mapTree(node.children, visit) }
        : node,
    ),
  );
}

export function cloneCollectionTree(tree: CollectionNode[]): CollectionNode[] {
  return tree.map((node) => {
    if (isCollectionFolder(node)) {
      return {
        ...node,
        id: createId(),
        children: cloneCollectionTree(node.children),
      };
    }
    if (node.kind === "http") {
      return {
        ...node,
        id: createId(),
        draft: structuredClone(node.draft),
      };
    }
    return {
      ...node,
      id: createId(),
      draft: structuredClone(node.draft),
    };
  });
}

export function createCollectionNode(
  kind: CollectionKind,
  name: string,
): CollectionNode {
  const id = createId();
  if (kind === "folder") {
    return { id, kind, name, children: [] };
  }
  if (kind === "socket") {
    return { id, kind, name, draft: normalizeSocketDraft(null) };
  }
  return { id, kind: "http", name, draft: normalizeHttpDraft(null) };
}

export type TreeMutation =
  | { ok: true; tree: CollectionNode[]; id?: string }
  | { ok: false; error: string };

export function addCollectionNode(
  tree: CollectionNode[],
  parentId: string | null,
  kind: CollectionKind,
  name: string,
): TreeMutation {
  const normalized = normalizeCollectionName(name);
  if (!normalized) return { ok: false, error: NAME_REQUIRED };
  const siblings = getSiblings(tree, parentId);
  if (!siblings) return { ok: false, error: FOLDER_MISSING };
  if (siblingNameTaken(siblings, normalized)) {
    return { ok: false, error: NAME_TAKEN };
  }

  const node = createCollectionNode(kind, normalized);
  if (parentId === null) {
    return { ok: true, tree: [...tree, node], id: node.id };
  }

  return {
    ok: true,
    tree: mapTree(tree, (nodes) =>
      nodes.map((item) =>
        item.id === parentId && isCollectionFolder(item)
          ? { ...item, children: [...item.children, node] }
          : item,
      ),
    ),
    id: node.id,
  };
}

export function addExistingNode(
  tree: CollectionNode[],
  parentId: string | null,
  node: CollectionNode,
): TreeMutation {
  const siblings = getSiblings(tree, parentId);
  if (!siblings) return { ok: false, error: FOLDER_MISSING };
  if (siblingNameTaken(siblings, node.name)) {
    return { ok: false, error: NAME_TAKEN };
  }
  if (parentId === null) {
    return { ok: true, tree: [...tree, node], id: node.id };
  }
  return {
    ok: true,
    tree: mapTree(tree, (nodes) =>
      nodes.map((item) =>
        item.id === parentId && isCollectionFolder(item)
          ? { ...item, children: [...item.children, node] }
          : item,
      ),
    ),
    id: node.id,
  };
}

export function renameCollectionNode(
  tree: CollectionNode[],
  id: string,
  name: string,
): TreeMutation {
  const normalized = normalizeCollectionName(name);
  if (!normalized) return { ok: false, error: NAME_REQUIRED };
  const node = findNode(tree, id);
  if (!node) return { ok: false, error: NODE_MISSING };
  const parentId = findParentId(tree, id) ?? null;
  const siblings = getSiblings(tree, parentId);
  if (!siblings) return { ok: false, error: FOLDER_MISSING };
  if (siblingNameTaken(siblings, normalized, id)) {
    return { ok: false, error: NAME_TAKEN };
  }

  return {
    ok: true,
    tree: mapTree(tree, (nodes) =>
      nodes.map((item) =>
        item.id === id ? { ...item, name: normalized } : item,
      ),
    ),
    id,
  };
}

export function deleteCollectionNode(
  tree: CollectionNode[],
  id: string,
): TreeMutation {
  if (!findNode(tree, id)) return { ok: false, error: NODE_MISSING };
  return {
    ok: true,
    tree: mapTree(tree, (nodes) => nodes.filter((item) => item.id !== id)),
    id,
  };
}

function cloneNodeForCopy(node: CollectionNode, name: string): CollectionNode {
  if (isCollectionFolder(node)) {
    return {
      id: createId(),
      kind: "folder",
      name,
      children: cloneCollectionTree(node.children),
    };
  }
  if (node.kind === "http") {
    return {
      ...node,
      id: createId(),
      name,
      draft: structuredClone(node.draft),
    };
  }
  return {
    ...node,
    id: createId(),
    name,
    draft: structuredClone(node.draft),
  };
}

export function duplicateCollectionNode(
  tree: CollectionNode[],
  id: string,
): TreeMutation {
  const node = findNode(tree, id);
  if (!node) return { ok: false, error: NODE_MISSING };
  const parentId = findParentId(tree, id) ?? null;
  const siblings = getSiblings(tree, parentId);
  if (!siblings) return { ok: false, error: FOLDER_MISSING };
  const copy = cloneNodeForCopy(node, nextSiblingCopyName(siblings, node.name));
  const index = siblings.findIndex((item) => item.id === id);

  function insert(nodes: CollectionNode[]): CollectionNode[] {
    const next = [...nodes];
    next.splice(index + 1, 0, copy);
    return next;
  }

  if (parentId === null) {
    return { ok: true, tree: insert(tree), id: copy.id };
  }

  return {
    ok: true,
    tree: mapTree(tree, (nodes) =>
      nodes.map((item) =>
        item.id === parentId && isCollectionFolder(item)
          ? { ...item, children: insert(item.children) }
          : item,
      ),
    ),
    id: copy.id,
  };
}

function containsId(node: CollectionNode, id: string): boolean {
  if (node.id === id) return true;
  if (!isCollectionFolder(node)) return false;
  return node.children.some((child) => containsId(child, id));
}

function writeSiblings(
  tree: CollectionNode[],
  parentId: string | null,
  siblings: CollectionNode[],
): CollectionNode[] {
  if (parentId === null) return siblings;
  return mapTree(tree, (nodes) =>
    nodes.map((item) =>
      item.id === parentId && isCollectionFolder(item)
        ? { ...item, children: siblings }
        : item,
    ),
  );
}

function clampIndex(index: number, length: number): number {
  if (index < 0) return 0;
  if (index > length) return length;
  return index;
}

/**
 * Move a node to `destParentId`. When `destIndex` is omitted, a same-parent
 * move is a no-op and a cross-parent move appends. When `destIndex` is set,
 * it is the insertion index in the destination sibling list *before* the
 * node is removed.
 */
export function relocateCollectionNode(
  tree: CollectionNode[],
  id: string,
  destParentId: string | null,
  destIndex?: number,
): TreeMutation {
  const node = findNode(tree, id);
  if (!node) return { ok: false, error: NODE_MISSING };
  const currentParent = findParentId(tree, id);
  if (currentParent === undefined) return { ok: false, error: NODE_MISSING };

  if (destParentId === id) return { ok: false, error: MOVE_INTO_SELF };
  if (
    destParentId &&
    isCollectionFolder(node) &&
    containsId(node, destParentId)
  ) {
    return { ok: false, error: MOVE_INTO_SELF };
  }

  const destSiblings = getSiblings(tree, destParentId);
  if (!destSiblings) return { ok: false, error: FOLDER_MISSING };

  const currentSiblings = getSiblings(tree, currentParent);
  if (!currentSiblings) return { ok: false, error: FOLDER_MISSING };
  const fromIndex = currentSiblings.findIndex((item) => item.id === id);
  if (fromIndex < 0) return { ok: false, error: NODE_MISSING };

  const sameParent = currentParent === destParentId;
  if (sameParent && destIndex === undefined) {
    return { ok: true, tree, id };
  }
  if (!sameParent && siblingNameTaken(destSiblings, node.name)) {
    return { ok: false, error: NAME_TAKEN };
  }

  if (sameParent) {
    const target = clampIndex(destIndex ?? fromIndex, currentSiblings.length);
    const without = currentSiblings.filter((item) => item.id !== id);
    let adjusted = target;
    if (fromIndex < target) adjusted = target - 1;
    adjusted = clampIndex(adjusted, without.length);
    if (adjusted === fromIndex) return { ok: true, tree, id };
    const next = [...without];
    next.splice(adjusted, 0, node);
    return { ok: true, tree: writeSiblings(tree, currentParent, next), id };
  }

  const removed = deleteCollectionNode(tree, id);
  if (!removed.ok) return removed;
  const siblingsAfter = getSiblings(removed.tree, destParentId);
  if (!siblingsAfter) return { ok: false, error: FOLDER_MISSING };
  const insertAt = clampIndex(
    destIndex ?? siblingsAfter.length,
    siblingsAfter.length,
  );
  const next = [...siblingsAfter];
  next.splice(insertAt, 0, node);
  return {
    ok: true,
    tree: writeSiblings(removed.tree, destParentId, next),
    id,
  };
}

export function collectionMoveError(
  tree: CollectionNode[],
  id: string,
  destParentId: string | null,
  destIndex?: number,
): string | null {
  const result = relocateCollectionNode(tree, id, destParentId, destIndex);
  return result.ok ? null : result.error;
}

export function moveCollectionNode(
  tree: CollectionNode[],
  id: string,
  destParentId: string | null,
): TreeMutation {
  return relocateCollectionNode(tree, id, destParentId);
}

export function updateRequestDraft(
  tree: CollectionNode[],
  id: string,
  draft: HttpDraft | SocketDraft,
): TreeMutation {
  const node = findNode(tree, id);
  if (!node || !isCollectionRequest(node)) {
    return { ok: false, error: NODE_MISSING };
  }
  if (node.kind === "http") {
    const next = normalizeHttpDraft(draft);
    return {
      ok: true,
      tree: mapTree(tree, (nodes) =>
        nodes.map((item) =>
          item.id === id && item.kind === "http"
            ? { ...item, draft: next }
            : item,
        ),
      ),
      id,
    };
  }
  const next = normalizeSocketDraft(draft);
  return {
    ok: true,
    tree: mapTree(tree, (nodes) =>
      nodes.map((item) =>
        item.id === id && item.kind === "socket"
          ? { ...item, draft: next }
          : item,
      ),
    ),
    id,
  };
}

export function listFolderOptions(
  tree: CollectionNode[],
  options?: { excludeId?: string; includeRoot?: boolean },
): FolderOption[] {
  const includeRoot = options?.includeRoot !== false;
  const excludeId = options?.excludeId;
  const result: FolderOption[] = includeRoot
    ? [{ id: null, path: "Project root" }]
    : [];

  function walk(nodes: CollectionNode[], prefix: string, blocked: boolean) {
    for (const node of nodes) {
      if (!isCollectionFolder(node)) continue;
      const nextBlocked = blocked || node.id === excludeId;
      const path = prefix ? `${prefix} / ${node.name}` : node.name;
      if (!nextBlocked) {
        result.push({ id: node.id, path });
      }
      walk(node.children, path, nextBlocked);
    }
  }

  walk(tree, "", false);
  return result;
}

function nodeMatchesSearch(node: CollectionNode, needle: string): boolean {
  if (node.name.toLowerCase().includes(needle)) return true;
  if (node.kind === "http") {
    return (
      node.draft.method.toLowerCase().includes(needle) ||
      node.draft.url.toLowerCase().includes(needle)
    );
  }
  if (node.kind === "socket") {
    return node.draft.url.toLowerCase().includes(needle);
  }
  return false;
}

export function filterCollectionTree(
  tree: CollectionNode[],
  query: string,
): CollectionNode[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return tree;

  function filterNodes(nodes: CollectionNode[]): CollectionNode[] {
    const next: CollectionNode[] = [];
    for (const node of nodes) {
      if (isCollectionFolder(node)) {
        const children = filterNodes(node.children);
        if (children.length > 0 || nodeMatchesSearch(node, needle)) {
          next.push({ ...node, children });
        }
      } else if (nodeMatchesSearch(node, needle)) {
        next.push(node);
      }
    }
    return next;
  }

  return filterNodes(tree);
}

export function collectFolderIds(tree: CollectionNode[]): string[] {
  const ids: string[] = [];
  for (const node of tree) {
    if (!isCollectionFolder(node)) continue;
    ids.push(node.id);
    ids.push(...collectFolderIds(node.children));
  }
  return ids;
}

export function ancestorFolderIds(
  tree: CollectionNode[],
  id: string,
): string[] {
  const parentId = findParentId(tree, id);
  if (!parentId) return [];
  return [...ancestorFolderIds(tree, parentId), parentId];
}

/** Root-to-node path including the node itself. Empty when `id` is missing. */
export function collectionPath(
  tree: CollectionNode[],
  id: string | null,
): CollectionNode[] {
  if (!id) return [];
  const node = findNode(tree, id);
  if (!node) return [];
  const parentId = findParentId(tree, id);
  if (!parentId) return [node];
  return [...collectionPath(tree, parentId), node];
}

export function firstRequestId(tree: CollectionNode[]): string | null {
  for (const node of tree) {
    if (isCollectionRequest(node)) return node.id;
    if (isCollectionFolder(node)) {
      const nested = firstRequestId(node.children);
      if (nested) return nested;
    }
  }
  return null;
}

export function httpMethodOf(node: CollectionNode): HttpMethod | null {
  return node.kind === "http" ? node.draft.method : null;
}

export function requestUrlOf(node: CollectionNode): string {
  if (node.kind === "http" || node.kind === "socket") return node.draft.url;
  return "";
}
