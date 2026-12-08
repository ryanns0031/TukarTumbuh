import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { HomeItems } from "@/components/home-items";
import { representativePhoto } from "@/lib/demo-photos";

export default function LandingPage() {
  return <>
    <section className="shop-hero" aria-label="Temukan kehidupan baru untuk barang layak pakai">
      <Image src={representativePhoto("cat-rumah")} alt="Ruang rumah dengan barang yang bisa digunakan kembali" fill priority sizes="100vw" />
      <div className="shop-hero-shade" />
      <span className="shop-hero-word" aria-hidden="true">Tukar <em>Tumbuh</em></span>
      <div className="shop-hero-copy"><span>PLATFORM TUKAR BARANG LAYAK PAKAI</span><strong>Barang baik,<br />cerita baru.</strong></div>
    </section>

    <main className="storefront container">
      <section className="storefront-panel">
        <header className="storefront-heading">
          <div><span className="eyebrow">Tanpa jual beli · saling bertukar</span><h1>Temukan barang untuk ditukar</h1><p>Barang yang masih layak bisa menemukan pemilik dan cerita berikutnya.</p></div>
          <form action="/katalog" method="get" className="storefront-search"><Search size={17} aria-hidden="true" /><input name="q" placeholder="Cari buku, pakaian, barang rumah…" aria-label="Cari barang di katalog" /><button type="submit" aria-label="Cari barang"><ArrowRight size={17} /></button></form>
        </header>
        <HomeItems />
      </section>
      <section className="storefront-cta"><div><span>SIAP MEMINDAHKAN MANFAAT?</span><h2>Barang baikmu mungkin sedang dicari seseorang.</h2><p>Unggah barang layak pakai dan ajak anggota lain bertukar.</p></div><Link className="btn" href="/barang/tambah">Tawarkan barang <ArrowRight size={16} /></Link></section>
    </main>
  </>;
}
