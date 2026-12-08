"use client";

import { useEffect, useMemo, useState } from "react";

type Region = { id: string; nama: string; tingkat: string; parentId: string | null; children: Region[] };
type RegionTreeNode = { value: Omit<Region, "children">; children: RegionTreeNode[] };
type Names = { provinsi?: string; kota?: string; kecamatan?: string; kelurahan?: string };
const fields = ["provinsi", "kota", "kecamatan", "kelurahan"] as const;
const EMPTY_NAMES: Names = {};
function findRegion(node: Region | null, id: string): Region | null {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) { const found = findRegion(child, id); if (found) return found; }
  return null;
}
function normalizeRegion(node: RegionTreeNode | null): Region | null {
  return node ? { ...node.value, children: (node.children ?? []).map((child) => normalizeRegion(child)!).filter(Boolean) } : null;
}

export function LocationFields({ initial = EMPTY_NAMES, includeKelurahan = true }: { initial?: Names; includeKelurahan?: boolean }) {
  const [root, setRoot] = useState<Region | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>(["", "", "", ""]);
  const [manual, setManual] = useState<boolean[]>([false, false, false, false]);
  const visibleFields = includeKelurahan ? fields : fields.slice(0, 3);
  const initialKey = fields.map((field) => initial[field] ?? "").join("\u0000");
  useEffect(() => { fetch("/api/regions").then((response) => response.json()).then((data) => { const region = normalizeRegion(data.wilayah as RegionTreeNode | null); setRoot(region); if (!region) { setManual([true, true, true, true]); return; }
    if (!fields.some((field) => initial[field])) return;
    const names = fields.map((field) => initial[field] ?? ""); const nextIds: string[] = []; const nextManual = [false, false, false, false]; let parent: Region | null = region;
    for (let index = 0; index < fields.length; index++) {
      const options: Region[] = index === 0 ? (region.tingkat === "PROVINSI" ? [region] : region.children ?? []) : (parent?.children ?? []);
      const match: Region | undefined = options.find((entry: Region) => entry.nama.toLocaleLowerCase("id-ID") === names[index].toLocaleLowerCase("id-ID"));
      if (!match) { nextIds.push("__other__"); nextManual[index] = true; parent = null; for (let next = index + 1; next < fields.length; next++) { nextIds.push("__other__"); nextManual[next] = true; } break; }
      nextIds.push(match.id); parent = match;
    }
    setIds(nextIds); setValues(names); setManual(nextManual);
  }).catch(() => { setManual([true, true, true, true]); }); }, [initialKey]);
  const regionOptions = useMemo(() => fields.map((_, index) => {
    if (!root) return [];
    if (index === 0) return root.tingkat === "PROVINSI" ? [root] : root.children ?? [];
    const parentId = ids[index - 1];
    const parent = parentId && parentId !== "__other__" ? findRegion(root, parentId) : null;
    return parent?.children ?? [];
  }), [root, ids]);
  function select(index: number, value: string) {
    const prefixIds = ids.slice(0, index); const prefixValues = values.slice(0, index); const prefixManual = manual.slice(0, index);
    if (value === "__other__") {
      setIds([...prefixIds, ...Array(fields.length - index).fill("__other__")]);
      setValues([...prefixValues, ...Array(fields.length - index).fill("")]);
      setManual([...prefixManual, ...Array(fields.length - index).fill(true)]);
      return;
    }
    const region = regionOptions[index].find((entry) => entry.id === value);
    setIds([...prefixIds, ...(region ? [region.id] : [])]);
    setValues([...prefixValues, ...(region ? [region.nama] : [])]);
    setManual([...prefixManual, ...(region ? [false] : [])]);
    for (let next = index + 1; next < fields.length; next++) {
      setIds((old) => { const result = old.slice(0, index + 1); for (let i = index + 1; i < fields.length; i++) result.push(""); return result; });
      setValues((old) => [...old.slice(0, index + 1), ...Array(fields.length - index - 1).fill("")]);
      setManual((old) => [...old.slice(0, index + 1), ...Array(fields.length - index - 1).fill(false)]);
      break;
    }
  }
  function typeManual(index: number, value: string) {
    setValues((old) => [...old.slice(0, index), value, ...old.slice(index + 1)]);
  }
  return <div className="form-grid">{visibleFields.map((field, index) => {
    const manualEntry = manual[index] || (index > 0 && ids[index - 1] === "__other__");
    const options = regionOptions[index];
    return <div className="field" key={field}><label htmlFor={`lokasi-${field}`}>{field === "kota" ? "Kota/kabupaten" : field[0].toUpperCase() + field.slice(1)}</label>
      <select id={`lokasi-${field}`} className="control" value={manualEntry ? "__other__" : ids[index] ?? ""} required onChange={(event) => select(index, event.target.value)}>
        <option value="" disabled>Pilih {field === "kota" ? "kota/kabupaten" : field}</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.nama}</option>)}
        <option value="__other__">Wilayah lain / isi manual</option>
      </select>
      {manualEntry && <input aria-label={`${field} manual`} value={values[index] ?? ""} onChange={(event) => typeManual(index, event.target.value)} placeholder={`Tulis ${field}`} required maxLength={80} />}
      <input type="hidden" name={field} value={values[index] ?? ""} />
      {field === "kecamatan" && <input type="hidden" name="kecamatanId" value={ids[index] && ids[index] !== "__other__" ? ids[index] : ""} />}
    </div>;
  })}</div>;
}
