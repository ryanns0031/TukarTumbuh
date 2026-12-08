"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus, Bell, LogOut, Menu, Search, X, RotateCcw, ChevronDown, Heart } from "lucide-react";
import { CatalogMegaMenu, type MegaNavKey } from "@/components/catalog-mega-menu";

const MEGA_NAV_ITEMS: { key: MegaNavKey; label: string; href: string }[] = [
  { key: "katalog", label: "Katalog", href: "/katalog" },
];

type User = { nama: string; role: "USER" | "ADMIN" };
export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  const [undo, setUndo] = useState<{ tersedia: boolean; label: string | null }>({ tersedia: false, label: null });
  const [undoMessage, setUndoMessage] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeMegaKey, setActiveMegaKey] = useState<MegaNavKey>("katalog");
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const cancelCloseMega = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);
  const openMega = useCallback((key?: MegaNavKey) => {
    cancelCloseMega();
    if (key) setActiveMegaKey(key);
    setMegaOpen(true);
  }, [cancelCloseMega]);
  const scheduleCloseMega = useCallback(() => {
    cancelCloseMega();
    closeTimer.current = window.setTimeout(() => {
      setMegaOpen(false);
      closeTimer.current = null;
    }, 160);
  }, [cancelCloseMega]);
  const closeMegaNow = useCallback(() => {
    cancelCloseMega();
    setMegaOpen(false);
  }, [cancelCloseMega]);
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/katalog" && pathname.startsWith("/barang/") && !pathname.startsWith("/barang/tambah")) return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const navLink = (href: string, label: string, className?: string) => (
    <Link
      href={href}
      className={className}
      aria-current={isActive(href) ? "page" : undefined}
      onMouseEnter={closeMegaNow}
    >
      {label}
    </Link>
  );
  const refreshAccount = useCallback(async () => {
    const data = await fetch("/api/auth/me").then((response) => response.ok ? response.json() : null);
    if (!data?.user) { setUser(null); setUnread(0); setUndo({ tersedia: false, label: null }); return; }
    setUser(data.user);
    const [notifications, undoState] = await Promise.all([
      fetch("/api/notifications").then((response) => response.ok ? response.json() : null),
      fetch("/api/undo").then((response) => response.ok ? response.json() : null),
    ]);
    setUnread(notifications?.notifications?.filter((item: { sudahDibaca: boolean }) => !item.sudahDibaca).length ?? 0);
    setUndo({ tersedia: !!undoState?.tersedia, label: undoState?.label ?? null });
  }, []);
  useEffect(() => {
    setMobileOpen(false);
    closeMegaNow();
    void refreshAccount().catch(() => undefined);
    const timer = window.setInterval(() => { void refreshAccount().catch(() => undefined); }, 30000);
    return () => { window.clearInterval(timer); cancelCloseMega(); };
  }, [pathname, refreshAccount, closeMegaNow, cancelCloseMega]);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 24 : y > 96));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); setUnread(0); setUndo({ tersedia: false, label: null }); router.push("/"); router.refresh(); }
  async function undoAction() {
    setUndoMessage("");
    const response = await fetch("/api/undo", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setUndoMessage(data.error ?? "Tindakan terakhir tidak dapat dibatalkan.");
    else { setUndoMessage("Tindakan terakhir dibatalkan."); router.refresh(); }
    await refreshAccount().catch(() => undefined);
  }
  return <header className={`site-header${megaOpen ? " has-mega-open" : ""}${scrolled && !mobileOpen ? " is-scrolled" : ""}`}>
    <Link href="/" className="brand" aria-label="Beranda TukarTumbuh">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="34" height="34" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="40" height="40" rx="11" fill="#4A2E6B" />
          <path d="M9 12.5H21.5M15.25 12.5V28" stroke="#FBF9FF" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M18.5 18.5H31M24.75 18.5V28" stroke="#9EE2CC" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      </span>
      <span className="brand-name">Tukar<em>Tumbuh</em></span>
    </Link>
    <form action="/katalog" method="get" className="header-search"><Search size={16} /><input name="q" aria-label="Cari barang untuk ditukar" placeholder="Cari pakaian, perlengkapan rumah, gawai…" /><button aria-label="Cari barang"><Search size={16} /></button></form>
    <nav id="site-navigation" className={`nav-links${mobileOpen ? " mobile-open" : ""}`} aria-label="Navigasi utama">
      {navLink("/", "Beranda")}
      {MEGA_NAV_ITEMS.map((item) => {
        const isOpen = megaOpen && activeMegaKey === item.key;
        return (
          <div
            key={item.key}
            className={`mega-trigger-wrap${isOpen ? " is-mega-open" : ""}`}
            onMouseEnter={() => openMega(item.key)}
            onMouseLeave={scheduleCloseMega}
          >
            <Link
              href={item.href}
              className="mega-trigger-link"
              aria-current={item.key === "katalog" && isActive("/katalog") ? "page" : undefined}
              aria-expanded={isOpen}
              aria-controls="catalog-mega-menu"
              onClick={closeMegaNow}
            >
              <span>{item.label}</span>
              <ChevronDown size={13} className="mega-trigger-chevron" aria-hidden="true" />
            </Link>
          </div>
        );
      })}
      {user && <>{navLink("/barang/tambah", "Tawarkan barang")}{navLink("/barang-saya", "Barang saya")}{navLink("/tersimpan", "Tersimpan")}{navLink("/pengajuan/masuk", "Pengajuan masuk")}{navLink("/pengajuan/saya", "Pengajuan saya")}{navLink("/riwayat", "Riwayat")}{navLink("/profil", "Profil", "mobile-account-link")}{navLink("/notifikasi", `Notifikasi${unread ? ` · ${unread}` : ""}`, "mobile-account-link")}<button className="mobile-logout" type="button" onClick={() => void logout()}><LogOut size={15} /> Keluar dari akun</button></>}
      {user?.role === "ADMIN" && navLink("/admin", "Admin")}
    </nav>
    <div className="nav-actions">
      {user ? <><Link href="/tersimpan" className="header-icon-btn" aria-current={isActive("/tersimpan") ? "page" : undefined} aria-label="Barang tersimpan" title="Barang tersimpan"><Heart size={18} /></Link><Link href="/notifikasi" className="header-icon-btn" aria-current={isActive("/notifikasi") ? "page" : undefined} aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ""}`} title="Notifikasi"><Bell size={18} />{unread > 0 && <span className="notif-badge">{unread > 99 ? "99+" : unread}</span>}</Link>{undo.tersedia && <button className="btn btn-quiet header-undo" title={`Urungkan ${undo.label ?? "tindakan terakhir"}`} onClick={() => void undoAction()}><RotateCcw size={15} /> Urungkan</button>}<Link className="header-user" href="/profil" aria-current={isActive("/profil") ? "page" : undefined}>{user.nama}</Link><Link href="/barang/tambah" className="btn"><Plus size={16} />Tukar barang</Link><button className="btn btn-quiet" aria-label="Keluar" title="Keluar" onClick={() => void logout()}><LogOut size={16} /></button></> : <><Link className="header-user" href="/masuk" aria-current={isActive("/masuk") ? "page" : undefined}>Masuk</Link><Link href="/daftar" className="btn" aria-current={isActive("/daftar") ? "page" : undefined}>Gabung</Link></>}
    </div>
    <CatalogMegaMenu
      open={megaOpen}
      activeNavKey={activeMegaKey}
      onClose={closeMegaNow}
      onMouseEnter={() => openMega()}
      onMouseLeave={scheduleCloseMega}
    />
    {undoMessage && <span className="undo-feedback" role="status">{undoMessage}</span>}
    <button type="button" className="mobile-menu-toggle" aria-label={mobileOpen ? "Tutup navigasi" : "Buka navigasi"} aria-expanded={mobileOpen} aria-controls="site-navigation" onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X size={19} /> : <Menu size={19} />}</button>
  </header>;
}
