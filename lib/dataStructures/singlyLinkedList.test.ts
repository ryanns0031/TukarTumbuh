import { describe, expect, it } from "vitest";
import { SinglyLinkedList } from "./singlyLinkedList";

describe("SinglyLinkedList", () => {
  it("handles empty traversal, search and deletion", () => { const list = new SinglyLinkedList<string>(); expect(list.traversal()).toEqual([]); expect(list.search(() => true)).toBeUndefined(); expect(list.delete(() => true)).toBeUndefined(); });
  it("inserts at boundaries, searches, deletes head and tail", () => { const list = new SinglyLinkedList<number>(); expect(list.insert(2)).toBe(true); expect(list.insert(1, 0)).toBe(true); expect(list.insert(3)).toBe(true); expect(list.insert(99, 5)).toBe(false); expect(list.traversal()).toEqual([1, 2, 3]); expect(list.search((value) => value === 2)).toBe(2); expect(list.delete((value) => value === 1)).toBe(1); expect(list.delete((value) => value === 3)).toBe(3); expect(list.traversal()).toEqual([2]); expect(list.size).toBe(1); });
});
