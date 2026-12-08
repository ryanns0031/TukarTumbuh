import { Tree, TreeNode, traverseTree } from "@/lib/dataStructures/tree";
import { db } from "@/lib/prisma";

export type CategoryRow = { id: string; parentId: string | null; nama: string };

export function buildCategoryTree(rows: CategoryRow[]) {
  const byId = new Map<string, TreeNode<CategoryRow>>();
  for (const row of rows) byId.set(row.id, new TreeNode(row));
  const tree = new Tree<CategoryRow>();
  const roots: TreeNode<CategoryRow>[] = [];
  for (const row of rows) {
    const node = byId.get(row.id)!;
    const parent = row.parentId ? byId.get(row.parentId) : undefined;
    if (parent) parent.children.push(node); else roots.push(node);
  }
  if (roots.length === 1) tree.root = roots[0];
  if (roots.length > 1) {
    tree.root = new TreeNode({ id: "__roots__", parentId: null, nama: "Semua kategori" });
    tree.root.children.push(...roots);
  }
  return tree;
}

export function categoryDescendantIds(tree: Tree<CategoryRow>, categoryId: string) {
  const found = tree.search((row) => row.id === categoryId);
  const ids: string[] = [];
  traverseTree(found, (row) => ids.push(row.id));
  return ids;
}

export async function categoryTree() {
  const rows = await db().category.findMany({ orderBy: { nama: "asc" }, select: { id: true, parentId: true, nama: true } });
  return buildCategoryTree(rows);
}
