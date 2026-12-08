import Link from "next/link";
import { RequestsPanel } from "@/components/workspace-exchanges";
export default function IncomingRequestsPage() { return <div className="container section"><div className="page-heading"><span className="eyebrow">Barter · Pengajuan masuk</span><h1 style={{ fontSize: "clamp(2.4rem,6vw,4.7rem)" }}>Ada yang tertarik.</h1><p>Periksa tawaran, tanyakan detail, dan sepakati pertukaran bersama.</p><Link className="text-link" href="/pengajuan/saya">Lihat pengajuan saya →</Link></div><RequestsPanel kind="masuk" /></div>; }
