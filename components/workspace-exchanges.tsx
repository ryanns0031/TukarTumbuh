"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeftRight, ArrowUpRight, Check, MessageCircle, Send, Truck, X } from "lucide-react";
import Image from "next/image";

type RequestRow = { id: string; status: string; createdAt: string; ownerId?: string; requesterId?: string; requester?: { id: string; nama: string }; owner?: { id: string; nama: string }; targetItem: { id: string; nama: string; images?: { path: string }[] }; details: { offeredItem: { id: string; nama: string; images?: { path: string }[] } }[]; reviews?: { reviewerId: string; revieweeId: string; rating: number; ulasan: string }[]; delivery?: { metode: string; pilihanPemohon?: string; pilihanPemilik?: string; lokasiCod?: string; tanggalCod?: string; waktuCod?: string; alamatTujuan?: string; ongkirDisepakati?: number; ekspedisi?: string; nomorResi?: string; buktiPengirimanPath?: string } | null };
type Message = { id: string; isi: string; createdAt: string; sender: { id: string; nama: string } };
const names: Record<string, string> = { MENUNGGU: "Menunggu", DITERIMA: "Diterima", DITOLAK: "Ditolak", NEGOSIASI: "Negosiasi", DIJADWALKAN: "Dijadwalkan", DALAM_PENGIRIMAN: "Dalam pengiriman", MENUNGGU_KONFIRMASI: "Menunggu konfirmasi", SELESAI: "Selesai", DIBATALKAN: "Dibatalkan" };
const progressSteps = ["Pengajuan", "Disepakati", "Atur pertukaran", "Serah terima", "Selesai"];
function RequestProgress({ status }: { status: string }) {
  const terminal = status === "DITOLAK" || status === "DIBATALKAN";
  const active = status === "SELESAI" ? 4 : status === "MENUNGGU" || status === "NEGOSIASI" ? 1 : status === "DITERIMA" ? 2 : 3;
  return <section className={`request-progress${terminal ? " is-terminal" : ""}`} aria-label="Progres pertukaran">
    {terminal ? <p><strong>Pengajuan {status === "DITOLAK" ? "ditolak" : "dibatalkan"}.</strong> Barang yang terlibat dapat ditawarkan kembali.</p> : progressSteps.map((step, index) => <div key={step} className={`progress-step${index < active || status === "SELESAI" ? " completed" : ""}${index === active && status !== "SELESAI" ? " current" : ""}`}><span>{index < active || status === "SELESAI" ? <Check size={13} /> : index + 1}</span><small>{step}</small></div>)}
    {!terminal && <p className="progress-guidance">{status === "MENUNGGU" ? "Menunggu pemilik barang menanggapi pengajuan." : status === "NEGOSIASI" ? "Lanjutkan percakapan untuk mencapai kesepakatan." : status === "DITERIMA" ? "Sepakati cara dan rincian pertukaran bersama." : status === "DIJADWALKAN" ? "Pertukaran sudah disepakati. Siapkan serah terima." : status === "DALAM_PENGIRIMAN" ? "Barang sedang dikirim. Catat penerimaan setelah barang tiba." : status === "MENUNGGU_KONFIRMASI" ? "Satu konfirmasi sudah masuk; menunggu pihak lain." : "Kedua pihak telah menyelesaikan pertukaran."}</p>}
  </section>;
}

