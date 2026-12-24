# 🖨️ KlikPrint

Aplikasi pemesanan jasa cetak (dokumen, foto, poster) untuk mahasiswa. Pelanggan memesan dari HP: unggah file, pilih opsi cetak, lihat harga dan nomor antrean, lalu bayar tunai atau transfer. Admin toko membuka file, memproses pesanan, memverifikasi pembayaran, dan memindai QR saat pelanggan mengambil cetakan. Setiap perubahan status langsung dikabarkan ke HP pelanggan lewat notifikasi.

Proyek kelompok **Praktikum Pemrograman Mobile**, Universitas Muhammadiyah Malang.

| Anggota          |
| ---------------- |
| Niken Nur Faizah |
| Nadia Setiana    |

---

## ✨ Fitur

### Pelanggan

- Daftar & masuk akun (Supabase Auth), sesi tersimpan aman di HP
- Lihat layanan cetak beserta harga dasar per lembar
- **Buat pesanan** dalam 5 langkah:
  1. Lampirkan file dari **dokumen**, **kamera**, atau **galeri** (maks. 20 MB, otomatis diunggah ke server)
  2. Pilih layanan (dokumen / foto / poster)
  3. **Opsi cetak**: ukuran kertas, warna, bolak-balik, jilid, laminasi, dll. Harga per lembar dihitung otomatis
  4. Jumlah lembar, kode promo, dan **catatan untuk admin**
  5. **Metode pembayaran**: tunai di kasir atau transfer / e-wallet
- **Nomor antrean harian** + posisi antrean + **perkiraan jam selesai** (diperbarui otomatis)
- Lacak status pesanan: Diterima → Dicetak → Siap → Diambil
- **Unggah bukti transfer** dan pantau status pembayaran (belum bayar → menunggu verifikasi → lunas / ditolak)
- **QR ambil pesanan** saat pesanan siap, ditunjukkan ke kasir
- **Pesan Lagi**: form terisi otomatis dari pesanan lama, termasuk file-nya (tanpa unggah ulang)
- Buka / unduh file cetak sendiri dari server
- Penanda **toko buka / tutup** dan jam buka berikutnya
- Salin kode pesanan ke clipboard
- Cek area & ongkir pengantaran berdasarkan **lokasi GPS** atau pilihan kota
- Info libur nasional terdekat
- Notifikasi: konfirmasi pesanan, pengingat pesanan belum diproses, **pengingat ambil pesanan** (hari & jam dipilih sendiri), **pengingat harian**, dan kabar status dari toko
- Pengaturan: akun, izin & preferensi notifikasi, mode gelap

### Admin toko

- Dashboard semua pesanan + statistik per status + filter
- Setiap kartu pesanan menampilkan nomor antrean, opsi cetak, catatan pelanggan, dan status pembayaran
- **Buka / unduh file** pelanggan dari Supabase Storage
- Ubah status / batalkan pesanan (pelanggan otomatis mendapat push)
- **Verifikasi pembayaran**: lihat foto bukti, tandai lunas, atau tolak bukti
- **Scan QR ambil**: pindai QR pelanggan (atau ketik kode `KP-XXXXXX`), lalu konfirmasi pesanan sudah diambil
- **Atur Toko**: jam buka & hari buka, tutup sementara, terima pesanan saat tutup, info rekening transfer, dan kecepatan cetak (untuk perkiraan antrean)
- **Laporan Toko**: pendapatan per periode, tagihan belum dibayar, grafik pendapatan per hari, layanan terlaris, opsi cetak terpopuler, jam tersibuk, dan tombol bagikan ringkasan

---

## 🧰 Teknologi

| Bagian           | Yang dipakai                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Framework        | Expo SDK 58, React Native, TypeScript                                                                                  |
| Navigasi         | expo-router (file-based routing, Stack, typed routes)                                                                  |
| Backend          | Supabase (Auth, Postgres, Row Level Security, Realtime, Storage, RPC function, trigger, pg_net)                        |
| Penyimpanan aman | expo-secure-store                                                                                                      |
| Akses perangkat  | expo-document-picker, expo-camera (foto & scan QR), expo-image-picker, expo-location, expo-clipboard, expo-file-system |
| Tampilan file    | expo-web-browser (pratinjau file & bukti bayar)                                                                        |
| QR code          | react-native-qrcode-svg + react-native-svg                                                                             |
| Notifikasi       | expo-notifications, expo-device, expo-constants, Expo Push API, Firebase Cloud Messaging (Android)                     |
| API eksternal    | API Wilayah Indonesia (emsifa), Nager.Date (hari libur)                                                                |

