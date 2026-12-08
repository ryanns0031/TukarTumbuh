/** FIFO structure used for oldest-first moderation and report review. */
export class Queue<T> {
  private values: T[] = [];
  private head = 0;

  enqueue(value: T): void { this.values.push(value); }
  dequeue(): T | undefined {
    if (this.isEmpty()) return undefined;
    const value = this.values[this.head++];
    if (this.head > 32 && this.head * 2 >= this.values.length) {
      this.values = this.values.slice(this.head);
      this.head = 0;
    }
    return value;
  }
  peek(): T | undefined { return this.values[this.head]; }
  isEmpty(): boolean { return this.size === 0; }
  get size(): number { return this.values.length - this.head; }
}
