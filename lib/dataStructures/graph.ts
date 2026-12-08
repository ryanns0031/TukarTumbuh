/** Undirected locality graph; breadth-first traversal ranks nearby districts. */
export class Graph<T> {
  private adjacency = new Map<T, Set<T>>();
  addNode(node: T): void { if (!this.adjacency.has(node)) this.adjacency.set(node, new Set()); }
  addEdge(from: T, to: T): void {
    this.addNode(from); this.addNode(to);
    this.adjacency.get(from)!.add(to);
    this.adjacency.get(to)!.add(from);
  }
  neighbors(node: T): T[] { return [...(this.adjacency.get(node) ?? [])]; }
  bfs(start: T, maxSteps = Number.POSITIVE_INFINITY): Array<{ node: T; distance: number }> {
    if (!this.adjacency.has(start) || maxSteps < 0) return [];
    const visited = new Set<T>([start]);
    const queue: Array<{ node: T; distance: number }> = [{ node: start, distance: 0 }];
    const found: Array<{ node: T; distance: number }> = [];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      if (current.distance > maxSteps) continue;
      found.push(current);
      if (current.distance === maxSteps) continue;
      for (const next of this.neighbors(current.node)) {
        if (!visited.has(next)) { visited.add(next); queue.push({ node: next, distance: current.distance + 1 }); }
      }
    }
    return found;
  }
  shortestPath(start: T, end: T): T[] | null {
    if (!this.adjacency.has(start) || !this.adjacency.has(end)) return null;
    if (Object.is(start, end)) return [start];
    const previous = new Map<T, T | null>([[start, null]]);
    const queue: T[] = [start];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      for (const next of this.neighbors(current)) {
        if (previous.has(next)) continue;
        previous.set(next, current);
        if (Object.is(next, end)) {
          const path: T[] = [];
          let parent: T | null = end;
          while (parent !== null) { path.push(parent); parent = previous.get(parent) ?? null; }
          return path.reverse();
        }
        queue.push(next);
      }
    }
    return null;
  }
}
