"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Search, MapPin, Plus, Heart, Sparkles, ShieldCheck, Check, Trash2, ImagePlus, X } from "lucide-react";
import Image from "next/image";
import { LocationFields } from "@/components/location-fields";
import { representativePhoto } from "@/lib/demo-photos";
import {
  VALUE_TIERS,
  clampTier,
  computeBundleFairness,
  findMatchingKeywords,
  suggestValueTier,
  valueTierLabel,
  type ValueMatchResult,
} from "@/lib/services/value-matching";

type Category = { id: string; parentId: string | null; nama: string };
type Item = { id: string; nama: string; deskripsi: string; kondisi: string; nilaiGuna?: number; status: string; kecamatan: string; kecamatanId?: string | null; provinsi?: string | null; kota?: string | null; barangDiinginkan: string; alasanPenolakan?: string | null; images: { path: string }[]; category: { id?: string; nama: string }; user?: { id?: string; nama: string } };
type OwnerReputation = { averageRating: number | null; reviewCount: number; completedExchanges: number; hasCompleteProfile: boolean; badges: string[] };
type ValueRecommendation = { item: Item; match: ValueMatchResult };
const conditionName: Record<string, string> = { BARU: "Baru", SEPERTI_BARU: "Seperti baru", BAIK: "Baik", CUKUP_LAYAK: "Cukup layak" };
const statusName: Record<string, string> = { MENUNGGU_MODERASI: "Menunggu moderasi", TERSEDIA: "Tersedia", DALAM_PROSES: "Dalam proses", BERHASIL_DITUKAR: "Berhasil ditukar", DITOLAK: "Ditolak", DINONAKTIFKAN: "Dinonaktifkan" };

function TierDots({ tier, showLabel = false }: { tier?: number | null; showLabel?: boolean }) {
  const safe = clampTier(tier);
  return (
    <span className="tier-indicator" title={`Tingkat Nilai Guna ${safe}/5 · ${valueTierLabel(safe)}`}>
      <span className="tier-dots" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((dot) => (
          <span key={dot} className={`tier-dot${dot <= safe ? " is-filled" : ""}`} />
        ))}
      </span>
      {showLabel && <span className="tier-label">Tingkat {safe} · {valueTierLabel(safe)}</span>}
    </span>
  );
}

function ItemCard({ item }: { item: Item }) {
  return <article className="item-card"><Link href={`/barang/${item.id}`} className="item-card-link">
    <div className="item-image">{item.images?.[0]?.path ? <Image src={item.images[0].path} alt={item.nama} fill unoptimized sizes="(max-width: 640px) 48vw, 25vw" style={{ objectFit: "cover" }} /> : <Image src={representativePhoto(item.category?.nama, item.id)} alt={item.nama} fill sizes="(max-width: 640px) 48vw, 25vw" style={{ objectFit: "cover" }} />}<span className="item-category-tag">{item.category?.nama}</span><span className="item-tier-tag">T{clampTier(item.nilaiGuna)} · {valueTierLabel(item.nilaiGuna)}</span></div>
    <div className="item-card-body"><div className="item-card-meta"><span>{conditionName[item.kondisi] ?? item.kondisi}</span><span><MapPin size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> {item.kecamatan}</span></div><h3>{item.nama}</h3><p className="small muted">Mencari: {item.barangDiinginkan}</p><span className="item-card-action">Lihat barang <ArrowUpRight size={14} /></span></div>
  </Link></article>;
}

