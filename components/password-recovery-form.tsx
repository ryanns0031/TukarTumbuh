"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, KeyRound, Mail, Save } from "lucide-react";

export function PasswordRecoveryForm({ mode }: { mode: "lupa" | "atur" }) {
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(mode === "lupa");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (mode === "atur") {
      setToken(new URLSearchParams(window.location.search).get("token") ?? "");
      setReady(true);
    }
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage(""); setResetUrl("");
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    if (mode === "atur" && password !== values.get("konfirmasi")) { setError("Ulangi kata sandi dengan benar."); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode === "lupa" ? "forgot-password" : "reset-password"}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "lupa" ? { email: values.get("email") } : { token, password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Permintaan belum dapat diproses."); return; }
      setMessage(data.message ?? "Berhasil.");
      setResetUrl(data.resetUrl ?? "");
      if (mode === "atur") setComplete(true);
    } catch { setError("Koneksi belum tersedia. Coba kembali sebentar lagi."); }
    finally { setBusy(false); }
  }

  return <div className="auth-wrap">
    <div className="auth-note"><span className="eyebrow">Keamanan akun</span><h1>{mode === "lupa" ? "Kembali ke akun Anda." : "Buat kata sandi baru."}</h1><p className="muted">{mode === "lupa" ? "Kami akan mengirim tautan sekali pakai ke email akun Anda. Tautan berlaku selama satu jam." : "Gunakan kata sandi minimal delapan karakter. Tautan hanya dapat dipakai satu kali."}</p><Link href="/masuk" className="text-link"><ArrowLeft size={15} /> Kembali ke halaman masuk</Link></div>
    <form className="panel form-stack" onSubmit={(event) => void submit(event)}>
      <div><span className="eyebrow">{mode === "lupa" ? "Pemulihan akun" : "Pembaruan akun"}</span><h2 style={{ fontSize: "2.2rem", marginTop: 8 }}>{mode === "lupa" ? "Lupa kata sandi" : "Atur ulang"}</h2></div>
      {mode === "lupa" ? <><p className="small muted">Masukkan email yang Anda gunakan saat bergabung.</p><div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div></> : !ready ? <div className="empty">Memeriksa tautan…</div> : !token ? <div className="notice error">Tautan tidak lengkap. Minta tautan pemulihan baru.</div> : !complete && <><div className="field"><label htmlFor="password">Kata sandi baru</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={100} required /></div><div className="field"><label htmlFor="konfirmasi">Ulangi kata sandi baru</label><input id="konfirmasi" name="konfirmasi" type="password" autoComplete="new-password" minLength={8} maxLength={100} required /></div></>}
      {error && <div role="alert" className="notice error">{error}</div>}{message && <div role="status" className="notice">{message}</div>}
      {resetUrl && <div className="notice"><strong>Tautan lokal untuk pengembangan:</strong><br /><Link className="text-link" href={resetUrl}>Buka halaman atur ulang kata sandi →</Link></div>}
      {complete ? <Link className="btn" href="/masuk"><KeyRound size={16} />Masuk dengan kata sandi baru</Link> : <button className="btn" disabled={busy || !ready || (mode === "atur" && !token)}>{mode === "lupa" ? <Mail size={16} /> : <Save size={16} />}{busy ? "Memproses…" : mode === "lupa" ? "Kirim tautan pemulihan" : "Simpan kata sandi baru"}</button>}
      {mode === "lupa" && <p className="small muted">Belum memiliki akun? <Link className="text-link" href="/daftar">Buat akun</Link></p>}
    </form>
  </div>;
}
