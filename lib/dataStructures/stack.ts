/** LIFO structure used by the per-user undo/history service. */
export class Stack<T> {
  private values: T[] = [];

  push(value: T): void { this.values.push(value); }
  pop(): T | undefined { return this.values.pop(); }
  peek(): T | undefined { return this.values.at(-1); }
  isEmpty(): boolean { return this.values.length === 0; }
  get size(): number { return this.values.length; }
}
