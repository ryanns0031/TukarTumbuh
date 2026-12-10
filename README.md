# TUKARTUMBUH
TUKARTUMBUH adalah platform barter barang layak pakai antar pengguna. Pengguna dapat menawarkan barang yang sudah tidak digunakan dan mengajukan pertukaran dengan barang milik pengguna lain.

TUKARTUMBUH bukan platform jual beli. Tidak ada pembayaran barang, dompet digital, atau layanan kurir. Ongkos kirim disepakati dan dibayar pengguna di luar website; platform hanya mencatat kesepakatannya.

Website: https://tukar-tumbuh.vercel.app/

Latar Belakang dan Tujuan
Barang yang masih layak pakai sering tidak dimanfaatkan lagi ketika pemiliknya sudah tidak membutuhkannya. Di sisi lain, orang lain mungkin masih memerlukan barang tersebut. TUKARTUMBUH membantu mempertemukan pengguna untuk bertukar barang melalui proses yang tercatat.

Proyek ini mendukung SDG 12 — Konsumsi dan Produksi yang Bertanggung Jawab sebagai tujuan utama. Pertukaran barang dalam komunitas mendukung SDG 11 — Kota dan Komunitas yang Berkelanjutan, sementara kebiasaan menggunakan kembali barang turut mendukung SDG 13 — Penanganan Perubahan Iklim.

# Fitur
- Registrasi, login, dan pengelolaan profil pengguna.
- Katalog dengan pencarian dan filter kategori, kondisi, serta lokasi.
- Penawaran barang dengan deskripsi dan maksimal lima foto.
- Moderasi barang oleh admin sebelum ditampilkan di katalog.
- Pengajuan barter menggunakan barang milik pengguna sebagai penawaran.
- Negosiasi dan chat yang terkait dengan pengajuan barter.
- Pilihan pertukaran COD atau pengiriman manual.
- Pencatatan jadwal dan lokasi COD, atau alamat tujuan, kesepakatan ongkir, nama ekspedisi, nomor resi, dan bukti pengiriman.
- Konfirmasi penerimaan dari kedua pihak, riwayat pertukaran, dan ulasan.
- Notifikasi, laporan, serta statistik dampak penggunaan kembali barang.
- Panel admin untuk mengelola barang, pengguna, kategori, dan laporan.

# Teknologi
- Next.js App Router dan React.
- TypeScript dan Tailwind CSS.
- Next.js Route Handlers untuk API.
- PostgreSQL di Neon dengan Prisma ORM.
- JWT menggunakan jose.
- Hashing kata sandi menggunakan bcryptjs.
- Validasi input menggunakan Zod.
- Penyimpanan foto lokal untuk pengembangan dan Vercel Blob privat atau penyimpanan S3-compatible untuk deployment.
- Grafik statistik menggunakan CSS tanpa pustaka grafik khusus.
- Vitest untuk pengujian.

# Struktur Data
Struktur data generik diimplementasikan di lib/dataStructures/ dan digunakan dalam fitur aplikasi.
- Stack menyediakan operasi push, pop, peek, dan isEmpty. Digunakan untuk riwayat aksi serta undo selama aksi belum dikonfirmasi.
- Queue menyediakan operasi enqueue, dequeue, peek, isEmpty, dan size. Digunakan untuk antrean moderasi dan laporan berdasarkan urutan masuk.
- Singly Linked List menyediakan operasi insert, delete, search, dan traversal. Digunakan untuk mengelola daftar dinamis, seperti barang penawaran dalam pengajuan.
- Tree digunakan untuk merepresentasikan kategori dan hierarki wilayah.
- Rekursi menelusuri kategori atau wilayah beserta seluruh turunannya.
- Graph menyimpan hubungan kedekatan antarkecamatan. Algoritma BFS mencari wilayah dalam radius tertentu dan jalur COD dengan jumlah langkah paling sedikit.

Menjalankan Secara Lokal
Pastikan Node.js dan npm sudah terpasang. Clone repository dan instal dependensi:
git clone https://github.com/ryanns0031/TukarTumbuh.git
cd TukarTumbuh
npm install
Salin .env.example menjadi .env atau .env.local, lalu isi konfigurasi yang diperlukan:
DATABASE_URL="URL_NEON_POOLER"
DIRECT_URL="URL_NEON_LANGSUNG"
JWT_SECRET="secret-acak-minimal-32-karakter"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_URL digunakan aplikasi untuk terhubung ke Neon melalui connection pooler. DIRECT_URL digunakan Prisma untuk migrasi. Jangan membagikan atau mengunggah file .env ke repository.

Buat Prisma Client, jalankan migrasi, dan isi data contoh:
npm run db:generate
npm run db:migrate
npm run db:seed
Jalankan aplikasi:
npm run dev
Buka http://localhost:3000 di browser.

# Akun Demo
Setelah migrasi dan seed berhasil, akun demo berikut dapat digunakan:
- Admin: admin@tukartumbuh.local — kata sandi demo-admin-2026
- Pengguna Raka: raka@tukartumbuh.local — kata sandi demo-user-2026
- Pengguna Rani: rani@tukartumbuh.local — kata sandi demo-rani-2026
Akun tersebut ditujukan untuk pengembangan dan demonstrasi. Jangan gunakan kata sandi demo untuk akun pribadi atau lingkungan produksi.
Penyimpanan Foto dan Deployment
Penyimpanan lokal digunakan untuk pengembangan. Untuk deployment di Vercel, hubungkan Vercel Blob privat ke proyek dan pastikan BLOB_READ_WRITE_TOKEN tersedia pada environment deployment. Jika konfigurasi storage atau environment variable diubah, lakukan deployment ulang.

Penyimpanan S3-compatible juga dapat digunakan dengan variabel AWS_* yang tersedia di .env.example. Berkas yang diunggah divalidasi berdasarkan tipe dan ukuran serta disimpan menggunakan nama acak.
Pengujian
Jalankan unit test dan route test:
npm test
Pemeriksaan tipe dan lint:
npm run typecheck
npm run lint
Benchmark BFS:
npx tsx scripts/benchmark-graph.ts
Catatan hasil pengujian dan benchmark tersedia di docs/hasil-pengujian.md. Waktu benchmark dapat berbeda tergantung perangkat. BFS dengan adjacency list memiliki kompleksitas O(V + E) pada graf yang ditelusuri.
Privasi dan Keamanan
- Kata sandi disimpan dalam bentuk hash.
- Cookie autentikasi menggunakan pengaturan keamanan yang sesuai.
- Route terlindungi memeriksa sesi dan peran pengguna.
- Pengguna hanya dapat mengelola data miliknya sendiri; fitur admin memerlukan pemeriksaan peran.
- Email dan nomor kontak tidak ditampilkan di katalog publik.
- Detail alamat pengiriman hanya dapat diakses oleh pihak yang terlibat dalam pengajuan terkait.
- Platform tidak menyimpan pembayaran barang atau saldo pengguna.
