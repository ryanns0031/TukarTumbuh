import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../app/generated/prisma/client";
import { hash } from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL harus tersedia untuk menjalankan seed.");
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

async function main() {
  const [adminHash, userHash, raniHash] = await Promise.all(["demo-admin-2026", "demo-user-2026", "demo-rani-2026"].map((password) => hash(password, 12)));
  const users = [
    { id: "user-admin-demo", nama: "Admin TUKARTUMBUH", email: "admin@tukartumbuh.local", passwordHash: adminHash, role: "ADMIN" as const, location: ["DKI Jakarta", "Jakarta Selatan", "Kebayoran Baru", "Gunung"], kecamatanId: "region-kebayoran" },
    { id: "user-demo-raka", nama: "Raka Pratama", email: "raka@tukartumbuh.local", passwordHash: userHash, role: "USER" as const, location: ["DKI Jakarta", "Jakarta Selatan", "Tebet", "Tebet Barat"], kecamatanId: "region-tebet" },
    { id: "user-demo-rani", nama: "Rani Puspita", email: "rani@tukartumbuh.local", passwordHash: raniHash, role: "USER" as const, location: ["DKI Jakarta", "Jakarta Selatan", "Kebayoran Baru", "Melawai"], kecamatanId: "region-kebayoran" },
  ];
  for (const { location, kecamatanId, ...user } of users) {
    await prisma.user.upsert({ where: { id: user.id }, create: user, update: { nama: user.nama, email: user.email, passwordHash: user.passwordHash, role: user.role, aktif: true } });
    await prisma.userProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, provinsi: location[0], kota: location[1], kecamatan: location[2], kecamatanId, kelurahan: location[3] }, update: { provinsi: location[0], kota: location[1], kecamatan: location[2], kecamatanId, kelurahan: location[3] } });
  }

  const categorySeed = [
    ["cat-buku", "Buku dan Pendidikan", null], ["cat-novel", "Novel", "cat-buku"], ["cat-pelajaran", "Buku Pelajaran", "cat-buku"], ["cat-kamus", "Kamus", "cat-buku"], ["cat-alat-tulis", "Alat Tulis", "cat-buku"],
    ["cat-pakaian", "Pakaian dan Aksesori", null], ["cat-kemeja", "Kemeja", "cat-pakaian"], ["cat-tas", "Tas dan Aksesori", "cat-pakaian"],
    ["cat-rumah", "Perlengkapan Rumah", null], ["cat-dapur", "Peralatan Dapur", "cat-rumah"], ["cat-hias", "Dekorasi Rumah", "cat-rumah"],
    ["cat-elektronik", "Elektronik", null], ["cat-audio", "Audio", "cat-elektronik"], ["cat-gawai", "Aksesori Gawai", "cat-elektronik"],
    ["cat-sekolah", "Perlengkapan Sekolah", null], ["cat-olahraga", "Olahraga dan Hobi", null], ["cat-buku-hobi", "Alat dan Koleksi Hobi", "cat-olahraga"],
  ] as const;
  for (const [id, nama, parentId] of categorySeed) await prisma.category.upsert({ where: { id }, create: { id, nama, parentId }, update: { nama, parentId } });

  const regions = [
    ["region-dki", "DKI Jakarta", "PROVINSI", null], ["region-jaksel", "Jakarta Selatan", "KOTA_KABUPATEN", "region-dki"], ["region-jakpus", "Jakarta Pusat", "KOTA_KABUPATEN", "region-dki"],
    ["region-kebayoran", "Kebayoran Baru", "KECAMATAN", "region-jaksel"], ["region-tebet", "Tebet", "KECAMATAN", "region-jaksel"], ["region-setiabudi", "Setiabudi", "KECAMATAN", "region-jaksel"], ["region-menteng", "Menteng", "KECAMATAN", "region-jakpus"],
    ["region-melawai", "Melawai", "KELURAHAN", "region-kebayoran"], ["region-gunung", "Gunung", "KELURAHAN", "region-kebayoran"], ["region-tebet-barat", "Tebet Barat", "KELURAHAN", "region-tebet"], ["region-karet", "Karet", "KELURAHAN", "region-setiabudi"], ["region-menteng-kel", "Menteng", "KELURAHAN", "region-menteng"],
    ["region-jabar", "Jawa Barat", "PROVINSI", null], ["region-bandung", "Kota Bandung", "KOTA_KABUPATEN", "region-jabar"], ["region-coblong", "Coblong", "KECAMATAN", "region-bandung"], ["region-sukajadi", "Sukajadi", "KECAMATAN", "region-bandung"], ["region-dago", "Dago", "KELURAHAN", "region-coblong"],
    ["region-diy", "DI Yogyakarta", "PROVINSI", null], ["region-yogya", "Kota Yogyakarta", "KOTA_KABUPATEN", "region-diy"], ["region-gondokusuman", "Gondokusuman", "KECAMATAN", "region-yogya"], ["region-kotabaru", "Kotabaru", "KELURAHAN", "region-gondokusuman"],
    ["region-bali", "Bali", "PROVINSI", null], ["region-denpasar", "Kota Denpasar", "KOTA_KABUPATEN", "region-bali"], ["region-denpasar-selatan", "Denpasar Selatan", "KECAMATAN", "region-denpasar"], ["region-sanur", "Sanur", "KELURAHAN", "region-denpasar-selatan"],
  ] as const;
  for (const [id, nama, tingkat, parentId] of regions) await prisma.region.upsert({ where: { id }, create: { id, nama, tingkat, parentId }, update: { nama, tingkat, parentId } });
  for (const [fromId, toId] of [["region-kebayoran", "region-tebet"], ["region-tebet", "region-setiabudi"], ["region-setiabudi", "region-menteng"], ["region-coblong", "region-sukajadi"]]) {
    await prisma.kecamatanEdge.upsert({ where: { fromId_toId: { fromId, toId } }, create: { fromId, toId }, update: {} });
  }

  const items = [
    { id: "item-novel-demo", userId: "user-demo-rani", categoryId: "cat-novel", nama: "Novel Negeri 5 Menara", deskripsi: "Novel bekas milik pribadi, halaman lengkap dan masih bersih. Sampul memiliki bekas pemakaian ringan.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Novel lain atau buku pengembangan diri" },
    { id: "item-kemeja-demo", userId: "user-demo-raka", categoryId: "cat-kemeja", nama: "Kemeja katun warna tanah", deskripsi: "Kemeja katun lengan panjang, sudah dicuci dan siap dipakai. Tidak ada noda atau kerusakan.", kondisi: "SEPERTI_BARU" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Buku atau perlengkapan rumah kecil" },
    { id: "item-dapur-demo", userId: "user-demo-rani", categoryId: "cat-dapur", nama: "Set cangkir enamel", deskripsi: "Dua cangkir enamel utuh dengan bekas pemakaian ringan. Cocok untuk kopi atau teh sehari-hari.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Buku resep atau tanaman kecil" },
    { id: "item-pelajaran-demo", userId: "user-demo-raka", categoryId: "cat-pelajaran", nama: "Buku latihan matematika SMA", deskripsi: "Buku latihan dengan sebagian kecil soal sudah diberi tanda pensil. Semua halaman utuh.", kondisi: "CUKUP_LAYAK" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Alat tulis yang masih layak" },
    { id: "item-tas-kanvas-demo", userId: "user-demo-rani", categoryId: "cat-tas", nama: "Tas kanvas untuk harian", deskripsi: "Tas kanvas tebal dengan tali yang masih kuat. Sudah dicuci dan bersih, ada sedikit pudar di bagian bawah.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Buku cerita atau perlengkapan tanaman" },
    { id: "item-novel-hujan-demo", userId: "user-demo-raka", categoryId: "cat-novel", nama: "Novel Hujan", deskripsi: "Novel lengkap, halaman bersih tanpa coretan. Sampul memiliki lipatan kecil di sudut.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Novel fiksi lain" },
    { id: "item-lampu-meja-demo", userId: "user-demo-rani", categoryId: "cat-hias", nama: "Lampu meja kayu", deskripsi: "Lampu baca dengan kaki kayu dan kap kain. Sakelar dan kabel berfungsi baik.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Tanaman hias kecil atau buku" },
    { id: "item-headphone-demo", userId: "user-demo-raka", categoryId: "cat-audio", nama: "Headphone kabel lipat", deskripsi: "Headphone stereo dengan bantalan nyaman. Suara kiri dan kanan normal, kabel terawat.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Buku atau speaker kecil" },
    { id: "item-ransel-demo", userId: "user-demo-rani", categoryId: "cat-tas", nama: "Ransel perjalanan hijau", deskripsi: "Ransel 20 liter dengan beberapa kompartemen. Semua ritsleting berfungsi, bagian dalam bersih.", kondisi: "SEPERTI_BARU" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Peralatan olahraga atau buku" },
    { id: "item-alat-gambar-demo", userId: "user-demo-raka", categoryId: "cat-alat-tulis", nama: "Set pensil gambar dan sketsa", deskripsi: "Set pensil berbagai tingkat ketebalan dan buku sketsa dengan sebagian halaman kosong.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Novel atau alat kerajinan" },
    { id: "item-bola-basket-demo", userId: "user-demo-rani", categoryId: "cat-olahraga", nama: "Bola basket ukuran 7", deskripsi: "Bola masih memantul baik dan tidak bocor. Permukaan memiliki bekas pemakaian wajar.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Kebayoran Baru", kecamatanId: "region-kebayoran", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Buku atau perlengkapan olahraga lain" },
    { id: "item-blazer-demo", userId: "user-demo-raka", categoryId: "cat-kemeja", nama: "Blazer kasual warna zaitun", deskripsi: "Blazer ringan yang sudah dicuci dan disimpan rapi. Kancing lengkap dan jahitan utuh.", kondisi: "BAIK" as const, status: "TERSEDIA" as const, kecamatan: "Tebet", kecamatanId: "region-tebet", provinsi: "DKI Jakarta", kota: "Jakarta Selatan", barangDiinginkan: "Tas kerja atau buku" },
  ];
  for (const item of items) await prisma.item.upsert({ where: { id: item.id }, create: item, update: item });
  console.log(`Seed selesai: ${users.length} pengguna demo, ${categorySeed.length} kategori, ${items.length} barang, dan ${regions.length} wilayah.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
