"use client";

import {
  isCollectionFolder,
  type CollectionNode,
} from "@/projects/collection";
import {
  CollectionTreeRow,
  type CollectionTreeActions,
  type CollectionTreeDnd,
} from "./_components/collection-tree-row";

export type { CollectionTreeActions, CollectionTreeDnd };

type CollectionTreeProps = {
  nodes: CollectionNode[];
  selectedId: string | null;
  expandedIds: Set<string>;
  searching: boolean;
  actions: CollectionTreeActions;
  dnd?: CollectionTreeDnd;
  depth?: number;
};

export function CollectionTree({
  nodes,
  selectedId,
  expandedIds,
  searching,
  actions,
  dnd,
  depth = 0,
}: CollectionTreeProps) {
  return (
    <ul
      className="m-0 flex list-none flex-col gap-0.5 p-0"
      role={depth === 0 ? "tree" : "group"}
    >
      {nodes.map((node) => {
        const selected = selectedId === node.id;
        const expanded =
          isCollectionFolder(node) && (searching || expandedIds.has(node.id));
        return (
          <li key={node.id} role="none">
            <CollectionTreeRow
              node={node}
              selected={selected}
              expanded={expanded}
              depth={depth}
              actions={actions}
              dnd={dnd}
            />
            {isCollectionFolder(node) && expanded ? (
              <CollectionTree
                nodes={node.children}
                selectedId={selectedId}
                expandedIds={expandedIds}
                searching={searching}
                actions={actions}
                dnd={dnd}
                depth={depth + 1}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
