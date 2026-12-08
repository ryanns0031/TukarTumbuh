import { Suspense } from "react";
import { ReportForm } from "@/components/report-form";
export default function ReportPage() { return <div className="container section"><div className="page-heading"><span className="eyebrow">Laporan komunitas</span><h1 style={{ fontSize: "clamp(2.5rem,6vw,4.7rem)" }}>Bantu jaga ruang ini.</h1><p>Laporan akan ditinjau tim admin. Sertakan alasan yang jelas.</p></div><Suspense fallback={<div className="empty">Memuat formulir…</div>}><ReportForm /></Suspense></div>; }
