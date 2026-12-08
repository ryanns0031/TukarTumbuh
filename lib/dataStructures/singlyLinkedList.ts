export interface ListNode<T> { value: T; next: ListNode<T> | null }

/** Dynamic linked list backing the editable offer list in an exchange request. */
export class SinglyLinkedList<T> {
  private head: ListNode<T> | null = null;
  private tail: ListNode<T> | null = null;
  private count = 0;

  get size(): number { return this.count; }
  insert(value: T, index = this.count): boolean {
    if (index < 0 || index > this.count) return false;
    const node: ListNode<T> = { value, next: null };
    if (index === 0) {
      node.next = this.head;
      this.head = node;
      if (!this.tail) this.tail = node;
    } else if (index === this.count) {
      this.tail!.next = node;
      this.tail = node;
    } else {
      const previous = this.nodeAt(index - 1)!;
      node.next = previous.next;
      previous.next = node;
    }
    this.count++;
    return true;
  }
  delete(predicate: (value: T) => boolean): T | undefined {
    let previous: ListNode<T> | null = null;
    let current = this.head;
    while (current) {
      if (predicate(current.value)) {
        if (previous) previous.next = current.next;
        else this.head = current.next;
        if (this.tail === current) this.tail = previous;
        this.count--;
        return current.value;
      }
      previous = current;
      current = current.next;
    }
    return undefined;
  }
  search(predicate: (value: T) => boolean): T | undefined {
    for (const value of this.traversal()) if (predicate(value)) return value;
    return undefined;
  }
  traversal(): T[] {
    const values: T[] = [];
    let current = this.head;
    while (current) { values.push(current.value); current = current.next; }
    return values;
  }
  private nodeAt(index: number): ListNode<T> | null {
    let current = this.head;
    for (let i = 0; i < index && current; i++) current = current.next;
    return current;
  }
}
