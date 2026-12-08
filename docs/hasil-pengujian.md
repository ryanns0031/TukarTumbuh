# Hasil pengujian dan analisis efisiensi

Catatan ini diisi dari eksekusi pada lingkungan kerja Windows. Waktu benchmark berbeda antar perangkat.

## Status pengujian

- `npm test`: 9 berkas tes, 33 tes lulus.
- `npm run typecheck`: lulus.
- `npm run lint -- --quiet`: lulus tanpa error.
- `npm run build`: belum berhasil diverifikasi. Kompilasi berhenti ketika Next.js membuat `.next/types/app/api` dengan `EPERM`, meskipun folder target sudah ada. Tidak ada proses Node yang mendengarkan di port aplikasi saat pemeriksaan.
- Migrasi dan seed Neon belum dijalankan dari lingkungan kerja ini. Terapkan migrasi yang menambahkan relasi ID wilayah, riwayat undo persisten, token pemulihan kata sandi, pembatasan laju, dan versi sesi dengan `npm run db:migrate`, lalu jalankan `npm run db:seed` bila membutuhkan data demo.

## Benchmark BFS

| Simpul | Sisi | Kunjungan BFS | Waktu aktual |
| ---: | ---: | ---: | ---: |
| 100 | 99 | 100 | 0.349 ms |
| 1.000 | 999 | 1.000 | 2.120 ms |
| 5.000 | 4.999 | 5.000 | 3.051 ms |
| 10.000 | 9.999 | 10.000 | 9.141 ms |

BFS dengan adjacency list berjalan dalam O(V + E) pada komponen yang dijelajahi. Pengujian memakai graf garis agar panjang radius dan beban antrean terlihat saat ukuran graf bertambah.
