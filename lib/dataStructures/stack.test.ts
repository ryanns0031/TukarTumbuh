import { describe, expect, it } from "vitest";
import { Stack } from "./stack";

describe("Stack", () => {
  it("handles an empty stack and returns undefined", () => { const stack = new Stack<number>(); expect(stack.isEmpty()).toBe(true); expect(stack.peek()).toBeUndefined(); expect(stack.pop()).toBeUndefined(); });
  it("uses LIFO order and preserves the previous top", () => { const stack = new Stack<string>(); stack.push("status lama"); stack.push("status baru"); expect(stack.peek()).toBe("status baru"); expect(stack.pop()).toBe("status baru"); expect(stack.peek()).toBe("status lama"); expect(stack.isEmpty()).toBe(false); });
});
