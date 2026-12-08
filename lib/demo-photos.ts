const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1100&q=82`;

/** Foto produk spesifik untuk barang demo agar sesuai dengan nama barangnya. */
export const demoItemPhotos: Record<string, string> = {
  "item-novel-demo": photo("photo-1512820790803-83ca734da794"),
  "item-novel-hujan-demo": photo("photo-1544947950-fa07a98d237f"),
  "item-pelajaran-demo": photo("photo-1507842217343-583bb7270b66"),
  "item-kemeja-demo": photo("photo-1596755094514-f87e34085b2c"),
  "item-blazer-demo": photo("photo-1591047139829-d91aecb6caea"),
  "item-dapur-demo": photo("photo-1514228742587-6b1558fcca3d"),
  "item-tas-kanvas-demo": photo("photo-1597484661643-2f5fef640dd1"),
  "item-ransel-demo": photo("photo-1553062407-98eeb64c6a62"),
  "item-lampu-meja-demo": photo("photo-1507473885765-e6ed057f782c"),
  "item-headphone-demo": photo("photo-1505740420928-5e560c06d30e"),
  "item-alat-gambar-demo": photo("photo-1513364776144-60967b0f800f"),
  "item-bola-basket-demo": photo("photo-1519861531473-9200262188bf"),
};

/** Foto editorial nyata untuk fallback kategori; foto unggahan anggota selalu diprioritaskan. */
export const representativePhotos: Record<string, string> = {
  "cat-buku": photo("photo-1495446815901-a7297e633e8d"),
  "Buku dan Pendidikan": photo("photo-1495446815901-a7297e633e8d"),
  "cat-novel": photo("photo-1512820790803-83ca734da794"),
  Novel: photo("photo-1512820790803-83ca734da794"),
  "cat-pelajaran": photo("photo-1507842217343-583bb7270b66"),
  "Buku Pelajaran": photo("photo-1507842217343-583bb7270b66"),
  "cat-alat-tulis": photo("photo-1513364776144-60967b0f800f"),
  "Alat Tulis": photo("photo-1513364776144-60967b0f800f"),
  "cat-pakaian": photo("photo-1521572163474-6864f9cf17ab"),
  "Pakaian dan Aksesori": photo("photo-1521572163474-6864f9cf17ab"),
  "cat-kemeja": photo("photo-1596755094514-f87e34085b2c"),
  Kemeja: photo("photo-1596755094514-f87e34085b2c"),
  "cat-tas": photo("photo-1553062407-98eeb64c6a62"),
  "Tas dan Aksesori": photo("photo-1553062407-98eeb64c6a62"),
  Tas: photo("photo-1553062407-98eeb64c6a62"),
  "cat-rumah": photo("photo-1513519245088-0e12902e5a38"),
  "Perlengkapan Rumah": photo("photo-1513519245088-0e12902e5a38"),
  "Peralatan Dapur": photo("photo-1514228742587-6b1558fcca3d"),
  "cat-dapur": photo("photo-1514228742587-6b1558fcca3d"),
  "Dekorasi Rumah": photo("photo-1507473885765-e6ed057f782c"),
  "cat-hias": photo("photo-1507473885765-e6ed057f782c"),
  "cat-elektronik": photo("photo-1505740420928-5e560c06d30e"),
  Elektronik: photo("photo-1505740420928-5e560c06d30e"),
  Audio: photo("photo-1505740420928-5e560c06d30e"),
  "cat-audio": photo("photo-1505740420928-5e560c06d30e"),
  "cat-sekolah": photo("photo-1455390582262-044c654d8cca"),
  "cat-olahraga": photo("photo-1519861531473-9200262188bf"),
  "cat-buku-hobi": photo("photo-1485965120184-e220f721d03e"),
  "Olahraga dan Hobi": photo("photo-1519861531473-9200262188bf"),
  Olahraga: photo("photo-1519861531473-9200262188bf"),
};

export function representativePhoto(category?: string | null, itemId?: string | null) {
  if (itemId && demoItemPhotos[itemId]) return demoItemPhotos[itemId];
  return representativePhotos[category ?? ""] ?? photo("photo-1513519245088-0e12902e5a38");
}