export function Catalog() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [districts, setDistricts] = useState<{ id: string; nama: string; kota: string | null; provinsi: string | null }[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const [filters, setFilters] = useState({ q: "", kategori: "", kondisi: "", kecamatan: "", kecamatanId: "", radius: "0" });
  const load = useCallback(async (next: typeof filters, append = false, cursor?: string | null) => {
    const sequence = ++requestSequence.current;
    setBusy(true); setError("");
    if (!append) { setItems([]); setHasMore(false); setNextCursor(null); }
    const params = new URLSearchParams(Object.entries(next).filter(([key, value]) => key !== "kecamatan" || !next.kecamatanId).filter(([, value]) => value));
    if (!append) params.delete("cursor"); else if (cursor) params.set("cursor", cursor);
    params.set("limit", "24");
    try { const response = await fetch(`/api/items?${params}`); const data = await response.json(); if (!response.ok) throw new Error(data.error); if (sequence !== requestSequence.current) return; setItems((old) => append ? [...old, ...data.items] : data.items); setNextCursor(data.nextCursor ?? null); setHasMore(!!data.hasMore); }
    catch (cause) { if (sequence === requestSequence.current) setError(cause instanceof Error ? cause.message : "Katalog belum dapat dimuat."); }
    finally { if (sequence === requestSequence.current) setBusy(false); }
  }, []);
  useEffect(() => {
    fetch("/api/categories").then((r) => r.json()).then((data) => setCategories(data.categories ?? [])).catch(() => undefined);
    fetch("/api/regions").then((r) => r.json()).then((data) => setDistricts(data.kecamatan ?? [])).catch(() => undefined);
  }, []);
  useEffect(() => {
    const initial = {
      q: searchParams.get("q") ?? "",
      kategori: searchParams.get("kategori") ?? "",
      kondisi: searchParams.get("kondisi") ?? "",
      kecamatan: searchParams.get("kecamatan") ?? "",
      kecamatanId: searchParams.get("kecamatanId") ?? "",
      radius: searchParams.get("radius") ?? "0",
    };
    setFilters(initial);
    void load(initial);
  }, [searchParams, load]);
  function update(key: keyof typeof filters, value: string) { setFilters((old) => ({ ...old, [key]: value })); }
  const parents = categories.filter((category) => !category.parentId);
  function selectCategory(kategori: string) { const next = { ...filters, kategori }; setFilters(next); void load(next); }
  function selectCondition(kondisi: string) { const next = { ...filters, kondisi }; setFilters(next); void load(next); }
  function clearFilters() { const next = { q: "", kategori: "", kondisi: "", kecamatan: "", kecamatanId: "", radius: "0" }; setFilters(next); void load(next); }
  return <div className="catalog-layout">
    <aside className="catalog-sidebar" aria-label="Filter katalog">
      <div className="catalog-sidebar-heading"><div><span className="eyebrow">Temukan</span><h2>Kategori</h2></div><button type="button" className="catalog-reset" onClick={clearFilters}>Atur ulang</button></div>
      <button type="button" className={`catalog-filter-link${!filters.kategori ? " is-selected" : ""}`} aria-pressed={!filters.kategori} onClick={() => selectCategory("")}>Semua barang</button>
      {parents.map((parent) => <div className="catalog-category-group" key={parent.id}><button type="button" className={`catalog-filter-link${filters.kategori === parent.id ? " is-selected" : ""}`} aria-pressed={filters.kategori === parent.id} onClick={() => selectCategory(parent.id)}>{parent.nama}</button><div className="catalog-category-children">{categories.filter((category) => category.parentId === parent.id).map((category) => <button type="button" key={category.id} className={`catalog-filter-link${filters.kategori === category.id ? " is-selected" : ""}`} aria-pressed={filters.kategori === category.id} onClick={() => selectCategory(category.id)}>{category.nama}</button>)}</div></div>)}
      <div className="catalog-filter-section"><h3>Kondisi barang</h3>{Object.entries(conditionName).map(([key, label]) => <button type="button" key={key} className={`catalog-filter-link${filters.kondisi === key ? " is-selected" : ""}`} aria-pressed={filters.kondisi === key} onClick={() => selectCondition(filters.kondisi === key ? "" : key)}>{label}</button>)}</div>
      <div className="catalog-filter-section"><h3>Lokasi barang</h3><div className="field"><label htmlFor="catalog-district">Kecamatan</label><select id="catalog-district" className="control" value={filters.kecamatanId} onChange={(event) => { const next = { ...filters, kecamatanId: event.target.value, kecamatan: "" }; setFilters(next); void load(next); }}><option value="">Semua kecamatan</option>{districts.map((district) => <option key={district.id} value={district.id}>{district.nama}{district.kota ? ` · ${district.kota}` : ""}</option>)}</select></div><div className="field"><label htmlFor="catalog-district-name">Atau tulis kecamatan</label><input id="catalog-district-name" className="control" placeholder="Nama kecamatan" value={filters.kecamatan} onChange={(event) => setFilters((old) => ({ ...old, kecamatan: event.target.value, kecamatanId: "" }))} /></div>
        {filters.kecamatanId && <div className="field"><label htmlFor="radius">Jarak dari domisili</label><select id="radius" className="control" value={filters.radius} onChange={(event) => { const next = { ...filters, radius: event.target.value }; setFilters(next); void load(next); }}><option value="0">Kecamatan yang sama</option><option value="1">Sampai 1 kecamatan</option><option value="2">Sampai 2 kecamatan</option><option value="3">Sampai 3 kecamatan</option></select></div>}
      </div>
    </aside>
    <section className="catalog-results" aria-label="Hasil katalog">
      <nav className="catalog-category-nav" aria-label="Jelajahi kategori">
        <button type="button" className={!filters.kategori ? "is-active" : ""} aria-pressed={!filters.kategori} onClick={() => selectCategory("")}>Semua barang</button>
        {parents.map((category) => <button type="button" key={category.id} className={filters.kategori === category.id ? "is-active" : ""} aria-pressed={filters.kategori === category.id} onClick={() => selectCategory(category.id)}>{category.nama}</button>)}
      </nav>
      <form className="toolbar catalog-searchbar" onSubmit={(event) => { event.preventDefault(); void load(filters); }}><Search size={17} aria-hidden="true" /><input aria-label="Cari barang" placeholder="Cari buku, alat rumah…" value={filters.q} onChange={(event) => update("q", event.target.value)} /><button className="btn" aria-label="Cari barang"><Search size={16} /> Cari</button></form>
      <div className="catalog-results-heading"><div><span className="eyebrow">Katalog pertukaran</span><h2>Barang untuk diteruskan</h2></div><span className="catalog-count">{busy ? "Memuat barang…" : `${items.length} barang ditampilkan`}</span></div>
      {error && <div className="notice error">{error}</div>}
      {busy && !items.length ? <div className="empty">Memuat katalog…</div> : items.length ? <><div className="item-grid">{items.map((item) => <ItemCard key={item.id} item={item} />)}</div>{hasMore && <div className="center-actions"><button className="btn btn-outline" disabled={busy || !nextCursor} onClick={() => void load(filters, true, nextCursor)}>{busy ? "Memuat barang…" : "Muat barang berikutnya"}</button></div>}</> : <div className="empty">Belum ada barang yang cocok. Coba kata kunci atau filter lain.</div>}
    </section>
  </div>;
}

