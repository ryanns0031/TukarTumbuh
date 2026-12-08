"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Compass,
  Dumbbell,
  Home,
  Laptop,
  MapPin,
  Package,
  Shirt,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { representativePhoto } from "@/lib/demo-photos";

type Category = { id: string; parentId: string | null; nama: string };
type District = { id: string; nama: string; kota: string | null; provinsi: string | null; jumlahBarang: number };
type PreviewItem = {
  id: string;
  nama: string;
  kondisi: string;
  kecamatan: string;
  images: { path: string }[];
  category: { id?: string; nama: string };
};

type VisualCard = {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  image: string;
  unoptimized?: boolean;
};

type RailEntry = {
  id: string;
  label: string;
  kind: "new" | "nearby" | "condition" | "category";
  categoryId?: string;
};

const CONDITIONS: { key: string; label: string }[] = [
  { key: "BARU", label: "Baru" },
  { key: "SEPERTI_BARU", label: "Seperti baru" },
  { key: "BAIK", label: "Baik" },
  { key: "CUKUP_LAYAK", label: "Cukup layak" },
];

const CONDITION_LABEL: Record<string, string> = {
  BARU: "Baru",
  SEPERTI_BARU: "Seperti baru",
  BAIK: "Baik",
  CUKUP_LAYAK: "Cukup layak",
};

function categoryIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("buku") || lower.includes("pendidikan")) return <BookOpen size={15} aria-hidden="true" />;
  if (lower.includes("pakaian") || lower.includes("fesyen") || lower.includes("tas")) return <Shirt size={15} aria-hidden="true" />;
  if (lower.includes("rumah") || lower.includes("dapur") || lower.includes("dekor")) return <Home size={15} aria-hidden="true" />;
  if (lower.includes("elektronik") || lower.includes("audio") || lower.includes("gawai")) return <Laptop size={15} aria-hidden="true" />;
  if (lower.includes("olahraga") || lower.includes("hobi")) return <Dumbbell size={15} aria-hidden="true" />;
  return <Package size={15} aria-hidden="true" />;
}

export type MegaNavKey = "katalog" | "pakaian" | "rumah" | "gawai";

const NAV_CATEGORY_MATCHERS: Record<Exclude<MegaNavKey, "katalog">, RegExp> = {
  pakaian: /(pakaian|fesyen|tas|kemeja|aksesori)/i,
  rumah: /(rumah|dapur|dekor|perlengkapan)/i,
  gawai: /(elektronik|gawai|audio|komputer)/i,
};