---

## 📚 Penerapan Materi Modul 1–6

### Modul 1 — Sintaks & UI Dasar

| Kriteria                 | Lokasi                                                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Custom function & loop   | `formatRupiah`, `formatFileSize`, `getNextStatus` (`src/data/service.ts`); `calculatePrice` (`src/data/printOptions.ts`); `buildReport` (`src/data/report.ts`); `.map()` untuk daftar layanan, opsi, pesanan |
| Type & array of objects  | `OrderStatus`, `PaymentStatus`, `Service`, `Order`, array `services` (`src/data/service.ts`); `PRINT_OPTIONS` (`src/data/printOptions.ts`)                                                                   |
| Inline & external styles | External: `src/constants/styles.ts` & `StyleSheet.create`; inline: `style={{ ... }}` di tiap layar                                                                                                           |

### Modul 2 — State, Hooks & Navigasi

| Kriteria                                     | Lokasi                                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `useState`, `useEffect`, `useMemo`, `useRef` | Semua layar dan context (`src/app`, `src/constants`); `useMemo` di `src/app/report.tsx`   |
| `push()`, `back()`, `replace()`              | `src/app/index.tsx`, `src/app/orders/[id].tsx`, `src/app/scan.tsx`, `src/app/_layout.tsx` |
| `_layout.tsx` & `<Stack.Screen>`             | `src/app/_layout.tsx`, judul dinamis di `src/app/orders/[id].tsx`                         |
| Kirim parameter antar layar                  | `serviceId` & `reorderId` ke `orders/new`, `id` ke `orders/[id]`                          |

### Modul 3 — Asynchronous & API Call

| Kriteria                               | Lokasi                                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Data External API → Object (Interface) | `getProvinces`, `getCities`, `getNextHoliday` di `src/services/api.ts`                        |
| Custom & pre-built async function      | `async/await` + `fetch()` di `src/services/api.ts`; `fetchQueueInfo`, `fetchShopStatus` (RPC) |
| `.then()`, `.resolve()`, `.reject()`   | `checkDelivery` (`new Promise`) dan validasi kode promo di `src/services/api.ts`              |

### Modul 4 — Database & Autentikasi

| Kriteria                                   | Lokasi                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| Secure Token Storage                       | Adapter `expo-secure-store` di `src/lib/supabase.ts`                     |
| Auth flow (daftar, masuk, keluar, loading) | `src/app/(auth)/login.tsx`, `signOut` di `src/constants/authcontext.tsx` |
| Global AuthContext & real-time session     | `onAuthStateChange` di `src/constants/authcontext.tsx`                   |
| Route protection guard                     | `RootNavigator` di `src/app/_layout.tsx`                                 |
| CRUD + RLS + Realtime                      | `src/services/orderApi.ts`, `supabase-admin.sql`                         |

### Modul 5 — Device Access

| Kriteria           | Lokasi                                                                                                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library dari modul | `expo-document-picker` & `expo-image-picker` (`src/app/orders/new.tsx`, `src/components/PaymentCard.tsx`), `expo-camera` (`src/components/CameraCapture.tsx`, scan QR di `src/app/scan.tsx`), `expo-location` (`src/app/delivery.tsx`) |
| Library lain       | `expo-clipboard` (salin kode), `expo-file-system` (baca file untuk diunggah), `react-native-qrcode-svg` (QR ambil)                                                                                                                     |

### Modul 6 — Push Notification

| Kriteria                     | Lokasi                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Notifikasi lokal & terjadwal | `src/services/notifications.ts` (pesanan dibuat, pengingat, pengingat ambil, pengingat harian)  |
| Pendaftaran token push       | `registerForPushNotificationsAsync` + tabel `push_tokens` (`supabase-push.sql`)                 |
| Push jarak jauh              | Trigger server `orders_push_notify` (`supabase-push-server.sql`) + uji coba di layar Notifikasi |
| Penerima & perutean          | `src/constants/notificationcontext.tsx` (foreground, background, cold start → Detail Pesanan)   |

---

## 🆕 Fitur Tambahan (setelah Modul 6)

