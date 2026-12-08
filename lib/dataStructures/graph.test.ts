import { describe, expect, it } from "vitest";
import { Graph } from "./graph";

describe("Graph", () => {
  it("returns no results for empty, missing, or negative radius queries", () => { const graph = new Graph<string>(); expect(graph.bfs("Tebet")).toEqual([]); expect(graph.shortestPath("Tebet", "Menteng")).toBeNull(); graph.addNode("Tebet"); expect(graph.bfs("Tebet", -1)).toEqual([]); });
  it("finds radius neighbors and a shortest path in an undirected graph", () => { const graph = new Graph<string>(); graph.addEdge("Tebet", "Setiabudi"); graph.addEdge("Setiabudi", "Menteng"); graph.addEdge("Tebet", "Kebayoran"); graph.addEdge("Kebayoran", "Menteng"); graph.addNode("Depok"); expect(graph.bfs("Tebet", 1).map(({ node }) => node)).toEqual(["Tebet", "Setiabudi", "Kebayoran"]); expect(graph.shortestPath("Tebet", "Menteng")).toEqual(["Tebet", "Setiabudi", "Menteng"]); expect(graph.shortestPath("Tebet", "Tebet")).toEqual(["Tebet"]); expect(graph.shortestPath("Tebet", "Depok")).toBeNull(); });
});
