# TUKARTUMBUH

TUKARTUMBUH adalah platform pertukaran barang layak pakai antar pengguna. Barang tidak dijual di platform ini. Tujuannya memperpanjang masa guna barang, mengurangi sampah, dan mendukung ekonomi sirkular.

Website: https://tukar-tumbuh.vercel.app/

## Masalah, tujuan, dan SDG

Barang yang masih dapat digunakan kerap dibuang ketika pemiliknya sudah tidak membutuhkan. TUKARTUMBUH membantu barang tersebut menemukan pengguna berikutnya melalui barter yang dimoderasi dan tercatat.

- **SDG 12 (utama):** konsumsi dan produksi yang bertanggung jawab melalui penggunaan kembali barang.
- **SDG 11 (pendukung):** komunitas lokal yang inklusif dan tangguh melalui pertukaran dalam wilayah sekitar.
- **SDG 13 (pendukung):** kebiasaan pakai ulang yang dapat membantu mengurangi permintaan produksi barang baru.

## Teknologi

- Next.js App Router, React Server Components, TypeScript, Tailwind CSS 4 dan CSS editorial khusus.
- PostgreSQL di Neon; Prisma ORM 7 dengan Neon driver adapter.
- JWT HS256 melalui `jose`, cookie `httpOnly`/`sameSite=strict`, bcryptjs 12 putaran, dan validasi Zod.
- Login email/kata sandi aplikasi dan login Google melalui Firebase Authentication; ID token Firebase diverifikasi di server sebelum cookie sesi TUKARTUMBUH dibuat.
- Penyimpanan upload memakai Vercel Blob privat atau object storage S3-compatible; penyimpanan lokal hanya untuk pengembangan. Nama berkas UUID, pemeriksaan MIME/signature, dan batas 10 MB.
- Grafik statistik dibangun dari batang CSS. Tidak ada pustaka grafik.

## Menjalankan aplikasi

1. Gunakan Node.js 24 atau versi yang didukung Next.js dan Prisma.
2. Instal dependensi: `npm install`.
3. Salin `.env.example` menjadi `.env` atau `.env.local`.
4. Atur `DATABASE_URL` ke URL Neon ber-pooler untuk lalu lintas aplikasi, dan `DIRECT_URL` ke URL Neon langsung untuk migrasi Prisma. Keduanya menggunakan TLS (`sslmode=require`).
5. Isi `JWT_SECRET` dengan secret acak minimal 32 karakter. Jangan commit `.env`.
6. Isi variabel `NEXT_PUBLIC_FIREBASE_*` di `.env` dari konfigurasi aplikasi Firebase Web.
7. Aktifkan provider Google di Firebase Console > Authentication > Sign-in method dan tambahkan `localhost` ke Authorized domains.
8. Untuk mengirim tautan pemulihan kata sandi di luar pengembangan, isi `RESEND_API_KEY` dan `EMAIL_FROM` dengan pengirim yang domainnya sudah diverifikasi. Tanpa email, aplikasi pengembangan menampilkan tautan lokal sementara.
9. Untuk deployment Vercel, buka proyek di Vercel > **Storage** > **Create Database** > **Blob**, pilih akses **Private**, lalu hubungkan store ke proyek dan lingkungan deployment. Vercel akan menyediakan `BLOB_READ_WRITE_TOKEN`; SDK `@vercel/blob` memakai store itu untuk menyimpan dan membaca foto privat. Setelah menghubungkan store, lakukan redeploy. Alternatifnya, isi `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, dan `AWS_BUCKET_NAME` untuk object storage S3-compatible. Tanpa storage cloud, penyimpanan lokal hanya berjalan untuk pengembangan.
10. Buat client dan terapkan seluruh migrasi yang belum dijalankan: `npm run db:generate`, lalu `npm run db:migrate`.
11. Isi data contoh: `npm run db:seed`.
12. Jalankan aplikasi: `npm run dev`, lalu buka `http://localhost:3000`.

Seed lokal menyediakan akun demonstrasi berikut. Ganti kata sandi atau jangan jalankan seed ini pada lingkungan produksi:

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Admin | `admin@tukartumbuh.local` | `demo-admin-2026` |
| Pengguna | `raka@tukartumbuh.local` | `demo-user-2026` |
| Pengguna | `rani@tukartumbuh.local` | `demo-rani-2026` |

Untuk memakai akun demonstrasi, jalankan migrasi dan `npm run db:seed` lebih dulu, lalu masukkan email dan kata sandinya secara manual pada halaman masuk. Pendaftaran hanya meminta nama, email, dan kata sandi; domisili dapat dilengkapi kemudian dari halaman profil.

## Fitur

