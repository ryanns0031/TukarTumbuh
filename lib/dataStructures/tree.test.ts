import { describe, expect, it } from "vitest";
import { Tree, traverseTree } from "./tree";

describe("Tree", () => {
  it("handles an empty tree", () => { const tree = new Tree<string>(); expect(tree.search(() => true)).toBeNull(); expect(tree.traversal()).toEqual([]); expect(tree.add(() => true, "child")).toBeNull(); });
  it("adds and searches nested nodes, including recursive traversal", () => { const tree = new Tree({ id: "id", name: "Indonesia" }); tree.add((value) => value.id === "id", { id: "jkt", name: "Jakarta" }); tree.add((value) => value.id === "jkt", { id: "tebet", name: "Tebet" }); const node = tree.search((value) => value.id === "jkt"); expect(node?.children[0].value.name).toBe("Tebet"); expect(tree.traversal().map((value) => value.id)).toEqual(["id", "jkt", "tebet"]); const visits: string[] = []; traverseTree(node, (value) => visits.push(value.name)); expect(visits).toEqual(["Jakarta", "Tebet"]); });
});
