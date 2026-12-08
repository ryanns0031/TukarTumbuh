"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, CircleUserRound, Search, ShieldCheck } from "lucide-react";

type WelcomeData = { user?: { nama: string }; profile?: { provinsi?: string; kecamatan?: string } | null };
export function WelcomeWorkspace() {
  const [data, setData] = useState<WelcomeData | null>(null);
  useEffect(() => { fetch("/api/auth/me").then((response) => response.ok ? response.json() : null).then(setData).catch(() => setData(null)); }, []);
  const hasLocation = Boolean(data?.profile?.provinsi && data?.profile?.kecamatan);
  return <div className="container section welcome-workspace">
    <div className="page-heading"><span className="eyebrow">Beranda anggota</span><h1 style={{ fontSize: "clamp(2.8rem,6vw,5rem)" }}>Halo{data?.user?.nama ? `, ${data.user.nama.split(" ")[0]}` : ""}. Siap bertukar?</h1><p>Barang yang Anda miliki bisa jadi hal yang sedang dicari orang lain.</p></div>
    {!hasLocation && <aside className="onboarding-location"><div className="onboarding-icon"><CircleUserRound size={21} /></div><div><strong>Lengkapi domisili untuk memulai</strong><p className="small">Domisili membantu menemukan barang dan pasangan barter di sekitar. Alamat rinci tetap privat.</p></div><Link className="btn btn-outline" href="/profil">Lengkapi profil <ArrowRight size={15} /></Link></aside>}
    <section className="onboarding-panel"><div className="onboarding-intro"><span className="eyebrow">Mulai dalam tiga langkah</span><h2>Perjalanan barter Anda.</h2><p className="small muted">Anda tetap menentukan apa yang ditawarkan dan bagaimana barang berpindah.</p></div><div className="onboarding-steps">
      <article><span className={`step-number ${hasLocation ? "step-done" : ""}`}>{hasLocation ? <Check size={16} /> : "01"}</span><div><h3>Atur domisili</h3><p>Wilayah dipakai untuk pencarian terdekat.</p><Link href="/profil">Buka profil <ArrowRight size={13} /></Link></div></article>
      <article><span className="step-number">02</span><div><h3>Tawarkan barang</h3><p>Unggah foto dan ceritakan kondisi barang dengan jujur.</p><Link href="/barang/tambah">Tambah barang <ArrowRight size={13} /></Link></div></article>
      <article><span className="step-number">03</span><div><h3>Temukan pasangan tukar</h3><p>Sepakati barter lewat chat, lalu konfirmasi setelah memeriksa barang.</p><Link href="/katalog">Jelajahi katalog <ArrowRight size={13} /></Link></div></article>
    </div></section>
    <div className="grid grid-3 welcome-shortcuts"><Link className="panel form-stack" href="/katalog"><Search size={19} color="var(--leaf)" /><h3>Cari barang</h3><p className="muted">Temukan barang dari kategori, kondisi, dan wilayah.</p></Link><Link className="panel form-stack" href="/barang-saya"><BookOpen size={19} color="var(--leaf)" /><h3>Kelola barang saya</h3><p className="muted">Lihat status moderasi dan penawaran milik Anda.</p></Link><Link className="panel form-stack" href="/dampak"><ShieldCheck size={19} color="var(--leaf)" /><h3>Kenali cara aman</h3><p className="muted">Pilih tempat umum untuk COD dan jaga informasi pribadi.</p></Link></div>
  </div>;
}