- Registrasi, login, profil/domisili, cookie sesi JWT, dan pemeriksaan peran di Proxy Next.js serta setiap API terlindungi.
- Kategori bertingkat, wilayah bertingkat yang dapat ditambah admin, katalog dengan pencarian/kategori/kondisi/lokasi, pemuatan bertahap, dan pengurutan kedekatan berbasis BFS dengan ID kecamatan.
- Tambah barang dengan maksimal lima foto, antrean moderasi FIFO, ubah/nonaktifkan barang, dan moderasi dengan alasan penolakan.
- Galeri mengutamakan foto unggahan anggota; kartu tanpa foto menampilkan foto referensi nyata dari Unsplash yang diberi label agar tidak disalahartikan sebagai foto asli barang. Untuk listing nyata, unggah foto barang yang ditukar.
- Pengajuan barter, daftar barang penawaran yang dapat diedit sebelum disetujui, chat terikat ke pengajuan, dan notifikasi.
- Persetujuan kedua pihak atas COD atau pengiriman manual; resi, ekspedisi, kesepakatan ongkir dan bukti dicatat tanpa layanan kurir/pembayaran.
- Konfirmasi penerimaan dari kedua pihak, riwayat, ulasan, laporan, statistik dampak pribadi, dashboard/admin, manajemen pengguna/kategori/laporan, dan log admin.
- Tombol undo untuk perubahan yang masih aman dibalik sebelum pertukaran dikonfirmasi.
- Pemulihan kata sandi dengan token sekali pakai satu jam, pembatalan sesi lama, dan pembatasan percobaan autentikasi yang disimpan di PostgreSQL.

## Struktur data yang dipakai

Modul TypeScript generik berada di `lib/dataStructures/`.

| Struktur | Operasi | Pemakaian dan alasan |
| --- | --- | --- |
| `Stack<T>` | `push`, `pop`, `peek`, `isEmpty` | Riwayat sesi dan undo status yang belum dikonfirmasi. LIFO cocok untuk membatalkan aksi terbaru terlebih dahulu. |
| `Queue<T>` | `enqueue`, `dequeue`, `peek`, `isEmpty`, `size` | Antrean moderasi dan laporan diurutkan paling lama lebih dulu. FIFO memastikan proses adil dan mudah dipantau. |
| `SinglyLinkedList<T>` | `insert`, `delete`, `search`, `traversal` | Daftar penawaran dalam satu pengajuan dan notifikasi dinamis. Menambah/menghapus node tidak perlu menggeser seluruh elemen. |
| `TreeNode<T>` dan `Tree<T>` | `add`, `search`, `traversal` | Kategori dan wilayah tersimpan sebagai hierarki. Penelusuran rekursif mengumpulkan subkategori/wilayah untuk filter. |
| Rekursi | `traverseTree` | Mengunjungi semua anak kategori/wilayah dan mengumpulkan ID/nama pada seluruh tingkat. |
| `Graph<T>` | `addNode`, `addEdge`, `neighbors`, `bfs`, `shortestPath` | Kecamatan berdekatan disimpan sebagai adjacency list. BFS menemukan kecamatan dalam radius langkah dan jalur COD dengan jumlah sisi paling sedikit. |

Stack undo dimuat dari tabel `SessionAction`, dipisahkan per pengguna dan ID sesi JWT, serta dibatasi menjadi 20 aksi terakhir. Stack tetap menentukan urutan LIFO; penyimpanan database membuat tombol undo tetap tersedia pada deployment multi-instance dan serverless. Perubahan yang sudah memiliki konfirmasi atau rincian pengiriman tidak dapat dibatalkan.

## Rute dan status

Halaman memakai bahasa Indonesia. API berada di `app/api/**/route.ts`. Pengajuan hanya bergerak melalui transisi yang diizinkan di `lib/services/status.ts`; item berubah ke `Dalam Proses` saat barter diajukan. Penolakan/pembatalan mengembalikan barang ke `Tersedia`; penyelesaian memerlukan konfirmasi kedua pihak.

Domisili publik dibatasi ke kecamatan. Alamat pengiriman tersimpan pada detail pertukaran dan endpoint detail hanya mengembalikannya kepada kedua peserta pengajuan. Foto barang tersedia untuk listing aktif; bukti pengiriman disajikan lewat endpoint yang memeriksa peserta pertukaran. Tidak ada harga barang, saldo, pembayaran, integrasi ekspedisi, atau kurir platform. Ongkir hanyalah catatan kesepakatan yang dibayar pengguna di luar website.

Unggahan lokal disimpan privat di `storage/uploads`, bukan folder publik. Endpoint `/api/uploads/[fileName]` mengizinkan foto hanya untuk barang aktif dan bukti hanya bagi peserta pertukaran. Untuk Vercel, gunakan Blob Store berakses privat melalui `BLOB_READ_WRITE_TOKEN`; alternatif serverless adalah bucket privat S3-compatible melalui variabel `AWS_*`. Endpoint aplikasi tetap mengatur akses berkas.

## Pengujian dan efisiensi

- Jalankan seluruh unit dan route test: `npm test` (terakhir: 33 tes lulus di 9 berkas).
- Cek tipe: `npm run typecheck`.
- Analisis lint: `npm run lint`.
- Ukur BFS beberapa ukuran graf: `npx tsx scripts/benchmark-graph.ts`; catat hasil lingkungan aktual di `docs/hasil-pengujian.md`.

Rincian pengujian dan benchmark aktual ada di `docs/hasil-pengujian.md`. Migrasi dan seed perlu dijalankan terhadap database Neon yang dikonfigurasi di lingkungan Anda.
