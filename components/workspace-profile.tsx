"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Save, Sprout } from "lucide-react";
import { LocationFields } from "@/components/location-fields";

type Profile = { nama: string; email: string; provinsi: string; kota: string; kecamatan: string; kelurahan: string; nomorKontak?: string };
export function ProfileEditor() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/auth/me").then((response) => response.json()).then((data) => { if (data.user) setProfile({ nama: data.user.nama, email: data.user.email, ...data.profile }); else setError(data.error ?? "Silakan masuk terlebih dahulu."); }).catch(() => setError("Profil belum dapat dimuat.")); }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget)); setBusy(true);
    try { const response = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(values) }); const data = await response.json(); if (!response.ok) setError(data.error); else setMessage("Profil berhasil diperbarui."); }
    catch { setError("Profil belum dapat disimpan. Periksa koneksi lalu coba lagi."); }
    finally { setBusy(false); }
  }
  if (!profile) return <div className="empty">{error || "Memuat profil…"}</div>;
  return <div className="grid grid-2" style={{ alignItems: "start" }}><form className="panel form-stack" onSubmit={(event) => void save(event)}><span className="eyebrow">Identitas dan domisili</span><div className="field"><label>Nama</label><input name="nama" defaultValue={profile.nama} required maxLength={80} /></div><div className="field"><label>Email (tidak dapat diubah)</label><input value={profile.email} readOnly /></div><div className="field"><label>Nomor kontak (opsional)</label><input name="nomorKontak" defaultValue={profile.nomorKontak ?? ""} maxLength={30} /></div><div className="rule" /><p className="small muted">Domisili digunakan untuk pencarian dan hanya ditampilkan kepada peserta pertukaran aktif sebatas kecamatan.</p><LocationFields initial={profile} />{error && <div role="alert" className="notice error">{error}</div>}{message && <div role="status" className="notice">{message}</div>}<button className="btn" disabled={busy}><Save size={16} />{busy ? "Menyimpan…" : "Simpan profil"}</button></form><aside className="panel form-stack"><span className="eyebrow">Privasi lebih terjaga</span><h3>Alamat Anda tetap milik Anda.</h3><p className="muted">Email dan nomor kontak tidak ditampilkan di katalog. Alamat lengkap hanya dibagikan kepada pihak yang terlibat jika metode pengiriman disepakati.</p><div className="rule" /><p className="small muted">Gunakan lokasi pertemuan umum yang aman untuk COD. Platform tidak mengelola pengiriman dan tidak meminta pembayaran.</p></aside></div>;
}

export function ImpactDashboard() {
  const [data, setData] = useState<{ jumlahBarangDigunakanKembali: number; perBulan: { bulan: string; jumlah: number }[]; riwayat: { id: string; nama: string }[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/impact").then(async (response) => { const result = await response.json(); if (response.ok) setData(result); else setError(result.error); }).catch(() => setError("Statistik belum dapat dimuat.")); }, []);
  if (!data) return <div className="empty">{error || "Menghitung dampak…"}</div>;
  const max = Math.max(1, ...data.perBulan.map((entry) => entry.jumlah));
  return <div className="form-stack"><div className="stats-row"><div className="stat"><div className="stat-value">{data.jumlahBarangDigunakanKembali}</div><div className="stat-label">Barang berhasil digunakan kembali</div></div><div className="stat"><div className="stat-value">12</div><div className="stat-label">SDG utama: konsumsi dan produksi bertanggung jawab</div></div><div className="stat"><div className="stat-value">0</div><div className="stat-label">Pembayaran barang melalui platform</div></div></div><section className="panel"><span className="eyebrow">Aktivitas per bulan</span><h3 style={{ marginTop: 8 }}>Setiap pertukaran memperpanjang masa guna.</h3>{data.perBulan.length ? <div className="bar-chart" role="img" aria-label="Grafik jumlah barang yang berhasil ditukar per bulan">{data.perBulan.slice(-8).map((entry) => <div key={entry.bulan} className="bar-column"><strong>{entry.jumlah}</strong><div className="bar" style={{ height: `${Math.max(3, entry.jumlah / max * 150)}px` }} /><span className="bar-label">{entry.bulan}</span></div>)}</div> : <div className="empty" style={{ marginTop: 20 }}>Grafik akan bertambah setelah pertukaran selesai.</div>}<p className="small muted" style={{ marginTop: 18 }}>Data hanya menghitung barang dengan pertukaran berstatus selesai.</p></section><section className="panel"><span className="eyebrow">Riwayat dampak</span><div className="list-stack" style={{ marginTop: 18 }}>{data.riwayat.length ? data.riwayat.map((item) => <div className="row-card" key={item.id}><span><Sprout size={16} style={{ display: "inline", verticalAlign: "-3px", color: "var(--leaf)" }} /> {item.nama}</span><span className="status-stamp">Digunakan kembali</span></div>) : <p className="muted">Belum ada barang yang selesai ditukar.</p>}</div></section></div>;
}

export function NotificationsPanel() {
  const [rows, setRows] = useState<{ id: string; isi: string; jenis: string; sudahDibaca: boolean; createdAt: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => { const response = await fetch("/api/notifications"); const data = await response.json(); if (response.ok) setRows(data.notifications); else setError(data.error); }, []);
  useEffect(() => { void load(); }, [load]);
  async function mark(id?: string) { setBusy(true); setError(""); setMessage(""); try { const response = await fetch("/api/notifications", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { id } : { semua: true }) }); const data = await response.json(); if (!response.ok) setError(data.error ?? "Notifikasi belum dapat diperbarui."); else { setMessage("Notifikasi diperbarui."); await load(); } } catch { setError("Notifikasi belum dapat diperbarui. Coba lagi."); } finally { setBusy(false); } }
  if (error) return <div className="notice error">{error}</div>;
  return <section className="panel"><div className="row-card"><div><span className="eyebrow">Pemberitahuan akun</span><h3 style={{ marginTop: 8 }}>Notifikasi</h3></div><button className="btn btn-outline" disabled={busy || !rows.some((row) => !row.sudahDibaca)} onClick={() => void mark()}>{busy ? "Memperbarui…" : "Tandai semua dibaca"}</button></div>{error && <div role="alert" className="notice error">{error}</div>}{message && <div role="status" className="notice">{message}</div>}<div className="list-stack">{rows.length ? rows.map((row) => <article className="row-card" key={row.id}><div><span className={`status-stamp ${row.sudahDibaca ? "neutral" : "attention"}`}>{row.jenis.replaceAll("_", " ")}</span><p style={{ marginTop: 8 }}>{row.isi}</p><span className="small muted">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.createdAt))}</span></div>{!row.sudahDibaca && <button className="btn btn-quiet" disabled={busy} onClick={() => void mark(row.id)}>{busy ? "Menyimpan…" : "Tandai dibaca"}</button>}</article>) : <div className="empty">Belum ada notifikasi.</div>}</div></section>;
}
