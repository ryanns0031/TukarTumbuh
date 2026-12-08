import Link from "next/link";
import { RequestsPanel } from "@/components/workspace-exchanges";
export default function MyRequestsPage() { return <div className="container section"><div className="page-heading"><span className="eyebrow">Barter · Pengajuan saya</span><h1 style={{ fontSize: "clamp(2.4rem,6vw,4.7rem)" }}>Langkah pertukaran Anda.</h1><p>Lihat perkembangan tawaran, lanjutkan percakapan, dan konfirmasi saat barang sudah diperiksa.</p><Link className="text-link" href="/pengajuan/masuk">Periksa pengajuan masuk →</Link></div><RequestsPanel kind="saya" /></div>; }