export function AddItemForm() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryError, setCategoryError] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedKondisi, setSelectedKondisi] = useState("");
  const [nilaiGuna, setNilaiGuna] = useState(2);
  const [manualTier, setManualTier] = useState(false);
  const [initialLocation, setInitialLocation] = useState<{ provinsi?: string; kota?: string; kecamatan?: string; kelurahan?: string }>({});
  const [locationLoaded, setLocationLoaded] = useState(false);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const urls = photoFiles.map((file) => URL.createObjectURL(file));
    setPhotoPreviews(urls);
    return () => { urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [photoFiles]);
  function addPhotos(incoming: File[]) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const invalid = incoming.find((file) => !allowedTypes.includes(file.type));
    if (invalid) { setPhotoError("Format foto harus JPG, PNG, atau WebP."); return; }
    if (incoming.some((file) => file.size > 10 * 1024 * 1024)) { setPhotoError("Ukuran setiap foto maksimal 10 MB."); return; }
    const combined = [...photoFiles, ...incoming];
    if (combined.length > 5) {
      setPhotoError("Maksimal 5 foto barang. Beberapa foto tambahan tidak dimasukkan.");
      setPhotoFiles(combined.slice(0, 5));
      return;
    }
    setPhotoError("");
    setPhotoFiles(combined);
  }
  function removePhoto(index: number) {
    setPhotoFiles((prev) => prev.filter((_, idx) => idx !== index));
    setPhotoError("");
  }
  function formatFileSize(bytes: number) {
    return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  useEffect(() => {
    fetch("/api/categories").then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Kategori belum dapat dimuat.");
      setCategories(data.categories ?? []);
    }).catch((cause) => setCategoryError(cause instanceof Error ? cause.message : "Kategori belum dapat dimuat. Muat ulang halaman."));
    fetch("/api/auth/me").then(async (response) => response.ok ? response.json() : null).then((data) => {
      if (data?.profile) setInitialLocation({ provinsi: data.profile.provinsi, kota: data.profile.kota, kecamatan: data.profile.kecamatan, kelurahan: data.profile.kelurahan });
      setLocationLoaded(true);
    }).catch(() => setLocationLoaded(true));
  }, []);
  const selectedCategoryName = useMemo(() => categories.find((c) => c.id === selectedCategoryId)?.nama ?? "", [categories, selectedCategoryId]);
  const suggestedTier = useMemo(() => suggestValueTier(selectedCategoryName, selectedKondisi), [selectedCategoryName, selectedKondisi]);
  useEffect(() => {
    if (!manualTier && (selectedCategoryId || selectedKondisi)) {
      setNilaiGuna(suggestedTier);
    }
  }, [manualTier, selectedCategoryId, selectedKondisi, suggestedTier]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!photoFiles.length) {
      setPhotoError("Unggah minimal 1 foto barang terlebih dahulu.");
      return;
    }
    setError(""); setMessage(""); setBusy(true);
    try {
      const formData = new FormData(form);
      formData.delete("foto");
      for (const file of photoFiles) formData.append("foto", file);
      const response = await fetch("/api/items", { method: "POST", body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error ?? `Barang belum dapat disimpan (kode ${response.status}). Periksa koneksi server dan coba lagi.`); return; }
      setMessage("Barang berhasil ditayangkan dan kini tampil di katalog untuk ditukar.");
      form.reset();
      setPhotoFiles([]);
      setPhotoError("");
      setSelectedCategoryId("");
      setSelectedKondisi("");
      setNilaiGuna(2);
      setManualTier(false);
    } catch { setError("Server tidak merespons. Muat ulang halaman; jika masalah berlanjut, periksa apakah server berjalan dan ruang penyimpanan tersedia."); }
    finally { setBusy(false); }
  }
  return <form className="panel form-stack" onSubmit={submit}>
    <div className="form-grid"><div className="field"><label htmlFor="nama">Nama barang</label><input id="nama" name="nama" required minLength={3} maxLength={100} /></div><div className="field"><label htmlFor="categoryId">Kategori</label><select id="categoryId" name="categoryId" required value={selectedCategoryId} onChange={(event) => setSelectedCategoryId(event.target.value)}><option value="" disabled>{categoryError ? "Kategori tidak tersedia" : "Pilih kategori"}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.parentId ? `— ${category.nama}` : category.nama}</option>)}</select>{categoryError && <span className="small" role="alert">{categoryError}</span>}</div></div>
    <div className="field"><label htmlFor="deskripsi">Deskripsi dan catatan kondisi</label><textarea id="deskripsi" name="deskripsi" required minLength={20} maxLength={3000} placeholder="Ceritakan fungsi, usia pakai, dan bagian yang perlu diketahui calon penukar." /></div>
    <div className="form-grid"><div className="field"><label htmlFor="kondisi">Kondisi</label><select id="kondisi" name="kondisi" required value={selectedKondisi} onChange={(event) => setSelectedKondisi(event.target.value)}><option value="">Pilih kondisi</option><option value="BARU">Baru</option><option value="SEPERTI_BARU">Seperti Baru</option><option value="BAIK">Baik</option><option value="CUKUP_LAYAK">Cukup Layak</option></select></div><div className="field"><label htmlFor="barangDiinginkan">Barang yang ingin ditukar</label><input id="barangDiinginkan" name="barangDiinginkan" required maxLength={300} placeholder="Misalnya: novel atau tanaman hias" /></div></div>
    <div className="field">
      <label htmlFor="nilaiGuna">Tingkat Nilai Guna (1–5 · tanpa harga rupiah)</label>
      <input type="hidden" id="nilaiGuna" name="nilaiGuna" value={nilaiGuna} />
      <div className="tier-picker" role="radiogroup" aria-label="Pilih tingkat nilai guna">
        {VALUE_TIERS.map((entry) => (
          <button
            key={entry.tier}
            type="button"
            role="radio"
            aria-checked={nilaiGuna === entry.tier}
            className={`tier-option${nilaiGuna === entry.tier ? " is-selected" : ""}`}
            onClick={() => { setNilaiGuna(entry.tier); setManualTier(true); }}
          >
            <div className="tier-option-top">
              <strong>T{entry.tier} · {entry.label}</strong>
              {suggestedTier === entry.tier && (selectedCategoryId || selectedKondisi) && <span className="tier-auto-badge">Saran</span>}
            </div>
            <span className="tier-option-desc">{entry.description}</span>
          </button>
        ))}
      </div>
      <span className="small muted">Otomatis disarankan dari kategori &amp; kondisi, dapat Anda sesuaikan.</span>
    </div>
    <div><p className="small muted" style={{ marginBottom: 10 }}>{locationLoaded && (initialLocation.kecamatan || initialLocation.provinsi) ? "Lokasi diisi dari profil Anda. Ubah bila barang berada di wilayah lain." : "Pilih lokasi barang. Anda dapat mengisi domisili terlebih dahulu dari halaman profil."}</p><LocationFields initial={initialLocation} includeKelurahan={false} /></div>
    <div className="field">
      <div className="photo-upload-header">
        <label htmlFor="foto">Foto barang</label>
        <span className="photo-upload-count">{photoFiles.length} / 5 foto</span>
      </div>
      <input
        ref={fileInputRef}
        id="foto"
        name="foto"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="photo-upload-input"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          if (files.length) addPhotos(files);
          event.currentTarget.value = "";
        }}
      />
      <div
        role="button"
        tabIndex={0}
        className={`photo-dropzone${isDragging ? " is-dragging" : ""}${photoFiles.length ? " has-files" : ""}`}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }}
        onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const dropped = Array.from(event.dataTransfer.files ?? []);
          if (dropped.length) addPhotos(dropped);
        }}
      >
        <span className="photo-dropzone-icon" aria-hidden="true"><ImagePlus size={22} /></span>
        <div className="photo-dropzone-copy">
          <strong>Seret &amp; lepas foto ke sini, atau klik untuk memilih</strong>
          <span>JPG, PNG, atau WebP · Maksimal 5 foto · 10 MB per foto</span>
        </div>
        <span className="photo-dropzone-btn">Pilih foto</span>
      </div>
      {photoPreviews.length > 0 && (
        <div className="photo-preview-grid">
          {photoPreviews.map((url, idx) => (
            <div className="photo-preview-card" key={`${photoFiles[idx]?.name}-${idx}`}>
              <img src={url} alt={`Pratinjau foto ${idx + 1}`} />
              {idx === 0 && <span className="photo-preview-main">Utama</span>}
              <span className="photo-preview-size">{formatFileSize(photoFiles[idx]?.size ?? 0)}</span>
              <button
                type="button"
                className="photo-preview-remove"
                aria-label={`Hapus foto ${idx + 1}`}
                onClick={(event) => { event.stopPropagation(); removePhoto(idx); }}
              >
                <X size={13} />
              </button>
            </div>
          ))}
          {photoFiles.length < 5 && (
            <button type="button" className="photo-preview-add" onClick={() => fileInputRef.current?.click()}>
              <Plus size={18} />
              <span>Tambah foto</span>
            </button>
          )}
        </div>
      )}
      {photoError && <span className="small" role="alert" style={{ color: "var(--brick)", fontWeight: 600 }}>{photoError}</span>}
    </div>
    <label className="check-row small"><input type="checkbox" name="menyetujuiKetentuan" value="true" required /><span>Saya memastikan barang layak pakai dan bukan barang rusak berat, berbahaya, ilegal, atau melanggar ketentuan. Saya tidak mencantumkan data pribadi yang tidak diperlukan.</span></label>
    {error && <div role="alert" className="notice error">{error}</div>}{message && <div role="status" className="notice">{message}</div>}
    <button className="btn" disabled={busy || !!photoError || !!categoryError || !categories.length}><Plus size={16} />{busy ? "Menayangkan…" : "Tayangkan barang"}</button>
  </form>;
}

