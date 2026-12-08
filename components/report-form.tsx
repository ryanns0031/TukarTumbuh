"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
export function ReportForm() {
  const params = useSearchParams();
  const [error, setError] = useState(""); const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget)); const response = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(values) }); const data = await response.json(); if (!response.ok) setError(data.error); else setDone(true); }
  if (done) return <div className="panel"><span className="eyebrow">Terima kasih</span><h3 style={{ marginTop: 8 }}>Laporan diterima admin.</h3><p className="muted">Kami akan meninjaunya sesuai antrean.</p></div>;
  return <form className="panel form-stack" onSubmit={(event) => void submit(event)}><div className="field"><label>Jenis laporan</label><select name="targetType" defaultValue={params.get("targetType") ?? "ITEM"}><option value="ITEM">Barang</option><option value="USER">Pengguna</option></select></div><div className="field"><label>ID target</label><input name="targetId" required defaultValue={params.get("targetId") ?? ""} /></div><div className="field"><label>Alasan</label><textarea name="alasan" required minLength={10} maxLength={1500} placeholder="Jelaskan apa yang perlu ditinjau." /></div>{error && <div className="notice error">{error}</div>}<button className="btn">Kirim laporan</button></form>;
}
