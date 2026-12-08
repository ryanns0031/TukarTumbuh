import { performance } from "node:perf_hooks";
import { Graph } from "../lib/dataStructures/graph";

for (const size of [100, 1_000, 5_000, 10_000]) {
  const graph = new Graph<number>();
  for (let node = 0; node < size; node++) graph.addNode(node);
  for (let node = 0; node < size - 1; node++) graph.addEdge(node, node + 1);
  const start = performance.now();
  const reached = graph.bfs(0, size - 1);
  const elapsedMs = performance.now() - start;
  console.log(`${size} simpul, ${size - 1} sisi, BFS mengunjungi ${reached.length} simpul: ${elapsedMs.toFixed(3)} ms`);
}
