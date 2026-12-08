export class TreeNode<T> {
  readonly children: TreeNode<T>[] = [];
  constructor(public value: T) {}
  add(value: T): TreeNode<T> {
    const child = new TreeNode(value);
    this.children.push(child);
    return child;
  }
}

/** N-ary tree for nested categories and province/city/district/village regions. */
export class Tree<T> {
  root: TreeNode<T> | null;
  constructor(root?: T) { this.root = root === undefined ? null : new TreeNode(root); }

  add(parentPredicate: (value: T) => boolean, value: T): TreeNode<T> | null {
    const parent = this.search(parentPredicate);
    return parent ? parent.add(value) : null;
  }
  search(predicate: (value: T) => boolean): TreeNode<T> | null {
    if (!this.root) return null;
    const visit = (node: TreeNode<T>): TreeNode<T> | null => {
      if (predicate(node.value)) return node;
      for (const child of node.children) {
        const match = visit(child);
        if (match) return match;
      }
      return null;
    };
    return visit(this.root);
  }
  traversal(): T[] {
    const values: T[] = [];
    const visit = (node: TreeNode<T>) => { values.push(node.value); node.children.forEach(visit); };
    if (this.root) visit(this.root);
    return values;
  }
}

/** Recursive preorder utility used by nested catalogue and region aggregation. */
export function traverseTree<T>(node: TreeNode<T> | null, visit: (value: T) => void): void {
  if (!node) return;
  visit(node.value);
  for (const child of node.children) traverseTree(child, visit);
}
