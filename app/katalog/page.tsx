import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Catalog } from "@/components/workspace-items";
import { representativePhoto } from "@/lib/demo-photos";
import { ArrowRight, RefreshCw, ShieldCheck, Truck } from "lucide-react";

export default function CatalogPage() {
  return <>
    <div className="catalog-promo-strip" aria-label="Informasi TukarTumbuh">
      <span><RefreshCw size={14} /> Tukar barang, bukan uang</span>
      <span><ShieldCheck size={14} /> Kesepakatan langsung antaranggota</span>
      <Link href="/dampak">Kenali cara barter aman <ArrowRight size={13} /></Link>
    </div>
    <section className="shop-catalog-hero">
      <Image src={representativePhoto("cat-buku")} alt="Rak buku dan barang yang siap dipertukarkan" fill priority sizes="100vw" />
      <div className="shop-hero-shade" />
      <div className="catalog-hero-copy"><span>KATALOG PERTUKARAN TUKARTUMBUH</span><h1>Barang baik,<br />babak baru.</h1><p>Temukan barang layak pakai dan ajukan pertukaran langsung dengan pemiliknya.</p></div>
      <div className="catalog-hero-note"><Truck size={17} /><span>COD atau kirim sesuai kesepakatan</span></div>
    </section>
    <main className="container catalog-page-shell"><Suspense fallback={<div className="empty">Memuat katalog…</div>}><Catalog /></Suspense></main>
  </>;
}