export function ItemDetail({ id }: { id: string }) {
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [mine, setMine] = useState<Item[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [reputation, setReputation] = useState<OwnerReputation | null>(null);
  const [recommendations, setRecommendations] = useState<ValueRecommendation[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reviewData, setReviewData] = useState<{ reviews: { id: string; rating: number; ulasan: string; createdAt: string; reviewer: { nama: string } }[]; averageRating: number | null; jumlah: number }>({ reviews: [], averageRating: null, jumlah: 0 });
  useEffect(() => {
    setActivePhotoIndex(0);
    setSelectedIds([]);
    setError("");
    setMessage("");
    fetch(`/api/items/${id}`).then(async (response) => {
      const data = await response.json();
      if (response.ok) {
        setItem(data.item);
        setWishlisted(!!data.wishlisted);
        setWishlistCount(data.wishlistCount ?? 0);
        setReputation(data.ownerReputation ?? null);
        setRecommendations(data.recommendations ?? []);
        if (data.item.user?.id) {
          fetch(`/api/reviews?revieweeId=${encodeURIComponent(data.item.user.id)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((reviews) => { if (reviews) setReviewData(reviews); })
            .catch(() => undefined);
        }
      } else {
        setError(data.error);
      }
    });
    fetch("/api/my/items")
      .then(async (response) => {
        if (response.status === 401) {
          setIsLoggedIn(false);
          setMine([]);
          return;
        }
        if (response.ok) {
          setIsLoggedIn(true);
          const data = await response.json();
          const allMine: Item[] = data?.items ?? [];
          setMine(allMine.filter((entry) => entry.id !== id && ["TERSEDIA", "MENUNGGU_MODERASI"].includes(entry.status)));
        }
      })
      .catch(() => undefined);
  }, [id]);

  const smartMatchItem = useMemo(() => {
    if (!item || !mine.length) return null;
    for (const myItem of mine) {
      const hits = findMatchingKeywords(item.barangDiinginkan, myItem.nama, myItem.category?.nama, myItem.deskripsi);
      if (hits.length > 0) return myItem;
    }
    return null;
  }, [item, mine]);

  const selectedItems = useMemo(() => mine.filter((entry) => selectedIds.includes(entry.id)), [mine, selectedIds]);
  const fairness = useMemo(
    () => (item ? computeBundleFairness(item.nilaiGuna, item.kondisi, selectedItems) : null),
    [item, selectedItems],
  );

  function toggleOfferItem(itemId: string) {
    setSelectedIds((old) => {
      if (old.includes(itemId)) return old.filter((entry) => entry !== itemId);
      if (old.length >= 5) return old;
      return [...old, itemId];
    });
  }

  async function toggleWishlist() {
    if (!item || wishlistBusy) return;
    setWishlistBusy(true);
    setError("");
    try {
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Masuk terlebih dahulu untuk menyimpan barang.");
      } else {
        setWishlisted(!!data.wishlisted);
        setWishlistCount(data.count ?? 0);
      }
    } finally {
      setWishlistBusy(false);
    }
  }

  async function requestExchange() {
    if (isLoggedIn === false) {
      router.push("/masuk");
      return;
    }
    if (isLoggedIn === true && mine.length === 0) {
      setError("Anda belum memiliki barang untuk ditawarkan. Unggah minimal 1 barang terlebih dahulu dari menu Tawarkan barang.");
      return;
    }
    if (!selectedIds.length) {
      setError("Pilih minimal 1 barang milik Anda di daftar atas terlebih dahulu sebelum mengajukan barter.");
      return;
    }
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetItemId: id, offeredItemId: selectedIds[0], offeredItemIds: selectedIds }),
      });
      if (response.status === 401) {
        router.push("/masuk");
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Pengajuan barter belum dapat dikirim. Coba lagi.");
      } else if (data.request?.id) {
        router.push(`/pertukaran/${data.request.id}`);
        return;
      } else {
        setMessage(
          selectedIds.length > 1
            ? `Pengajuan barter bundel (${selectedIds.length} barang) dikirim. Pemilik barang akan menerima notifikasi.`
            : "Pengajuan dikirim. Pemilik barang akan menerima notifikasi.",
        );
        setSelectedIds([]);
      }
    } catch {
      setError("Koneksi ke server terputus. Coba kirim pengajuan lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!item) return <div className="container section">{error ? <div className="empty">{error}</div> : <div className="empty">Memuat barang…</div>}</div>;

  const photos = item.images ?? [];
  const currentPhoto = photos[activePhotoIndex]?.path ?? null;
  const displayRating = reputation?.averageRating ?? reviewData.averageRating;
  const displayReviewCount = reputation?.reviewCount ?? reviewData.jumlah;

  return <div className="container section detail-page-stack">
    <div className="detail-main-grid">
      {/* Left: Multi-Photo Gallery + Wishlist */}
      <div className="detail-gallery">
        <div className="item-image detail-hero-frame">
          {currentPhoto ? (
            <Image src={currentPhoto} alt={`${item.nama} — foto ${activePhotoIndex + 1}`} fill unoptimized sizes="(max-width: 640px) 92vw, 46vw" style={{ objectFit: "cover" }} />
          ) : (
            <Image src={representativePhoto(item.category?.nama, item.id)} alt={item.nama} fill sizes="(max-width: 640px) 92vw, 46vw" style={{ objectFit: "cover" }} />
          )}
          {photos.length > 0 && (
            <span className="detail-photo-counter">{activePhotoIndex + 1} / {photos.length}</span>
          )}
          <button
            type="button"
            className={`detail-wishlist-btn${wishlisted ? " is-saved" : ""}`}
            aria-label={wishlisted ? "Hapus dari tersimpan" : "Simpan barang"}
            aria-pressed={wishlisted}
            disabled={wishlistBusy}
            onClick={() => void toggleWishlist()}
          >
            <Heart size={17} fill={wishlisted ? "currentColor" : "none"} />
            {wishlistCount > 0 && <span>{wishlistCount}</span>}
          </button>
        </div>

        {photos.length > 1 && (
          <div className="detail-thumbs" role="tablist" aria-label="Pilih foto barang">
            {photos.map((photo, idx) => (
              <button
                key={photo.path}
                type="button"
                role="tab"
                aria-selected={idx === activePhotoIndex}
                className={`detail-thumb${idx === activePhotoIndex ? " is-active" : ""}`}
                onClick={() => setActivePhotoIndex(idx)}
              >
                <Image src={photo.path} alt={`Thumbnail ${idx + 1} ${item.nama}`} fill unoptimized sizes="96px" style={{ objectFit: "cover" }} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Item Info, Smart Match, Trust Badges, Bundle Barter + Fair Swap Meter */}
      <div className="form-stack">
        <div className="detail-badge-row">
          {smartMatchItem && (
            <span className="smart-match-pill">
              <Sparkles size={13} aria-hidden="true" /> Smart Match · Cocok dengan “{smartMatchItem.nama}”
            </span>
          )}
          <span className="detail-meta-pill">{item.category?.nama}</span>
          <span className="detail-meta-pill">{conditionName[item.kondisi] ?? item.kondisi}</span>
          <span className="detail-meta-pill"><TierDots tier={item.nilaiGuna} showLabel /></span>
        </div>

        <h1 className="detail-title">{item.nama}</h1>

        <div className="owner-trust-row">
          <span className="owner-name">Ditawarkan oleh <strong>{item.user?.nama}</strong></span>
          <span className="muted">· <MapPin size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> {item.kecamatan}</span>
          {displayRating !== null && (
            <span className="trust-badge is-rating">★ {displayRating}/5 ({displayReviewCount} ulasan)</span>
          )}
          {reputation?.badges?.map((badge) => (
            <span key={badge} className="trust-badge">
              <ShieldCheck size={12} aria-hidden="true" /> {badge}
            </span>
          ))}
        </div>

        <div className="rule" />
        <p>{item.deskripsi}</p>
        <div className="detail-desired-box">
          <span className="eyebrow">Ingin ditukar dengan</span>
          <p>{item.barangDiinginkan}</p>
        </div>

        {/* Panel Ajukan Pertukaran: Barter Bundel + Fair Swap Meter */}
        <div className="panel panel-tight form-stack">
          <div className="bundle-header">
            <div>
              <span className="eyebrow">Ajukan pertukaran · Mendukung Barter Bundel</span>
              <p className="small muted">Pilih 1 barang atau gabungkan hingga 5 barang agar nilai tukar setara.</p>
            </div>
            {selectedIds.length > 0 && <span className="bundle-count">{selectedIds.length} dipilih</span>}
          </div>

          {mine.length > 0 ? (
            <div className="bundle-checklist" role="group" aria-label="Pilih barang milik Anda">
              {mine.map((entry) => {
                const isSelected = selectedIds.includes(entry.id);
                const isMatch = smartMatchItem?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={`bundle-item-btn${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleOfferItem(entry.id)}
                  >
                    <span className={`bundle-checkbox${isSelected ? " is-checked" : ""}`} aria-hidden="true">
                      {isSelected && <Check size={12} />}
                    </span>
                    <span className="bundle-item-info">
                      <strong>{entry.nama}{isMatch ? " ✦" : ""}</strong>
                      <small>{conditionName[entry.kondisi] ?? entry.kondisi} · Tingkat {clampTier(entry.nilaiGuna)}/5{entry.status === "MENUNGGU_MODERASI" ? " · Menunggu moderasi" : ""}</small>
                    </span>
                    <TierDots tier={entry.nilaiGuna} />
                  </button>
                );
              })}
            </div>
          ) : isLoggedIn === false ? (
            <p className="small muted">
              Silakan masuk terlebih dahulu untuk memilih barang milik Anda dan mengajukan barter.
            </p>
          ) : (
            <p className="small muted">
              Belum ada barang milik Anda untuk ditawarkan. <Link href="/barang/tambah" className="text-link">Unggah barang di sini →</Link>
            </p>
          )}

          {/* Fair Swap Meter */}
          {fairness && selectedItems.length > 0 && (
            <div className={`fairness-box tone-${fairness.tone}`}>
              <div className="fairness-top">
                <span>Target (T{fairness.targetTier}) ⇄ Tawaranmu (T{fairness.offeredTierTotal})</span>
                <strong>{fairness.score}% · {fairness.verdict}</strong>
              </div>
              <div className="fairness-bar-track" role="progressbar" aria-valuenow={fairness.score} aria-valuemin={0} aria-valuemax={100}>
                <div className="fairness-bar-fill" style={{ width: `${fairness.score}%` }} />
              </div>
              <p className="fairness-note">{fairness.note}</p>
            </div>
          )}

          <p className="small muted">Pertukaran barang tidak melibatkan pembayaran harga. Ongkos kirim, bila ada, dibayar langsung di luar platform sesuai kesepakatan.</p>
          <button
            type="button"
            className="btn"
            disabled={submitting}
            onClick={() => void requestExchange()}
          >
            {submitting
              ? "Mengirim pengajuan…"
              : selectedIds.length > 1
                ? `Ajukan barter bundel (${selectedIds.length} barang)`
                : "Ajukan barter"} <ArrowUpRight size={16} />
          </button>
        </div>

        {reviewData.reviews.length > 0 && (
          <section className="panel panel-tight form-stack">
            <span className="eyebrow">Ulasan anggota</span>
            {reviewData.reviews.slice(0, 5).map((review) => (
              <article className="review-row" key={review.id}>
                <div className="row-card"><strong>{review.reviewer.nama}</strong><span aria-label={`${review.rating} dari 5 bintang`}>★ {review.rating}/5</span></div>
                <p>{review.ulasan}</p>
                <span className="small muted">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(review.createdAt))}</span>
              </article>
            ))}
          </section>
        )}
        {error && <div className="notice error">{error}</div>}
        {message && <div className="notice">{message} <Link href="/pengajuan/saya">Lihat pengajuan →</Link></div>}
        <Link className="text-link small" href={`/laporkan?targetType=ITEM&targetId=${item.id}`}>Laporkan barang ini</Link>
      </div>
    </div>

    {/* Seksi Rekomendasi Barang dengan Value Setara */}
    {recommendations.length > 0 && (
      <section className="value-rec-section" aria-label="Rekomendasi barang dengan value setara">
        <div className="value-rec-heading">
          <div>
            <span className="eyebrow">Rekomendasi cerdas · Tanpa rupiah</span>
            <h2>Barang dengan value setara</h2>
          </div>
          <p className="small muted">Dihitung dari Tingkat Nilai Guna, kondisi barang, radius BFS kecamatan, dan kecocokan keinginan.</p>
        </div>
        <div className="value-rec-grid">
          {recommendations.map(({ item: rec, match }) => (
            <article key={rec.id} className="value-rec-card">
              <Link href={`/barang/${rec.id}`} className="value-rec-link">
                <div className="value-rec-media">
                  {rec.images?.[0]?.path ? (
                    <Image src={rec.images[0].path} alt={rec.nama} fill unoptimized sizes="(max-width: 640px) 48vw, 30vw" style={{ objectFit: "cover" }} />
                  ) : (
                    <Image src={representativePhoto(rec.category?.nama, rec.id)} alt={rec.nama} fill sizes="(max-width: 640px) 48vw, 30vw" style={{ objectFit: "cover" }} />
                  )}
                  <span className="value-rec-score">{match.score}% Setara</span>
                  <span className="value-rec-bfs">{match.bfsLabel}</span>
                </div>
                <div className="value-rec-body">
                  <div className="value-rec-meta">
                    <span>{rec.category?.nama} · {conditionName[rec.kondisi] ?? rec.kondisi}</span>
                    <TierDots tier={rec.nilaiGuna} />
                  </div>
                  <h3>{rec.nama}</h3>
                  <span className={`value-rec-reason${match.isSmartMatch ? " is-smart" : ""}`}>{match.reason}</span>
                  <span className="value-rec-cta">Lihat &amp; Ajukan Barter <ArrowUpRight size={13} /></span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </section>
    )}
  </div>;
}

export function SavedItemsList() {
  const [items, setItems] = useState<(Item & { savedAt?: string })[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/wishlist");
      const data = await response.json();
      if (!response.ok) setError(data.error ?? "Daftar simpan belum dapat dimuat.");
      else { setItems(data.items ?? []); setError(""); }
    } catch {
      setError("Daftar simpan belum dapat dimuat.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function remove(itemId: string) {
    await fetch("/api/wishlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId }) });
    await load();
  }
  if (busy) return <div className="empty">Memuat daftar barang tersimpan…</div>;
  if (error) return <div className="notice error">{error}</div>;
  if (!items.length) return <div className="empty">Belum ada barang yang disimpan. Tekan ikon hati (♡) di detail barang untuk menyimpannya di sini. <Link href="/katalog">Jelajahi katalog →</Link></div>;
  return <div className="item-grid">{items.map((item) => (
    <article className="item-card" key={item.id}>
      <Link href={`/barang/${item.id}`} className="item-card-link">
        <div className="item-image">
          {item.images?.[0]?.path ? <Image src={item.images[0].path} alt={item.nama} fill unoptimized sizes="(max-width: 640px) 48vw, 25vw" style={{ objectFit: "cover" }} /> : <Image src={representativePhoto(item.category?.nama)} alt={item.nama} fill sizes="(max-width: 640px) 48vw, 25vw" style={{ objectFit: "cover" }} />}
          <span className="item-category-tag">{statusName[item.status] ?? item.status}</span>
          <span className="item-tier-tag">T{clampTier(item.nilaiGuna)} · {valueTierLabel(item.nilaiGuna)}</span>
        </div>
        <div className="item-card-body">
          <div className="item-card-meta"><span>{conditionName[item.kondisi] ?? item.kondisi}</span><span>{item.kecamatan}</span></div>
          <h3>{item.nama}</h3>
          <p className="small muted">Mencari: {item.barangDiinginkan}</p>
        </div>
      </Link>
      <div className="saved-card-footer">
        <button type="button" className="btn btn-quiet small" onClick={() => void remove(item.id)}>Hapus dari simpan</button>
      </div>
    </article>
  ))}</div>;
}

export function MyItems() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<Item | null>(null);
  const [deletingId, setDeletingId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => { const response = await fetch("/api/my/items"); const data = await response.json(); if (response.ok) setItems(data.items); else setError(data.error); }, []);
  useEffect(() => { void load(); fetch("/api/categories").then((r) => r.ok ? r.json() : null).then((data) => setCategories(data?.categories ?? [])).catch(() => undefined); }, [load]);
  useEffect(() => {
    if (!confirmDeleteItem) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !deletingId) setConfirmDeleteItem(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDeleteItem, deletingId]);
  async function action(item: Item, action: "nonaktifkan" | "aktifkan") {
    setError(""); setNotice("");
    const response = await fetch(`/api/items/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }); const data = await response.json(); if (!response.ok) setError(data.error); else await load();
  }
  async function confirmRemove() {
    if (!confirmDeleteItem) return;
    const target = confirmDeleteItem;
    setError(""); setNotice(""); setDeletingId(target.id);
    try {
      const response = await fetch(`/api/items/${target.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.error ?? "Barang tidak dapat dihapus.");
      else {
        if (editing === target.id) setEditing("");
        setConfirmDeleteItem(null);
        setNotice(`"${target.nama}" (${target.kecamatan}) berhasil dihapus.`);
        await load();
      }
    } catch { setError("Koneksi terputus. Barang belum dapat dihapus."); }
    finally { setDeletingId(""); }
  }
  async function edit(event: FormEvent<HTMLFormElement>, item: Item) {
    event.preventDefault(); setNotice("");
    const response = await fetch(`/api/items/${item.id}`, { method: "PATCH", body: new FormData(event.currentTarget) }); const data = await response.json(); if (!response.ok) setError(data.error); else { setError(""); setEditing(""); await load(); }
  }
  function toggleEdit(item: Item) {
    if (editing === item.id) { setEditing(""); return; }
    setEditing(item.id); setEditCategoryId(item.category.id ?? "");
  }
  if (!items.length && error) return <div className="notice error">{error}</div>;
  if (!items.length) return <div className="list-stack">{notice && <div className="notice" role="status">{notice}</div>}<div className="empty">Anda belum menambahkan barang. <Link href="/barang/tambah">Mulai dari barang pertama →</Link></div></div>;
  return <>
    <div className="list-stack">
      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      {items.map((item) => <article className="panel" key={item.id}>
        <div className="row-card"><div className="my-item-summary">{item.images[0]?.path && <div className="my-item-thumb"><Image src={item.images[0].path} alt={`Foto ${item.nama}`} fill unoptimized sizes="64px" style={{ objectFit: "cover" }} /></div>}<div className="form-stack" style={{ gap: 8 }}><span className={`status-stamp ${["MENUNGGU_MODERASI", "DITOLAK"].includes(item.status) ? "attention" : ""}`}>{statusName[item.status]}</span><h3>{item.nama}</h3><p className="small muted">{item.category.nama} · {conditionName[item.kondisi]} · {item.kecamatan}</p>{item.status === "DITOLAK" && <p className="small">Alasan: {item.alasanPenolakan || "Silakan periksa kembali ketentuan barang."}</p>}</div></div><div className="button-row">{["TERSEDIA", "MENUNGGU_MODERASI", "DITOLAK"].includes(item.status) && <button className="btn btn-outline" onClick={() => toggleEdit(item)}>{item.status === "DITOLAK" ? "Perbaiki & kirim ulang" : "Edit"}</button>}{item.status === "TERSEDIA" && <button className="btn btn-quiet" onClick={() => void action(item, "nonaktifkan")}>Nonaktifkan</button>}{item.status === "DINONAKTIFKAN" && <button className="btn btn-outline" onClick={() => void action(item, "aktifkan")}>Aktifkan kembali</button>}{["MENUNGGU_MODERASI", "TERSEDIA", "DITOLAK", "DINONAKTIFKAN"].includes(item.status) && <button className="btn btn-danger" disabled={deletingId === item.id} onClick={() => { setError(""); setConfirmDeleteItem(item); }}>Hapus</button>}</div></div>
        {editing === item.id && <form className="form-stack" onSubmit={(event) => void edit(event, item)}>
          <div className="form-grid"><div className="field"><label>Nama barang</label><input name="nama" required minLength={3} maxLength={100} defaultValue={item.nama} /></div><div className="field"><label>Kategori</label><select name="categoryId" required value={editCategoryId} onChange={(event) => setEditCategoryId(event.target.value)}>{categories.map((category) => <option key={category.id} value={category.id}>{category.parentId ? `— ${category.nama}` : category.nama}</option>)}</select></div></div>
          <div className="field"><label>Deskripsi</label><textarea name="deskripsi" required minLength={20} maxLength={3000} defaultValue={item.deskripsi} /></div>
          <div className="form-grid"><div className="field"><label>Barang yang diinginkan</label><input name="barangDiinginkan" required minLength={3} maxLength={300} defaultValue={item.barangDiinginkan} /></div><div className="field"><label>Kondisi</label><select name="kondisi" required defaultValue={item.kondisi}><option value="BARU">Baru</option><option value="SEPERTI_BARU">Seperti Baru</option><option value="BAIK">Baik</option><option value="CUKUP_LAYAK">Cukup Layak</option></select></div></div>
          <div className="field"><label>Tingkat Nilai Guna (1–5)</label><select name="nilaiGuna" defaultValue={String(clampTier(item.nilaiGuna))}>{VALUE_TIERS.map((entry) => <option key={entry.tier} value={entry.tier}>Tingkat {entry.tier} · {entry.label}</option>)}</select></div>
          <div className="form-stack"><span className="small muted">Lokasi barang</span><LocationFields initial={{ provinsi: item.provinsi ?? "", kota: item.kota ?? "", kecamatan: item.kecamatan }} includeKelurahan={false} /></div>
          <div className="field"><label>Ganti semua foto (opsional, maksimal 5 · 10 MB per foto)</label><input name="foto" type="file" accept="image/jpeg,image/png,image/webp" multiple /></div>
          <div className="button-row"><button className="btn">{item.status === "DITOLAK" ? "Kirim ulang untuk moderasi" : "Simpan perubahan"}</button><button type="button" className="btn btn-quiet" onClick={() => setEditing("")}>Batal</button></div>
        </form>}
      </article>)}
    </div>

    {confirmDeleteItem && (
      <div
        className="delete-modal-backdrop"
        role="presentation"
        onClick={() => { if (!deletingId) setConfirmDeleteItem(null); }}
      >
        <div
          className="delete-modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="delete-modal-header">
            <span className="delete-modal-icon" aria-hidden="true"><Trash2 size={20} /></span>
            <div className="delete-modal-copy">
              <h3 id="delete-modal-title">Hapus barang ini?</h3>
              <p>Barang dan foto yang terunggah akan dihapus permanen dan tidak bisa dikembalikan.</p>
            </div>
          </div>

          <div className="delete-modal-preview">
            {confirmDeleteItem.images[0]?.path && (
              <div className="my-item-thumb">
                <Image src={confirmDeleteItem.images[0].path} alt={`Foto ${confirmDeleteItem.nama}`} fill unoptimized sizes="56px" style={{ objectFit: "cover" }} />
              </div>
            )}
            <div className="delete-modal-preview-info">
              <strong>{confirmDeleteItem.nama}</strong>
              <span>{confirmDeleteItem.category.nama} · {conditionName[confirmDeleteItem.kondisi]} · {confirmDeleteItem.kecamatan}</span>
            </div>
          </div>

          <div className="delete-modal-actions">
            <button type="button" className="btn btn-quiet" autoFocus disabled={!!deletingId} onClick={() => setConfirmDeleteItem(null)}>
              Batal
            </button>
            <button type="button" className="btn btn-danger-solid" disabled={!!deletingId} onClick={() => void confirmRemove()}>
              {deletingId ? "Menghapus…" : "Ya, Hapus Barang"}
            </button>
          </div>
        </div>
      </div>
    )}
  </>;
}
