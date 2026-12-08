import { describe, expect, it } from "vitest";
import { Queue } from "./queue";

describe("Queue", () => {
  it("handles an empty queue and counts pending elements", () => { const queue = new Queue<number>(); expect(queue.isEmpty()).toBe(true); expect(queue.size).toBe(0); expect(queue.peek()).toBeUndefined(); expect(queue.dequeue()).toBeUndefined(); });
  it("keeps FIFO order when the backing array is compacted", () => { const queue = new Queue<number>(); for (let i = 0; i < 100; i++) queue.enqueue(i); for (let i = 0; i < 70; i++) expect(queue.dequeue()).toBe(i); expect(queue.peek()).toBe(70); expect(queue.size).toBe(30); for (let i = 70; i < 100; i++) expect(queue.dequeue()).toBe(i); expect(queue.isEmpty()).toBe(true); });
});
