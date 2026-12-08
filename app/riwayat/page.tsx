"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
export default function HistoryPage() {
  type Row = { id: string; status: string; requesterId: string; ownerId: string; targetItem: { nama: string }; requester: { id: string; nama: string }; owner: { id: string; nama: string } };
  const [rows, setRows] = useState<Row[]>([]); const [userId, setUserId] = useState(""); const [error, setError] = useState("");
  useEffect(() => { Promise.all([fetch("/api/exchanges/history").then((r) => r.json()), fetch("/api/auth/me").then((r) => r.json())]).then(([history, me]) => { if (history.exchanges) setRows(history.exchanges); else setError(history.error ?? "Riwayat belum dapat dimuat."); setUserId(me.user?.id ?? ""); }).catch(() => setError("Riwayat belum dapat dimuat.")); }, []);
  return <div className="container section"><div className="page-heading"><span className="eyebrow">Arsip pertukaran</span><h1 style={{ fontSize: "clamp(2.5rem,6vw,4.7rem)" }}>Yang sudah berpindah.</h1><p>Riwayat pertukaran yang selesai, ditolak, atau dibatalkan.</p></div>{error ? <div className="notice error">{error}</div> : rows.length ? <div className="list-stack">{rows.map((row) => <Link className="panel row-card" href={`/pertukaran/${row.id}`} key={row.id}><div><span className="status-stamp">{row.status.replaceAll("_", " ")}</span><h3 style={{ marginTop: 9 }}>{row.targetItem.nama}</h3><p className="small muted">Bertukar dengan {row.requesterId === userId ? row.owner.nama : row.requester.nama}</p></div><span className="text-link">Lihat detail →</span></Link>)}</div> : <div className="empty">Belum ada riwayat pertukaran.</div>}</div>;
}
