import type { Metadata } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "TUKARTUMBUH — Barang berpindah, manfaat bertumbuh",
  description: "Platform barter barang layak pakai untuk memperpanjang umur barang dan mengurangi sampah.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><SiteHeader /><main>{children}</main><footer className="site-footer"><span>TUKARTUMBUH</span><span>Barang berpindah, manfaat bertumbuh.</span><span>SDG 12 · SDG 11 · SDG 13</span></footer></body></html>;
}
