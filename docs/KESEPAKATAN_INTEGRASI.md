# Kesepakatan Integrasi API — SIGAP

Dokumen ini adalah kesepakatan tertulis antara kelompok **SIGAP** dan dua kelompok yang API-nya kami pakai, serta syarat bagi kelompok lain yang memakai API SIGAP. Salinan ringkas dokumen ini juga dimuat di README kelompok mitra.

> Kolom bertanda `<…>` diisi dan dikonfirmasi bersama perwakilan kelompok mitra sebelum pengumpulan.

## A. SIGAP ↔ ciciclaypot (KKB — Kalender Kegiatan Budaya)

| Butir | Kesepakatan |
| :-- | :-- |
| Arah | SIGAP **memakai** API KKB |
| Endpoint | `GET https://ciciclaypot.stei.fun/api/events?from=YYYY-MM-DD&to=YYYY-MM-DD&min_attendance=N` |
| Autentikasi | Publik (tanpa key) |
| Field yang dipakai | `id, name, description, start_date, end_date, location.lat, location.lon, location_text, setting, expected_attendance, date_confirmed` |
| Tujuan pemakaian | Fitur **Siaga acara budaya**: menilai kesiapan kesehatan di sekitar acara (faskes terdekat, stok paracetamol & oralit, bahaya jalan, cuaca) |
| Frekuensi | Dicache 1 menit di layanan integrasi (cadangan sukses terakhir hingga 24 jam); proksi core menyimpan respons sukses terakhir hingga 24 jam. Perkiraan < 200 panggilan/hari |
| Batas waktu & retry | Timeout 5 detik, retry 1× untuk galat jaringan/5xx/429 (menghormati `Retry-After`) |
| Bila API KKB mati | SIGAP menampilkan data sukses terakhir berlabel waktu, atau daftar kosong dengan pesan "layanan KKB tidak terjangkau". SIGAP **tidak** membuat data acara tiruan |
| Perubahan kontrak | KKB memberi tahu minimal 3 hari sebelum mengubah/menghapus field di atas |
| Atribusi | Aplikasi SIGAP menulis "Data acara: kelompok KKB (ciciclaypot.stei.fun)" di setiap kartu acara |
| Kontak | SIGAP: Indah Ramadhani (backend) · KKB: `<nama perwakilan>` |
| Disetujui | `<tanggal>` oleh `<perwakilan KKB>` dan Indah Ramadhani |

## B. SIGAP ↔ matchabaobei (NusaJalur)

| Butir | Kesepakatan |
| :-- | :-- |
| Arah | SIGAP **memakai** API NusaJalur |
| Endpoint | `GET /api/v1/public/measured-trails?min_kcal&max_kcal`, `GET /api/v1/public/destinations-nearby?lat&lon&radius_m` |
| Autentikasi | Header `X-API-Key`, satu key untuk SIGAP dari matchabaobei, disimpan hanya di `.env` STB dan env Vercel (tidak di repositori, tidak di aplikasi) |
| Field yang dipakai | Trail: `trail_id, title, theme, description, city, distance_km, est_duration_min, est_steps, est_kcal, difficulty, waypoints_count`. Destinasi: `waypoint_id, name, category, lat, lon, trail_id, umkm_name, promo_teaser` |
| Tujuan pemakaian | Fitur **Jalan sehat**: saran berangkat/tunda dari cuaca & laporan bahaya SIGAP, barang bawaan, faskes terdekat dari titik awal |
| Kuota | Maks 60 permintaan/menit dari SIGAP; dicache 1 menit |
| Bila API NusaJalur mati / 401 / 429 | Sama seperti poin A: cache berlabel atau daftar kosong + pesan jelas; key ditolak → tidak di-retry |
| Perubahan kontrak / rotasi key | Diberitahukan minimal 3 hari sebelumnya lewat grup kelas |
| Atribusi | "Data rute: NusaJalur (kelompok matchabaobei)" |
| Kontak | SIGAP: Indah Ramadhani · matchabaobei: `<nama perwakilan>` |
| Disetujui | `<tanggal>` oleh `<perwakilan matchabaobei>` dan Indah Ramadhani |

## C. API SIGAP untuk kelompok lain

| Butir | Ketentuan |
| :-- | :-- |
| Base URL | `https://coffee.stei.fun/api` (juga `/api/v1`) |
| Endpoint | `GET /public/faskes`, `GET /public/stok-summary`, `GET /public/hazard-alerts` (+ semua GET publik tanpa key, lihat Swagger) |
| Autentikasi | `X-API-Key: <key kelompok>`. Satu key per kelompok, dibagikan lewat pesan pribadi, disimpan di server SIGAP sebagai hash |
| Kuota | 120 permintaan/menit per key (bisa disesuaikan). Melebihi → `429` + `Retry-After` |
| Kode galat | `401` key tidak ada/salah · `403` key dicabut · `429` kuota habis · `5xx` gangguan SIGAP |
| Pencabutan | Key yang disalahgunakan atau bocor dicabut Admin (`/admin/api-keys/:id/revoke`) dan diganti key baru |
| Ketersediaan | Upaya terbaik (STB rumahan). Status di `GET /api/health` |
| Kontrak | [openapi.yaml](../backend/openapi.yaml), Swagger `https://coffee.stei.fun/api/docs/` |

Kelompok yang sudah menerima key: matchabaobei, ciciclaypot, dosen/asisten (`dosen`).
