import { Graph } from "@/lib/dataStructures/graph";
import { db } from "@/lib/prisma";

export async function localityGraph() {
  const [regions, edges] = await Promise.all([
    db().region.findMany({ where: { tingkat: "KECAMATAN" }, select: { id: true } }),
    db().kecamatanEdge.findMany({ select: { fromId: true, toId: true } }),
  ]);
  const graph = new Graph<string>();
  regions.forEach(({ id }) => graph.addNode(id));
  edges.forEach(({ fromId, toId }) => graph.addEdge(fromId, toId));
  return graph;
}

export async function nearbyDistricts(originId: string, radius: number) {
  return (await localityGraph()).bfs(originId, radius);
}

export async function codRoute(fromId: string, toId: string) {
  return (await localityGraph()).shortestPath(fromId, toId);
}
