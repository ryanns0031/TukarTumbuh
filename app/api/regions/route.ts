import { NextResponse } from "next/server";
import { Tree, TreeNode, traverseTree } from "@/lib/dataStructures/tree";
import { db } from "@/lib/prisma";

type RegionRow = { id: string; nama: string; tingkat: string; parentId: string | null };
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const rows = await db().region.findMany({ orderBy: [{ tingkat: "asc" }, { nama: "asc" }], select: { id: true, nama: true, tingkat: true, parentId: true } });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const nodes = new Map<string, TreeNode<RegionRow>>();
  rows.forEach((row) => nodes.set(row.id, new TreeNode(row)));
  const tree = new Tree<RegionRow>();
  const roots: TreeNode<RegionRow>[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id)!;
    const parent = row.parentId ? nodes.get(row.parentId) : undefined;
    if (parent) parent.children.push(node); else roots.push(node);
  }
  if (roots.length === 1) tree.root = roots[0];
  if (roots.length > 1) {
    tree.root = new TreeNode({ id: "__wilayah__", nama: "Indonesia", tingkat: "NEGARA", parentId: null });
    tree.root.children.push(...roots);
  }
  const selected = search.get("id");
  const region = selected ? tree.search((value) => value.id === selected) : tree.root;
  const districtIds: string[] = [];
  traverseTree(region, (value) => { if (value.tingkat === "KECAMATAN") districtIds.push(value.id); });
  const itemCounts = districtIds.length ? await db().item.groupBy({ by: ["kecamatanId"], where: { status: "TERSEDIA", kecamatanId: { in: districtIds } }, _count: { id: true } }) : [];
  const countsById = new Map(itemCounts.map((row) => [row.kecamatanId, row._count.id]));
  const kecamatan = rows.filter((row) => row.tingkat === "KECAMATAN").map((row) => {
    const city = row.parentId ? byId.get(row.parentId) : undefined;
    const province = city?.parentId ? byId.get(city.parentId) : undefined;
    return { id: row.id, nama: row.nama, kota: city?.nama ?? null, provinsi: province?.nama ?? null, jumlahBarang: countsById.get(row.id) ?? 0 };
  });
  return NextResponse.json({ wilayah: tree.root, kecamatan, jumlahBarangPerKecamatan: itemCounts, totalBarangWilayah: itemCounts.reduce((sum, row) => sum + row._count.id, 0) });
}
