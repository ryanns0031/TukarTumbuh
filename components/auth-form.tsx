"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { Eye, EyeOff } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
export function AuthForm({ mode }: { mode: "masuk" | "daftar" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch(`/api/auth/${mode === "masuk" ? "login" : "register"}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Permintaan belum dapat diproses."); return; }
      router.push("/beranda"); router.refresh();
    } catch { setError("Koneksi belum tersedia. Coba kembali sebentar lagi."); }
    finally { setBusy(false); }
  }
  async function signInGoogle() {
    setError(""); setBusy(true);
    try {
      const credential = await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
      const idToken = await credential.user.getIdToken();
      const response = await fetch("/api/auth/google", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Login Google belum dapat diproses."); return; }
      router.push("/beranda"); router.refresh();
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "auth/popup-closed-by-user") setError("Jendela masuk Google ditutup sebelum selesai.");
      else if (code === "auth/popup-blocked") setError("Peramban memblokir jendela Google. Izinkan pop-up lalu coba kembali.");
      else if (code === "auth/unauthorized-domain") setError("Domain website belum diizinkan untuk login Google. Tambahkan domain ini di Firebase Console.");
      else if (code === "auth/operation-not-allowed") setError("Login Google belum diaktifkan di Firebase Console.");
      else if (code === "auth/network-request-failed") setError("Koneksi ke Google terputus. Periksa internet lalu coba kembali.");
      else setError(error instanceof Error ? error.message : "Login Google belum dapat diproses.");
    } finally { setBusy(false); }
  }
  return <div className="auth-wrap">
    <div className="auth-note"><span className="eyebrow">Berbagi manfaat, bukan transaksi</span><h1>{mode === "masuk" ? "Selamat datang kembali." : "Barang baik punya banyak kehidupan."}</h1><p className="muted">TUKARTUMBUH mempertemukan barang layak pakai dengan orang yang masih membutuhkannya. Tanpa jual beli. Saling tukar, saling jaga.</p><Link href="/katalog" className="text-link">Lihat barang yang tersedia →</Link></div>
    <form className="panel form-stack" onSubmit={submit}>
      <div><span className="eyebrow">{mode === "masuk" ? "Akun anggota" : "Mulai bertukar"}</span><h2 style={{ fontSize: "2.2rem", marginTop: 8 }}>{mode === "masuk" ? "Masuk" : "Buat akun"}</h2></div>
      <button type="button" className="btn btn-outline google-button" disabled={busy} onClick={() => void signInGoogle()}><span aria-hidden="true" className="google-mark">G</span>{busy ? "Menghubungkan…" : "Lanjutkan dengan Google"}</button>
      <div className="auth-divider"><span>atau gunakan email</span></div>
      {mode === "daftar" && <div className="field"><label htmlFor="nama">Nama</label><input id="nama" name="nama" autoComplete="name" required minLength={2} maxLength={80} /></div>}
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="password">Kata sandi</label><div className="password-input"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "masuk" ? "current-password" : "new-password"} required minLength={mode === "daftar" ? 8 : 1} /><button className="password-toggle" type="button" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} title={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div></div>
      {mode === "masuk" && <Link className="text-link small" href="/lupa-kata-sandi">Lupa kata sandi?</Link>}
      {error && <div role="alert" className="notice error">{error}</div>}
      <button className="btn" disabled={busy}>{busy ? "Memproses…" : mode === "masuk" ? "Masuk ke akun" : "Daftar gratis"}</button>
      <p className="small muted">{mode === "masuk" ? "Belum punya akun? " : "Sudah terdaftar? "}<Link className="text-link" href={mode === "masuk" ? "/daftar" : "/masuk"}>{mode === "masuk" ? "Daftar di sini" : "Masuk"}</Link></p>
    </form>
  </div>;
}