export function RequestsPanel({ kind }: { kind: "masuk" | "saya" }) {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const load = useCallback(async () => { const response = await fetch(`/api/requests?jenis=${kind}`); const data = await response.json(); if (response.ok) setRows(data.requests); else setError(data.error); }, [kind]);
  useEffect(() => { void load(); }, [load]);
  async function act(row: RequestRow, action: string) {
    setBusyId(row.id); setError("");
    try { const response = await fetch(`/api/requests/${row.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }); const data = await response.json(); if (!response.ok) setError(data.error); else await load(); }
    catch { setError("Pengajuan belum diperbarui. Periksa koneksi lalu coba lagi."); }
    finally { setBusyId(""); }
  }
  if (error) return <div className="notice error">{error}</div>;
  if (!rows.length) return <div className="empty">Belum ada pengajuan {kind === "masuk" ? "masuk" : "yang Anda ajukan"}.</div>;
  return <div className="list-stack">{rows.map((row) => <article className="panel" key={row.id}><div className="row-card"><div className="form-stack" style={{ gap: 8 }}><span className={`status-stamp ${["MENUNGGU", "DITOLAK"].includes(row.status) ? "attention" : ""}`}>{names[row.status] ?? row.status}</span><h3>{row.targetItem.nama}</h3><p className="small muted">{kind === "masuk" ? `Dari ${row.requester?.nama}` : `Untuk ${row.owner?.nama}`} · {row.details.map((detail) => detail.offeredItem.nama).join(", ")}</p><p className="small muted">Diperbarui {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(row.createdAt))}</p></div><div className="button-row"><Link className="btn btn-outline" href={`/pertukaran/${row.id}`}>Buka detail <ArrowUpRight size={15} /></Link>{kind === "masuk" && row.status === "MENUNGGU" && <><button className="btn" disabled={busyId === row.id} onClick={() => void act(row, "terima")}>{busyId === row.id ? "Memproses…" : "Terima"}</button><button className="btn btn-quiet" disabled={busyId === row.id} onClick={() => void act(row, "negosiasi")}>Negosiasi</button><button className="btn btn-danger" disabled={busyId === row.id} onClick={() => void act(row, "tolak")}>Tolak</button></>}{kind === "saya" && ["MENUNGGU", "NEGOSIASI", "DITERIMA", "DIJADWALKAN"].includes(row.status) && <button className="btn btn-danger" disabled={busyId === row.id} onClick={() => void act(row, "batalkan")}>{busyId === row.id ? "Membatalkan…" : "Batalkan"}</button>}</div></div></article>)}</div>;
}

export function ExchangeWorkspace({ id }: { id: string }) {
  const [record, setRecord] = useState<RequestRow | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [userId, setUserId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [offeredItems, setOfferedItems] = useState<{ id: string; nama: string; status: string }[]>([]);
  const [selectedOffer, setSelectedOffer] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);
  const [method, setMethod] = useState("COD");
  const [chatOpen, setChatOpen] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ path: string[] | null; steps: number | null; pesan: string } | null>(null);
  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setChatOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen]);
  const formatLocalDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const load = useCallback(async (syncMethod = true) => {
    const [requestResponse, meResponse] = await Promise.all([fetch(`/api/requests/${id}`), fetch("/api/auth/me")]);
    const [requestData, meData] = await Promise.all([requestResponse.json(), meResponse.json()]);
    if (!requestResponse.ok) { setError(requestData.error); return; }
    setRecord(requestData.request);
    setUserId(meData.user?.id ?? "");
    setMessages(requestData.request.messages ?? []);
    if (syncMethod && requestData.request.delivery?.metode) setMethod(requestData.request.delivery.metode);
  }, [id]);
  useEffect(() => {
    void load(true);
    const timer = setInterval(() => { void load(false).catch(() => undefined); }, 5000);
    return () => clearInterval(timer);
  }, [id, load]);
  useEffect(() => { if (!record || record.requesterId !== userId || !["MENUNGGU", "NEGOSIASI"].includes(record.status)) return; void fetch("/api/my/items").then((r) => r.ok ? r.json() : null).then((data) => setOfferedItems((data?.items ?? []).filter((item: { status: string }) => ["TERSEDIA", "MENUNGGU_MODERASI"].includes(item.status)))).catch(() => undefined); }, [record, userId]);
  useEffect(() => { if (record?.delivery?.metode === "COD") fetch(`/api/requests/${id}/route-path`).then((response) => response.ok ? response.json() : null).then(setRouteInfo).catch(() => undefined); }, [id, record?.delivery?.metode]);
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const isi = String(new FormData(form).get("isi") ?? "");
    setMessageBusy(true); setError("");
    try { const response = await fetch(`/api/requests/${id}/messages`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ isi }) }); const data = await response.json(); if (!response.ok) setError(data.error); else { form.reset(); setMessages((old) => [...old, data.message]); } }
    catch { setError("Pesan belum terkirim. Periksa koneksi lalu coba lagi."); }
    finally { setMessageBusy(false); }
  }
  async function chooseDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget); const metode = String(form.get("metode"));
    const payload = metode === "COD" ? { metode, lokasiCod: form.get("lokasiCod"), tanggalCod: new Date(`${form.get("tanggalCod")}T${form.get("waktuCod")}:00`).toISOString(), waktuCod: form.get("waktuCod") } : { metode, alamatTujuan: form.get("alamatTujuan"), ongkirDisepakati: Number(form.get("ongkirDisepakati")) };
    const response = await fetch(`/api/requests/${id}/delivery`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }); const data = await response.json();
    if (!response.ok) setError(data.error); else { setNotice(data.disepakatiKeduaPihak ? "Metode disepakati kedua pihak." : "Pilihan tercatat. Menunggu pihak lain menyepakati metode dan rincian."); await load(true); }
    setBusy(false);
  }
  async function agreeExistingDelivery() {
    if (!record?.delivery) return;
    setBusy(true); setError(""); setNotice("");
    const d = record.delivery;
    const payload = d.metode === "COD"
      ? { metode: "COD", lokasiCod: d.lokasiCod, tanggalCod: d.tanggalCod, waktuCod: d.waktuCod }
      : { metode: "PENGIRIMAN", alamatTujuan: d.alamatTujuan, ongkirDisepakati: d.ongkirDisepakati ?? 0 };
    try {
      const response = await fetch(`/api/requests/${id}/delivery`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) setError(data.error);
      else { setNotice("Metode disepakati kedua pihak. Silakan lanjutkan serah terima."); await load(true); }
    } catch { setError("Kesepakatan belum tersimpan. Coba lagi."); }
    finally { setBusy(false); }
  }
  async function confirm() {
    setBusy(true); setError("");
    try { const response = await fetch(`/api/requests/${id}/confirm`, { method: "POST" }); const data = await response.json(); if (!response.ok) { setError(data.error); await load(); } else { setNotice(data.status === "SELESAI" ? "Pertukaran selesai. Terima kasih sudah memberi barang kehidupan baru." : "Konfirmasi tercatat. Menunggu pihak lain."); await load(); } }
    catch { setError("Konfirmasi belum tersimpan. Periksa koneksi lalu coba lagi."); }
    finally { setBusy(false); }
  }
  async function proof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { const response = await fetch(`/api/requests/${id}/delivery/proof`, { method: "POST", body: new FormData(event.currentTarget) }); const data = await response.json(); if (!response.ok) setError(data.error); else { setNotice("Informasi pengiriman tercatat."); await load(); } }
    catch { setError("Bukti belum terkirim. Periksa koneksi lalu coba lagi."); }
    finally { setBusy(false); }
  }
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const revieweeId = record?.ownerId === userId ? record.requesterId : record?.ownerId; setReviewBusy(true); setError("");
    try { const response = await fetch("/api/reviews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ exchangeRequestId: id, revieweeId, rating: Number(form.get("rating")), ulasan: form.get("ulasan") }) }); const data = await response.json(); if (!response.ok) setError(data.error); else { setNotice("Ulasan Anda tersimpan. Terima kasih."); await load(); } }
    catch { setError("Ulasan belum terkirim. Periksa koneksi lalu coba lagi."); }
    finally { setReviewBusy(false); }
  }
  async function respond(action: "terima" | "tolak") {
    setBusy(true); setError("");
    try { const response = await fetch(`/api/requests/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }); const data = await response.json(); if (!response.ok) setError(data.error); else { setNotice(action === "terima" ? "Pengajuan diterima. Silakan sepakati cara pertukaran." : "Pengajuan ditolak dan barang dikembalikan tersedia."); await load(); } }
    catch { setError("Jawaban belum tersimpan. Periksa koneksi lalu coba lagi."); }
    finally { setBusy(false); }
  }
  async function changeOffer(action: "tambah" | "hapus", offeredItemId: string) {
    setOfferBusy(true); setError("");
    try { const response = await fetch(`/api/requests/${id}/items`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, offeredItemId }) }); const data = await response.json(); if (!response.ok) setError(data.error); else { setSelectedOffer(""); await load(); void fetch("/api/my/items").then((r) => r.ok ? r.json() : null).then((items) => setOfferedItems((items?.items ?? []).filter((item: { status: string }) => item.status === "TERSEDIA"))).catch(() => undefined); } }
    catch { setError("Daftar penawaran belum dapat diperbarui."); }
    finally { setOfferBusy(false); }
  }
  if (!record) return <div className="container section">{error ? <div className="empty">{error}</div> : <div className="empty">Memuat detail pertukaran…</div>}</div>;
  const canChoose = ["DITERIMA", "DIJADWALKAN"].includes(record.status);
  const canConfirm = ["DIJADWALKAN", "DALAM_PENGIRIMAN", "MENUNGGU_KONFIRMASI"].includes(record.status);
  const canRespond = record.ownerId === userId && ["MENUNGGU", "NEGOSIASI"].includes(record.status);
  const canEditOffers = record.requesterId === userId && ["MENUNGGU", "NEGOSIASI"].includes(record.status);
  const alreadyChose = record.ownerId === userId ? !!record.delivery?.pilihanPemilik : !!record.delivery?.pilihanPemohon;
  const otherName = record.ownerId === userId ? record.requester?.nama : record.owner?.nama;
  return <div className="container section exchange-workspace">
    <div className="page-heading">
      <span className="eyebrow">Pertukaran · {record.id.slice(-7)}</span>
      <span className={`status-stamp ${["MENUNGGU", "MENUNGGU_KONFIRMASI"].includes(record.status) ? "attention" : ""}`}>{names[record.status] ?? record.status}</span>
      <h1 style={{ fontSize: "clamp(2.2rem,5vw,3.8rem)" }}>{record.targetItem.nama}</h1>
      <p>Pengajuan dari {record.requester?.nama} kepada {record.owner?.nama}. Data domisili rinci hanya terlihat oleh peserta pengajuan ini.</p>
    </div>

    <RequestProgress status={record.status} />

    <div className="form-stack">
      {/* Horizontal Swap Card: Barang Target ⇄ Penawaran berdampingan */}
      <article className="panel exchange-swap-card">
        <div className="exchange-swap-side">
          {record.targetItem.images?.[0]?.path && (
            <div className="exchange-swap-thumb">
              <Image src={record.targetItem.images[0].path} alt={`Foto ${record.targetItem.nama}`} fill unoptimized sizes="76px" style={{ objectFit: "cover" }} />
            </div>
          )}
          <div className="exchange-swap-info">
            <span className="eyebrow">Barang target</span>
            <h3>{record.targetItem.nama}</h3>
            <p className="small muted">Milik {record.owner?.nama}</p>
          </div>
        </div>

        <div className="exchange-swap-bridge" aria-hidden="true">
          <ArrowLeftRight size={18} />
        </div>

        <div className="exchange-swap-offers">
          {record.details.map((detail) => (
            <div className="exchange-swap-side is-offer" key={detail.offeredItem.id}>
              {detail.offeredItem.images?.[0]?.path && (
                <div className="exchange-swap-thumb">
                  <Image src={detail.offeredItem.images[0].path} alt={`Foto ${detail.offeredItem.nama}`} fill unoptimized sizes="76px" style={{ objectFit: "cover" }} />
                </div>
              )}
              <div className="exchange-swap-info">
                <span className="eyebrow">Penawaran</span>
                <h3>{detail.offeredItem.nama}</h3>
                <p className="small muted">Milik {record.requester?.nama}</p>
              </div>
            </div>
          ))}
        </div>

        {record.delivery && (
          <div className="exchange-delivery-summary">
            <div>
              <strong>Metode:</strong> {record.delivery.metode === "COD" ? "Temu langsung (COD)" : "Pengiriman manual"}
              {record.delivery.metode === "COD"
                ? ` · ${record.delivery.lokasiCod ?? ""}${record.delivery.tanggalCod ? ` · ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(record.delivery.tanggalCod))}` : ""}${record.delivery.waktuCod ? ` · ${record.delivery.waktuCod}` : ""}`
                : ` · ${record.delivery.alamatTujuan ?? ""} · Ongkir Rp${(record.delivery.ongkirDisepakati ?? 0).toLocaleString("id-ID")}`}
            </div>
            {record.delivery.metode === "COD" && routeInfo && (
              <div className="small muted">Jalur terpendek: {routeInfo.path?.join(" → ") ?? routeInfo.pesan} ({routeInfo.steps ?? "—"} langkah kecamatan)</div>
            )}
            {record.delivery.ekspedisi && (
              <div className="small">{record.delivery.ekspedisi} · Resi {record.delivery.nomorResi} {record.delivery.buktiPengirimanPath && <a className="text-link" href={record.delivery.buktiPengirimanPath} target="_blank" rel="noreferrer">· Lihat bukti pengiriman →</a>}</div>
            )}
          </div>
        )}
      </article>

      {canRespond && <section className="panel form-stack"><span className="eyebrow">Tanggapi pengajuan</span><h3>{record.status === "NEGOSIASI" ? "Sepakati setelah berdiskusi" : "Pilih langkah berikutnya"}</h3><p className="small muted">Gunakan ikon percakapan di pojok kanan bawah untuk membahas kondisi dan kecocokan barang. Anda dapat menerima atau menolak pengajuan kapan saja sebelum pertukaran dijadwalkan.</p><div className="button-row"><button className="btn" disabled={busy} onClick={() => void respond("terima")}>Terima pengajuan</button><button className="btn btn-danger" disabled={busy} onClick={() => void respond("tolak")}>Tolak pengajuan</button></div></section>}
      {canEditOffers && <section className="panel form-stack"><span className="eyebrow">Daftar penawaran</span><h3>Barang yang Anda tawarkan</h3>{record.details.map((detail) => <div className="row-card" key={detail.offeredItem.id}><span>{detail.offeredItem.nama}</span>{record.details.length > 1 && <button className="btn btn-quiet" disabled={offerBusy} onClick={() => void changeOffer("hapus", detail.offeredItem.id)}>Hapus</button>}</div>)}<div className="form-grid"><div className="field"><label htmlFor="add-offer">Tambah barang tersedia</label><select id="add-offer" className="control" value={selectedOffer} onChange={(event) => setSelectedOffer(event.target.value)}><option value="">Pilih barang</option>{offeredItems.filter((item) => !record.details.some((detail) => detail.offeredItem.id === item.id)).map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></div><div className="field" style={{ alignSelf: "end" }}><button className="btn btn-outline" disabled={!selectedOffer || offerBusy} onClick={() => void changeOffer("tambah", selectedOffer)}>Tambahkan penawaran</button></div></div><p className="small muted">Penawaran dapat diubah selama pengajuan belum diterima.</p></section>}
      {canChoose && <section className="panel form-stack"><div><span className="eyebrow">Metode pertukaran</span><h3 style={{ marginTop: 8 }}>Sepakati bersama</h3><p className="small muted">Kedua pihak memilih metode dan rincian yang sama. Ongkir dinegosiasikan dan dibayar di luar TUKARTUMBUH.</p></div>{alreadyChose && <div className="notice">Pilihan Anda sudah tercatat. Menunggu konfirmasi pihak lain.</div>}{!alreadyChose && record.delivery && <div className="notice form-stack" style={{ gap: 10 }}><div><strong>Usulan dari lawan barter sudah masuk:</strong><br />{record.delivery.metode === "COD" ? `COD di ${record.delivery.lokasiCod} · ${record.delivery.tanggalCod ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(record.delivery.tanggalCod)) : ""} · ${record.delivery.waktuCod}` : `Pengiriman ke ${record.delivery.alamatTujuan} · Ongkir Rp${(record.delivery.ongkirDisepakati ?? 0).toLocaleString("id-ID")}`}</div><button type="button" className="btn" disabled={busy} onClick={() => void agreeExistingDelivery()}><Check size={16} />{busy ? "Menyimpan…" : "Sepakati metode ini"}</button></div>}{(!record.delivery || alreadyChose) && <form className="form-stack" onSubmit={(event) => void chooseDelivery(event)}><div className="field"><label>Metode</label><select className="control" name="metode" value={method} onChange={(event) => setMethod(event.target.value)}><option value="COD">COD / temu langsung</option><option value="PENGIRIMAN">Pengiriman manual</option></select></div>{method === "COD" ? <><div className="field"><label>Lokasi temu (pilih tempat umum)</label><input name="lokasiCod" required maxLength={300} placeholder="Taman kota / tempat umum" defaultValue={record.delivery?.lokasiCod ?? ""} /></div><div className="form-grid"><div className="field"><label>Tanggal</label><input name="tanggalCod" type="date" required defaultValue={formatLocalDate(record.delivery?.tanggalCod)} /></div><div className="field"><label>Waktu</label><input name="waktuCod" type="time" required defaultValue={record.delivery?.waktuCod ?? ""} /></div></div></> : <><div className="field"><label>Alamat tujuan pengiriman (hanya untuk peserta pengajuan)</label><input name="alamatTujuan" required maxLength={500} placeholder="Alamat yang dibagikan hanya kepada peserta" defaultValue={record.delivery?.alamatTujuan ?? ""} /></div><div className="field"><label>Ongkir yang disepakati (rupiah)</label><input name="ongkirDisepakati" type="number" min="0" max="2000000" required placeholder="Contoh: 25000" defaultValue={record.delivery?.ongkirDisepakati ?? ""} /></div></>}<button className="btn" disabled={busy || alreadyChose}><Check size={16} />Simpan pilihan saya</button></form>}</section>}
      {["DIJADWALKAN", "DALAM_PENGIRIMAN"].includes(record.status) && record.delivery?.metode === "PENGIRIMAN" && <form className="panel form-stack" onSubmit={(event) => void proof(event)}><span className="eyebrow">{record.status === "DALAM_PENGIRIMAN" ? "Perbarui informasi pengiriman" : "Catat pengiriman manual"}</span><p className="small muted">Masukkan nama ekspedisi, nomor resi, dan bukti. Tidak ada integrasi kurir.</p><div className="field"><label>Nama ekspedisi</label><input name="ekspedisi" required maxLength={100} defaultValue={record.delivery.ekspedisi ?? ""} /></div><div className="field"><label>Nomor resi</label><input name="nomorResi" required maxLength={100} defaultValue={record.delivery.nomorResi ?? ""} /></div><div className="field"><label>Bukti pengiriman baru (gambar, PDF, DOCX; maks. 10 MB)</label><input name="bukti" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" /></div><button className="btn" disabled={busy}><Truck size={16} />{record.status === "DALAM_PENGIRIMAN" ? "Perbarui bukti pengiriman" : "Catat bukti pengiriman"}</button></form>}
      {canConfirm && !(record.delivery?.metode === "PENGIRIMAN" && record.status === "DIJADWALKAN" && !record.delivery.buktiPengirimanPath) && <section className="panel form-stack"><span className="eyebrow">Konfirmasi penerimaan</span><h3>Barang sudah diterima dan diperiksa?</h3><p className="small muted">Pertukaran selesai setelah kedua pihak mengonfirmasi.</p><button className="btn" disabled={busy} onClick={() => void confirm()}><Check size={16} />{busy ? "Menyimpan konfirmasi…" : "Konfirmasi barang diterima"}</button></section>}
      {record.status === "SELESAI" && (record.reviews?.some((reviewRow) => reviewRow.reviewerId === userId) ? <div className="panel"><span className="eyebrow">Ulasan terkirim</span><p style={{ marginTop: 8 }}>Ulasan Anda untuk pertukaran ini sudah tersimpan.</p></div> : <form className="panel form-stack" onSubmit={(event) => void review(event)}><span className="eyebrow">Beri ulasan</span><h3>Bagaimana pertukaran ini?</h3><div className="field"><label>Rating</label><select name="rating" defaultValue="5"><option value="5">5 — Sangat baik</option><option value="4">4 — Baik</option><option value="3">3 — Cukup</option><option value="2">2 — Kurang</option><option value="1">1 — Buruk</option></select></div><div className="field"><label>Ulasan</label><textarea name="ulasan" required minLength={5} maxLength={1000} /></div><button className="btn" disabled={reviewBusy}>{reviewBusy ? "Mengirim ulasan…" : "Kirim ulasan"}</button></form>)}
    </div>

    {(error || notice) && <div className={`notice ${error ? "error" : ""}`} style={{ marginTop: 18 }}>{error || notice}</div>}

    {/* Tombol Ikon Percakapan Melayang */}
    <button
      type="button"
      className="floating-chat-trigger"
      aria-label={`Buka percakapan dengan ${otherName ?? "lawan barter"}`}
      onClick={() => setChatOpen(true)}
    >
      <MessageCircle size={24} />
      {messages.length > 0 && <span className="floating-chat-badge">{messages.length}</span>}
    </button>

    {/* Panel Tab Percakapan Sendiri (Slide-Over Drawer) */}
    {chatOpen && (
      <div className="chat-drawer-backdrop" role="presentation" onClick={() => setChatOpen(false)}>
        <aside
          className="chat-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Percakapan negosiasi"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="chat-drawer-header">
            <div>
              <span className="eyebrow">Percakapan</span>
              <h3>{otherName ?? "Lawan barter"}</h3>
              <p className="small muted">{record.targetItem.nama} ⇄ {record.details.map((d) => d.offeredItem.nama).join(", ")}</p>
            </div>
            <button type="button" className="chat-drawer-close" aria-label="Tutup percakapan" onClick={() => setChatOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <div className="chat-drawer-messages" aria-live="polite">
            {messages.length ? messages.map((message) => (
              <div key={message.id} className={`chat-bubble ${message.sender.id === userId ? "mine" : ""}`}>
                <div className="chat-meta">{message.sender.nama} · {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(message.createdAt))}</div>
                <p>{message.isi}</p>
              </div>
            )) : <p className="small muted">Belum ada pesan. Sampaikan kondisi barang atau pertanyaan dengan jelas.</p>}
          </div>

          <form className="chat-drawer-form" onSubmit={(event) => void sendMessage(event)}>
            <textarea id="isi" name="isi" required maxLength={3000} minLength={1} placeholder="Tulis pesan untuk lawan barter…" />
            <div className="chat-drawer-footer">
              <Link className="text-link small" href={`/laporkan?targetType=USER&targetId=${record.ownerId === userId ? record.requesterId : record.ownerId}`}>Laporkan pengguna</Link>
              <button className="btn" disabled={messageBusy}><Send size={15} />{messageBusy ? "Mengirim…" : "Kirim pesan"}</button>
            </div>
          </form>
        </aside>
      </div>
    )}
  </div>;
}