export function CatalogMegaMenu({
  open,
  activeNavKey = "katalog",
  onClose,
  onMouseEnter,
  onMouseLeave,
}: {
  open: boolean;
  activeNavKey?: MegaNavKey;
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [activeRailId, setActiveRailId] = useState<string>("new");

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    void Promise.all([
      fetch("/api/categories").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/regions").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/items?limit=12").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([catData, regData, itemData]) => {
      if (cancelled) return;
      setCategories(catData?.categories ?? []);
      const sortedDistricts = [...(regData?.kecamatan ?? [])].sort(
        (a: District, b: District) => b.jumlahBarang - a.jumlahBarang || a.nama.localeCompare(b.nama, "id"),
      );
      setDistricts(sortedDistricts);
      setItems(itemData?.items ?? []);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [open, loaded]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const parents = useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  useEffect(() => {
    if (!open) return;
    if (activeNavKey === "katalog") {
      setActiveRailId("new");
      return;
    }
    const matcher = NAV_CATEGORY_MATCHERS[activeNavKey];
    const matchedParent = parents.find((p) => matcher.test(p.nama) || matcher.test(p.id));
    if (matchedParent) {
      setActiveRailId(matchedParent.id);
    } else {
      setActiveRailId("new");
    }
  }, [open, activeNavKey, parents]);

  const rails: RailEntry[] = useMemo(
    () => [
      { id: "new", label: "Barang Baru", kind: "new" },
      { id: "nearby", label: "Terdekat (BFS)", kind: "nearby" },
      { id: "condition", label: "Kondisi Pilihan", kind: "condition" },
      ...parents.map((p) => ({
        id: p.id,
        label: p.nama,
        kind: "category" as const,
        categoryId: p.id,
      })),
    ],
    [parents],
  );

  const activeRail = rails.find((r) => r.id === activeRailId) ?? rails[0];

  const topDistricts = useMemo(() => districts.slice(0, 6), [districts]);

  const { panelTitle, viewAllHref, col1Title, col1Links, col2Title, col2Links, cards } = useMemo(() => {
    if (activeRail.kind === "nearby") {
      const districtCards: VisualCard[] = topDistricts.map((d, idx) => {
        const sampleCat = parents[idx % Math.max(parents.length, 1)];
        return {
          key: d.id,
          href: `/katalog?kecamatanId=${encodeURIComponent(d.id)}&radius=1`,
          title: d.nama,
          subtitle: `${d.jumlahBarang} barang${d.kota ? ` · ${d.kota}` : ""}`,
          image: representativePhoto(sampleCat?.nama ?? "cat-rumah"),
        };
      });
      return {
        panelTitle: "Terdekat (BFS)",
        viewAllHref: "/katalog",
        col1Title: "Kecamatan Aktif",
        col1Links: topDistricts.map((d) => ({
          key: d.id,
          label: `${d.nama}${d.jumlahBarang ? ` (${d.jumlahBarang})` : ""}`,
          href: `/katalog?kecamatanId=${encodeURIComponent(d.id)}&radius=1`,
        })),
        col2Title: "Jangkauan Radius",
        col2Links: topDistricts[0]
          ? [
              { key: "r0", label: "Kecamatan yang sama", href: `/katalog?kecamatanId=${encodeURIComponent(topDistricts[0].id)}&radius=0` },
              { key: "r1", label: "Sampai 1 kecamatan (BFS)", href: `/katalog?kecamatanId=${encodeURIComponent(topDistricts[0].id)}&radius=1` },
              { key: "r2", label: "Sampai 2 kecamatan (BFS)", href: `/katalog?kecamatanId=${encodeURIComponent(topDistricts[0].id)}&radius=2` },
              { key: "r3", label: "Sampai 3 kecamatan (BFS)", href: `/katalog?kecamatanId=${encodeURIComponent(topDistricts[0].id)}&radius=3` },
            ]
          : [{ key: "all-loc", label: "Jelajahi semua wilayah", href: "/katalog" }],
        cards: districtCards,
      };
    }

    if (activeRail.kind === "condition") {
      const preferredItems = items.filter((item) => item.kondisi === "BARU" || item.kondisi === "SEPERTI_BARU");
      const sourceItems = (preferredItems.length >= 3 ? preferredItems : items).slice(0, 6);
      const conditionCards: VisualCard[] = sourceItems.map((item) => ({
        key: item.id,
        href: `/barang/${item.id}`,
        title: item.nama,
        subtitle: CONDITION_LABEL[item.kondisi] ?? item.kondisi,
        image: item.images?.[0]?.path || representativePhoto(item.category?.nama),
        unoptimized: !!item.images?.[0]?.path,
      }));
      return {
        panelTitle: "Kondisi Pilihan",
        viewAllHref: "/katalog?kondisi=SEPERTI_BARU",
        col1Title: "Filter Kondisi",
        col1Links: CONDITIONS.map((c) => ({
          key: c.key,
          label: c.label,
          href: `/katalog?kondisi=${encodeURIComponent(c.key)}`,
        })),
        col2Title: "Kategori Utama",
        col2Links: parents.slice(0, 6).map((p) => ({
          key: p.id,
          label: p.nama,
          href: `/katalog?kategori=${encodeURIComponent(p.id)}&kondisi=SEPERTI_BARU`,
        })),
        cards: conditionCards,
      };
    }

    if (activeRail.kind === "category" && activeRail.categoryId) {
      const children = categories.filter((c) => c.parentId === activeRail.categoryId);
      const childIds = new Set([activeRail.categoryId, ...children.map((c) => c.id)]);
      const matchingItems = items.filter((item) => item.category?.id && childIds.has(item.category.id));

      const visualCards: VisualCard[] = matchingItems.length
        ? matchingItems.slice(0, 6).map((item) => ({
            key: item.id,
            href: `/barang/${item.id}`,
            title: item.nama,
            subtitle: item.kecamatan,
            image: item.images?.[0]?.path || representativePhoto(item.category?.nama),
            unoptimized: !!item.images?.[0]?.path,
          }))
        : (children.length ? children : [{ id: activeRail.categoryId, parentId: null, nama: activeRail.label }])
            .slice(0, 6)
            .map((cat) => ({
              key: cat.id,
              href: `/katalog?kategori=${encodeURIComponent(cat.id)}`,
              title: cat.nama,
              subtitle: activeRail.label,
              image: representativePhoto(cat.nama),
            }));

      return {
        panelTitle: activeRail.label,
        viewAllHref: `/katalog?kategori=${encodeURIComponent(activeRail.categoryId)}`,
        col1Title: children.length ? "Subkategori" : "Jelajahi",
        col1Links: children.length
          ? children.map((c) => ({
              key: c.id,
              label: c.nama,
              href: `/katalog?kategori=${encodeURIComponent(c.id)}`,
            }))
          : [{ key: activeRail.categoryId, label: `Semua ${activeRail.label}`, href: `/katalog?kategori=${encodeURIComponent(activeRail.categoryId)}` }],
        col2Title: "Berdasarkan Kondisi",
        col2Links: CONDITIONS.map((c) => ({
          key: c.key,
          label: c.label,
          href: `/katalog?kategori=${encodeURIComponent(activeRail.categoryId!)}&kondisi=${encodeURIComponent(c.key)}`,
        })),
        cards: visualCards,
      };
    }

    // Default: "Barang Baru"
    const latestCards: VisualCard[] = items.length
      ? items.slice(0, 6).map((item) => ({
          key: item.id,
          href: `/barang/${item.id}`,
          title: item.nama,
          subtitle: item.category?.nama ?? item.kecamatan,
          image: item.images?.[0]?.path || representativePhoto(item.category?.nama),
          unoptimized: !!item.images?.[0]?.path,
        }))
      : parents.slice(0, 6).map((p) => ({
          key: p.id,
          href: `/katalog?kategori=${encodeURIComponent(p.id)}`,
          title: p.nama,
          subtitle: "Kategori barter",
          image: representativePhoto(p.nama),
        }));

    return {
      panelTitle: "Katalog",
      viewAllHref: "/katalog",
      col1Title: "Kategori Utama",
      col1Links: parents.slice(0, 6).map((p) => ({
        key: p.id,
        label: p.nama,
        href: `/katalog?kategori=${encodeURIComponent(p.id)}`,
      })),
      col2Title: "Kecamatan Populer",
      col2Links: topDistricts.slice(0, 6).map((d) => ({
        key: d.id,
        label: d.nama,
        href: `/katalog?kecamatanId=${encodeURIComponent(d.id)}&radius=1`,
      })),
      cards: latestCards,
    };
  }, [activeRail, categories, items, parents, topDistricts]);

  if (!open) return null;

  return (
    <>
      <div className="mega-backdrop" aria-hidden="true" onClick={onClose} />
      <div
        id="catalog-mega-menu"
        className="mega-shell"
        role="region"
        aria-label="Menu cepat katalog"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        <div className="mega-panel">
          <div className="mega-header">
            <div className="mega-header-title">
              <h2>{panelTitle}</h2>
              <Link href={viewAllHref} className="mega-view-all" onClick={onClose}>
                Lihat semua <ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <button type="button" className="mega-close" aria-label="Tutup menu katalog" onClick={onClose}>
              <X size={16} />
            </button>
          </div>

          <div className="mega-body">
            <div className="mega-rail" role="tablist" aria-label="Kategori katalog">
              {rails.map((entry) => {
                const isActive = entry.id === activeRail.id;
                const icon =
                  entry.kind === "new" ? (
                    <Sparkles size={15} aria-hidden="true" />
                  ) : entry.kind === "nearby" ? (
                    <MapPin size={15} aria-hidden="true" />
                  ) : entry.kind === "condition" ? (
                    <Star size={15} aria-hidden="true" />
                  ) : (
                    categoryIcon(entry.label)
                  );
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`mega-rail-item${isActive ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveRailId(entry.id)}
                    onFocus={() => setActiveRailId(entry.id)}
                    onClick={() => setActiveRailId(entry.id)}
                  >
                    <span className="mega-rail-icon">{icon}</span>
                    <span className="mega-rail-label">{entry.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mega-columns">
              <div className="mega-col">
                <h3>
                  <Compass size={14} aria-hidden="true" /> {col1Title}
                </h3>
                <ul>
                  {col1Links.length ? (
                    col1Links.map((link) => (
                      <li key={link.key}>
                        <Link href={link.href} onClick={onClose}>
                          {link.label}
                        </Link>
                      </li>
                    ))
                  ) : (
                    <li className="mega-empty-hint">{loaded ? "Belum ada subkategori" : "Memuat kategori…"}</li>
                  )}
                </ul>
              </div>

              <div className="mega-col">
                <h3>{col2Title}</h3>
                <ul>
                  {col2Links.length ? (
                    col2Links.map((link) => (
                      <li key={link.key}>
                        <Link href={link.href} onClick={onClose}>
                          {link.label}
                        </Link>
                      </li>
                    ))
                  ) : (
                    <li className="mega-empty-hint">{loaded ? "Semua wilayah tersedia" : "Memuat wilayah…"}</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="mega-visual-grid" aria-label="Sorotan katalog">
              {cards.length ? (
                cards.map((card) => (
                  <Link key={card.key} href={card.href} className="mega-card" onClick={onClose}>
                    <Image
                      src={card.image}
                      alt={card.title}
                      fill
                      unoptimized={card.unoptimized}
                      sizes="160px"
                      style={{ objectFit: "cover" }}
                    />
                    <span className="mega-card-shade" aria-hidden="true" />
                    <span className="mega-card-caption">
                      <strong>{card.title}</strong>
                      <small>{card.subtitle}</small>
                    </span>
                  </Link>
                ))
              ) : (
                <div className="mega-visual-loading">{loaded ? "Belum ada barang tersedia." : "Memuat sorotan barang…"}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
