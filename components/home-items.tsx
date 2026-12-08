"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, House, Monitor, PackageOpen, Shirt, Volleyball } from "lucide-react";
import { representativePhoto } from "@/lib/demo-photos";

type Item = { id: string; nama: string; kondisi: string; kecamatan: string; barangDiinginkan: string; category: { id: string; nama: string }; images?: { path: string }[]; user?: { nama: string } };
const categoryIcons = [BookOpen, Shirt, House, Monitor, PackageOpen, Volleyball];
const categoryLinks = [
  ["Buku dan pendidikan", "cat-buku"], ["Pakaian dan aksesori", "cat-pakaian"], ["Perlengkapan rumah", "cat-rumah"],
  ["Elektronik", "cat-elektronik"], ["Perlengkapan sekolah", "cat-sekolah"], ["Olahraga dan hobi", "cat-olahraga"],
] as const;

function HomeItemCard({ item }: { item: Item }) {
  return <article className="home-item"><Link href={`/barang/${item.id}`}>
    <div className="home-item-art">{item.images?.[0]?.path ? <Image src={item.images[0].path} alt={item.nama} fill unoptimized sizes="(max-width: 640px) 46vw, 23vw" style={{ objectFit: "cover" }} /> : <Image src={representativePhoto(item.category?.id ?? item.category?.nama, item.id)} alt={item.nama} fill sizes="(max-width: 640px) 46vw, 23vw" style={{ objectFit: "cover" }} />}
      <span className="home-item-tag">{item.category?.nama ?? "Barang layak pakai"}</span>
    </div>
    <div className="home-item-copy"><span className="home-item-condition">{item.kondisi.replaceAll("_", " ")} · {item.kecamatan}</span><h3>{item.nama}</h3><p>Ingin ditukar dengan <strong>{item.barangDiinginkan}</strong></p><span className="home-item-link">Lihat barang <ArrowRight size={14} /></span></div>
  </Link></article>;
}

export function HomeItems() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { fetch("/api/items?limit=15").then((response) => response.json()).then((data) => setItems(data.items ?? [])).catch(() => setItems([])); }, []);
  const recommendations = items.slice(9, 15);
  return <div className="home-shop-layout">
    <aside className="home-shop-sidebar" aria-label="Jelajahi kategori">
      <div className="shop-filter-heading"><span className="eyebrow">Jelajahi</span><h2>Kategori</h2></div>
      <nav className="home-categories">{categoryLinks.map(([label, id], index) => { const Icon = categoryIcons[index]; return <Link key={id} href={`/katalog?kategori=${id}`} className="category-link"><span className="category-icon"><Icon size={18} strokeWidth={1.6} /></span><span>{label}</span><ArrowRight className="category-arrow" size={14} /></Link>; })}</nav>
      <div className="shop-sidebar-note"><span>01 / 06</span><p>Barang yang masih baik, siap menemukan pemilik baru.</p><Link href="/katalog">Semua barang <ArrowRight size={13} /></Link></div>
    </aside>

    <div className="home-shop-results">
      <section className="home-featured">
        <div className="home-section-heading"><div><span className="eyebrow">Tersedia untuk ditukar</span><h2>Barang terbaru</h2></div><Link href="/katalog" className="text-link">Lihat semua <ArrowRight size={15} /></Link></div>
        {items.length ? <div className="home-item-grid">{items.slice(0, 9).map((item) => <HomeItemCard key={item.id} item={item} />)}</div> : <div className="home-empty"><PackageOpen size={26} strokeWidth={1.4} /><p>Belum ada barang yang tampil. Coba lihat katalog atau kembali lagi nanti.</p><Link href="/katalog" className="text-link">Buka katalog <ArrowRight size={14} /></Link></div>}
      </section>
      {recommendations.length > 0 && <section className="home-recommendations">
        <div className="home-section-heading"><div><span className="eyebrow">Pilihan lain untuk Anda</span><h2>Jelajahi rekomendasi</h2></div><Link href="/katalog" className="text-link">Lihat katalog <ArrowRight size={15} /></Link></div>
        <div className="home-recommendation-track">{recommendations.map((item) => <HomeItemCard key={item.id} item={item} />)}</div>
      </section>}
    </div>
  </div>;
}