| No  | Fitur                                                            | File utama                                                         | SQL                                                |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------- |
| 1   | Unggah file ke Supabase Storage (buka & unduh untuk admin)       | `src/services/storageApi.ts`, `src/app/orders/[id].tsx`            | `supabase-storage.sql`                             |
| 2   | Opsi cetak + harga otomatis                                      | `src/data/printOptions.ts`, `src/app/orders/new.tsx`               | `supabase-print-options.sql`                       |
| 3   | QR ambil pesanan + scan admin                                    | `src/components/PickupQR.tsx`, `src/app/scan.tsx`                  | —                                                  |
| 4   | Nomor antrean + perkiraan selesai + kecepatan cetak diatur admin | `src/services/queueApi.ts`, `src/app/shop-settings.tsx`            | `supabase-queue.sql`, `supabase-shop-settings.sql` |
| 5   | Pesan ulang + catatan untuk admin                                | `src/app/orders/new.tsx`, `src/app/orders/[id].tsx`                | `supabase-notes-reorder.sql`                       |
| 6   | Jam buka toko (buka / tutup)                                     | `src/components/ShopStatusBanner.tsx`, `src/app/shop-settings.tsx` | `supabase-shop-hours.sql`                          |
| 7   | Pembayaran tunai / transfer + bukti bayar                        | `src/components/PaymentCard.tsx`                                   | `supabase-payment.sql`                             |
| 8   | Laporan toko untuk admin                                         | `src/data/report.ts`, `src/app/report.tsx`                         | —                                                  |

**Keamanan data:** semua aturan akses dijaga di server (Row Level Security & fungsi `security definer`). Pelanggan hanya bisa melihat pesanan dan file miliknya, tidak bisa mengubah status pesanan atau menandai pembayaran lunas, dan nomor antrean dibuat oleh trigger database.

---

## 🚀 Cara Menjalankan

### 1. Siapkan project

```bash
git clone https://github.com/Nadiasetiana/MoblieProject-KlikPrint.git
cd MoblieProject-KlikPrint
npm install
```

### 2. Isi file `.env`

Salin `.env.example` menjadi `.env`, lalu isi dengan data dari Supabase (**Project Settings → API** atau tombol **Connect**):

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=xxxx
```

> `.env` tidak di-upload ke GitHub. Minta isinya ke anggota kelompok.

### 3. Siapkan database Supabase

Buka **Supabase → SQL Editor → New query**, lalu jalankan file berikut **berurutan** (semua aman dijalankan ulang):

| Urutan | File                         | Isi                                                  |
| ------ | ---------------------------- | ---------------------------------------------------- |
| 1      | `supabase-admin.sql`         | Tabel `orders`, `admins`, RLS, realtime              |
| 2      | `supabase-push.sql`          | Tabel `push_tokens`                                  |
| 3      | `supabase-push-server.sql`   | Trigger push dari server + tabel `notification_logs` |
| 4      | `supabase-storage.sql`       | Bucket privat `order-files` + aturan akses file      |
| 5      | `supabase-print-options.sql` | Kolom opsi cetak & harga per lembar                  |
| 6      | `supabase-queue.sql`         | Nomor antrean harian + fungsi `get_queue_info`       |
| 7      | `supabase-shop-settings.sql` | Tabel `shop_settings` (kecepatan cetak)              |
| 8      | `supabase-notes-reorder.sql` | Kolom catatan & pilihan opsi (pesan ulang)           |
| 9      | `supabase-shop-hours.sql`    | Jam buka toko + fungsi `get_shop_status`             |
| 10     | `supabase-payment.sql`       | Kolom pembayaran + fungsi `submit_payment_proof`     |

Jadikan sebuah akun sebagai admin:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'email_admin@gmail.com'
on conflict do nothing;
```

Setelah itu buka **Atur Toko** dari akun admin untuk mengisi jam buka dan **info rekening transfer** yang asli.

### 4. Hubungkan ke akun Expo (untuk push token)

```bash
npx eas-cli login
npx eas-cli init
```

### 5. Jalankan aplikasi

```bash
npx expo start --go --tunnel -c
```

Scan QR code dengan kamera (iPhone) atau aplikasi Expo Go (Android). Tekan `w` di terminal untuk membuka versi web.

> - Notifikasi hanya berjalan di HP fisik. Izinkan notifikasi untuk **Expo Go** di Pengaturan HP.
> - Kalau HP dan laptop di Wi-Fi yang sama, `npx expo start --go` (tanpa tunnel) jauh lebih cepat.
> - Pakai `-c` hanya setelah memasang library baru.

---

## 🧪 Skenario Uji Coba

Gunakan **HP** sebagai pelanggan dan **laptop** (tekan `w`) sebagai admin.

1. **Pesan** — pelanggan membuat pesanan: lampirkan PDF/foto, pilih _Dokumen · Berwarna · Bolak-balik · Jilid spiral_, 10 lembar, tulis catatan, pilih _Transfer_. Total dihitung otomatis.
2.
