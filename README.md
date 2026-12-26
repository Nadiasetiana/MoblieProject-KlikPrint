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

- **Onboarding** 4 slide saat aplikasi pertama kali dibuka (bisa dilihat lagi dari halaman login)
- Daftar & masuk akun (Supabase Auth), sesi tersimpan aman di HP
- **Kunci sidik jari / Face ID** saat aplikasi dibuka (opsional, dinyalakan di Pengaturan)
- Lihat layanan cetak beserta harga dasar per lembar
- **Buat pesanan** dalam 6 langkah:
  1. Lampirkan file dari **dokumen**, **kamera**, atau **galeri** (maks. 20 MB, otomatis diunggah ke server)
  2. Pilih layanan (dokumen / foto / poster)
  3. **Opsi cetak**: ukuran kertas, warna, bolak-balik, jilid, laminasi, dll. Harga per lembar dihitung otomatis
  4. Jumlah lembar, kode promo, dan **catatan untuk admin**
  5. **Ambil di toko** atau **antar ke lokasi** (area Malang, ongkir dihitung otomatis dari jarak GPS)
  6. **Metode pembayaran**: tunai di kasir atau transfer / e-wallet
- **Animasi sukses** (centang + konfeti + getar) setelah pesanan terkirim
- **Skeleton loading** (kerangka berkilau) selama daftar pesanan dimuat
- **Nomor antrean harian** + posisi antrean + **perkiraan jam selesai** (diperbarui otomatis)
- Lacak status pesanan: Diterima → Dicetak → Siap → Diambil
- **Unggah bukti transfer** dan pantau status pembayaran (belum bayar → menunggu verifikasi → lunas / ditolak)
- **QR ambil pesanan** saat pesanan siap, ditunjukkan ke kasir (atau ke kurir untuk pesanan antar)
- Bayar **ongkir terpisah**: tunai ke kurir atau scan **QRIS** toko + unggah bukti
- **Struk digital (PDF)**: unduh & bagikan lewat WhatsApp / email / simpan ke File
- **Chat Toko**: buka WhatsApp toko dengan pesan berisi kode pesanan
- **Rating & ulasan** (1–5 bintang) setelah pesanan selesai
- **Pesan Lagi**: form terisi otomatis dari pesanan lama, termasuk file-nya (tanpa unggah ulang)
- Buka / unduh file cetak sendiri dari server
- Penanda **toko buka / tutup** dan jam buka berikutnya
- Salin kode pesanan ke clipboard
- Cek area & ongkir pengantaran berdasarkan **lokasi GPS**
- Info libur nasional terdekat
- Notifikasi: konfirmasi pesanan, pengingat pesanan belum diproses, **pengingat ambil pesanan** (hari & jam dipilih sendiri), **pengingat harian**, dan kabar status dari toko
- Pengaturan: akun, izin & preferensi notifikasi, mode gelap, kunci aplikasi

### Admin toko

- Dashboard semua pesanan + statistik per status + filter
- Setiap kartu pesanan menampilkan nomor antrean, opsi cetak, catatan pelanggan, dan status pembayaran
- **Buka / unduh file** pelanggan dari Supabase Storage
- Ubah status / batalkan pesanan (pelanggan otomatis mendapat push)
- **Verifikasi pembayaran**: lihat foto bukti, tandai lunas, atau tolak bukti
- **Scan QR ambil**: pindai QR pelanggan (atau ketik kode `KP-XXXXXX`), lalu konfirmasi pesanan sudah diambil / sudah sampai
- **Pengantaran**: lihat alamat & rute di Google Maps, verifikasi pembayaran ongkir
- **Atur Toko**: jam buka & hari buka, tutup sementara, terima pesanan saat tutup, info rekening transfer, **nomor WhatsApp toko**, kecepatan cetak (untuk perkiraan antrean), serta pengaturan kurir (hari kurir, jarak maksimal, tarif ongkir, QRIS)
- **Laporan Toko**: pendapatan per periode, tagihan belum dibayar, grafik pendapatan per hari, **kepuasan pelanggan (rata-rata bintang & ulasan terbaru)**, layanan terlaris, opsi cetak terpopuler, jam tersibuk, dan tombol bagikan ringkasan
- Unduh **struk PDF** pesanan pelanggan

---

## 🧰 Teknologi

| Bagian           | Yang dipakai                                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework        | Expo SDK 58, React Native, TypeScript                                                                                                                                                          |
| Navigasi         | expo-router (file-based routing, Stack, typed routes)                                                                                                                                          |
| Backend          | Supabase (Auth, Postgres, Row Level Security, Realtime, Storage, RPC function, trigger, pg_net)                                                                                                |
| Penyimpanan aman | expo-secure-store                                                                                                                                                                              |
| Akses perangkat  | expo-document-picker, expo-camera (foto & scan QR), expo-image-picker, expo-location, expo-clipboard, expo-file-system, expo-haptics (getar), expo-local-authentication (sidik jari / Face ID) |
| Struk PDF        | expo-print (HTML → PDF), expo-sharing (menu bagikan)                                                                                                                                           |
| Animasi          | Animated (bawaan React Native): konfeti, skeleton, onboarding                                                                                                                                  |
| Tampilan file    | expo-web-browser (pratinjau file & bukti bayar)                                                                                                                                                |
| QR code          | react-native-qrcode-svg + react-native-svg                                                                                                                                                     |
| Notifikasi       | expo-notifications, expo-device, expo-constants, Expo Push API, Firebase Cloud Messaging (Android)                                                                                             |
| API eksternal    | API Wilayah Indonesia (emsifa), Nager.Date (hari libur)                                                                                                                                        |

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

| Kriteria           | Lokasi                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library dari modul | `expo-document-picker` & `expo-image-picker` (`src/app/orders/new.tsx`, `src/components/PaymentCard.tsx`), `expo-camera` (`src/components/CameraCapture.tsx`, scan QR di `src/app/scan.tsx`), `expo-location` (`src/app/delivery.tsx`)                                                                                                  |
| Library lain       | `expo-clipboard` (salin kode), `expo-file-system` (baca file untuk diunggah), `expo-haptics` (getar sukses, `src/components/SuccessOverlay.tsx`), `expo-local-authentication` (kunci aplikasi, `src/services/biometric.ts`), `expo-print` + `expo-sharing` (struk PDF, `src/services/receipt.ts`), `react-native-qrcode-svg` (QR ambil) |
| Dokumentasi PDF    | `docs/Dokumentasi-Alur-Logika-KlikPrint.pdf`                                                                                                                                                                                                                                                                                            |

### Modul 6 — Push Notification

| Kriteria                     | Lokasi                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Notifikasi lokal & terjadwal | `src/services/notifications.ts` (pesanan dibuat, pengingat, pengingat ambil, pengingat harian)  |
| Pendaftaran token push       | `registerForPushNotificationsAsync` + tabel `push_tokens` (`supabase-push.sql`)                 |
| Push jarak jauh              | Trigger server `orders_push_notify` (`supabase-push-server.sql`) + uji coba di layar Notifikasi |
| Penerima & perutean          | `src/constants/notificationcontext.tsx` (foreground, background, cold start → Detail Pesanan)   |

---

## 🆕 Fitur Tambahan (setelah Modul 6)

| No  | Fitur                                                                          | File utama                                                                                   | SQL                                                |
| --- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 1   | Unggah file ke Supabase Storage (buka & unduh untuk admin)                     | `src/services/storageApi.ts`, `src/app/orders/[id].tsx`                                      | `supabase-storage.sql`                             |
| 2   | Opsi cetak + harga otomatis                                                    | `src/data/printOptions.ts`, `src/app/orders/new.tsx`                                         | `supabase-print-options.sql`                       |
| 3   | QR ambil pesanan + scan admin                                                  | `src/components/PickupQR.tsx`, `src/app/scan.tsx`                                            | —                                                  |
| 4   | Nomor antrean + perkiraan selesai + kecepatan cetak diatur admin               | `src/services/queueApi.ts`, `src/app/shop-settings.tsx`                                      | `supabase-queue.sql`, `supabase-shop-settings.sql` |
| 5   | Pesan ulang + catatan untuk admin                                              | `src/app/orders/new.tsx`, `src/app/orders/[id].tsx`                                          | `supabase-notes-reorder.sql`                       |
| 6   | Jam buka toko (buka / tutup)                                                   | `src/components/ShopStatusBanner.tsx`, `src/app/shop-settings.tsx`                           | `supabase-shop-hours.sql`                          |
| 7   | Pembayaran tunai / transfer + bukti bayar                                      | `src/components/PaymentCard.tsx`                                                             | `supabase-payment.sql`                             |
| 8   | Laporan toko untuk admin                                                       | `src/data/report.ts`, `src/app/report.tsx`                                                   | —                                                  |
| 9   | Pengantaran area Malang (ongkir per jarak, kurir, QRIS, bayar ongkir terpisah) | `src/app/delivery.tsx`, `src/components/DeliveryPaymentCard.tsx`, `src/services/location.ts` | `supabase-delivery.sql`                            |
| 10  | Onboarding (pengenalan aplikasi)                                               | `src/app/onboarding.tsx`, `src/services/onboarding.ts`                                       | —                                                  |
| 11  | Animasi sukses: konfeti + getar                                                | `src/components/SuccessOverlay.tsx`                                                          | —                                                  |
| 12  | Skeleton loading                                                               | `src/components/Skeleton.tsx`                                                                | —                                                  |
| 13  | Struk digital PDF + bagikan                                                    | `src/services/receipt.ts`                                                                    | —                                                  |
| 14  | Chat Toko via WhatsApp                                                         | `src/services/contact.ts`                                                                    | `supabase-extra.sql`                               |
| 15  | Rating & ulasan + rata-rata di Laporan                                         | `src/components/RatingCard.tsx`, `src/app/report.tsx`                                        | `supabase-extra.sql`                               |
| 16  | Kunci sidik jari / Face ID                                                     | `src/services/biometric.ts`, `src/components/AppLock.tsx`                                    | —                                                  |

**Keamanan data:** semua aturan akses dijaga di server (Row Level Security & fungsi `security definer`). Pelanggan hanya bisa melihat pesanan dan file miliknya, tidak bisa mengubah status pesanan atau menandai pembayaran lunas, ongkir dihitung server, rating hanya bisa diberikan pemilik pesanan yang sudah selesai (fungsi `submit_review`), dan nomor antrean dibuat oleh trigger database.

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

| Urutan | File                         | Isi                                                                          |
| ------ | ---------------------------- | ---------------------------------------------------------------------------- |
| 1      | `supabase-admin.sql`         | Tabel `orders`, `admins`, RLS, realtime                                      |
| 2      | `supabase-push.sql`          | Tabel `push_tokens`                                                          |
| 3      | `supabase-push-server.sql`   | Trigger push dari server + tabel `notification_logs`                         |
| 4      | `supabase-storage.sql`       | Bucket privat `order-files` + aturan akses file                              |
| 5      | `supabase-print-options.sql` | Kolom opsi cetak & harga per lembar                                          |
| 6      | `supabase-queue.sql`         | Nomor antrean harian + fungsi `get_queue_info`                               |
| 7      | `supabase-shop-settings.sql` | Tabel `shop_settings` (kecepatan cetak)                                      |
| 8      | `supabase-notes-reorder.sql` | Kolom catatan & pilihan opsi (pesan ulang)                                   |
| 9      | `supabase-shop-hours.sql`    | Jam buka toko + fungsi `get_shop_status`                                     |
| 10     | `supabase-payment.sql`       | Kolom pembayaran + fungsi `submit_payment_proof`                             |
| 11     | `supabase-delivery.sql`      | Pengantaran: pengaturan kurir, ongkir per jarak, QRIS, bayar ongkir terpisah |
| 12     | `supabase-extra.sql`         | Nomor WhatsApp toko + rating & ulasan (`submit_review`)                      |

Jadikan sebuah akun sebagai admin:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'email_admin@gmail.com'
on conflict do nothing;
```

Setelah itu buka **Atur Toko** dari akun admin untuk mengisi jam buka, **info rekening transfer**, **nomor WhatsApp toko**, titik lokasi toko, dan QRIS yang asli.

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
> - Di Expo Go (iPhone), kunci aplikasi memakai kode sandi HP; Face ID asli berjalan di APK hasil build.

### 6. Build APK (Android)

```bash
eas build -p android --profile preview
```

Hasilnya berupa file **APK** yang bisa langsung dipasang. Nama aplikasi (**KlikPrint**) dan ikon diatur di `app.json` (`name`, `icon`, `android.adaptiveIcon`).

---

## 🧪 Skenario Uji Coba

Gunakan **HP** sebagai pelanggan dan **laptop** (tekan `w`) sebagai admin.

1. **Pesan** — pelanggan membuat pesanan: lampirkan PDF/foto, pilih _Dokumen · Berwarna · Bolak-balik · Jilid spiral_, 10 lembar, tulis catatan, pilih _Transfer_. Total dihitung otomatis.
2. **Antrean** — Detail Pesanan menampilkan **ANTREAN #**, jumlah pesanan di depan, dan perkiraan jam selesai.
3. **Admin** — kartu pesanan menampilkan nomor antrean, opsi, catatan kuning, dan _Transfer · Belum bayar_. Admin menekan **Buka File**.
4. **Bayar** — pelanggan menekan **Unggah Bukti Transfer** → admin melihat bukti → **Tandai Lunas** (atau **Tolak Bukti** lalu pelanggan unggah ulang).
5. **Proses** — admin: **Mulai Cetak** → **Tandai Siap Diambil**. HP pelanggan menerima push walaupun aplikasi ditutup.
6. **Ambil** — pelanggan membuka kartu **QR Ambil Pesanan** → admin **Scan QR Ambil** (atau ketik kode) → **Konfirmasi Sudah Diambil**.
7. **Pesan Lagi** — pelanggan membuka pesanan selesai → **Pesan Lagi** → form terisi otomatis termasuk file.
8. **Jam buka** — admin mengubah jam / **Tutup sementara** di Atur Toko → penanda di Home pelanggan ikut berubah.
9. **Ulasan** — pelanggan membuka pesanan selesai → beri bintang & ulasan → admin melihat rata-rata di **Laporan → Kepuasan pelanggan**.
10. **Laporan** — admin membuka **Laporan** → pilih periode → **Bagikan Ringkasan**.
11. **Struk & chat** — di Detail Pesanan tekan **Unduh Struk** (menu bagikan PDF) dan **Chat Toko** (WhatsApp terbuka dengan kode pesanan).
12. **Antar** — pelanggan memilih _Antar ke lokasi_ → admin membuka rute di Google Maps → pelanggan menunjukkan QR ke kurir → admin **Konfirmasi Sudah Sampai**.
13. **Kunci** — pelanggan menyalakan **Kunci dengan sidik jari** di Pengaturan → tutup aplikasi > 30 detik → buka lagi, aplikasi meminta verifikasi.
14. Cek riwayat push di Supabase, tabel **`notification_logs`**, dan file di **Storage → order-files**.

---

## 📁 Struktur Folder

```
src/
├── app/                      # Layar (expo-router)
│   ├── (auth)/login.tsx      # Masuk & daftar
│   ├── onboarding.tsx        # Slide pengenalan aplikasi
│   ├── _layout.tsx           # Stack + route guard + provider
│   ├── index.tsx             # Beranda pelanggan / dashboard admin
│   ├── orders/new.tsx        # Buat pesanan (file, layanan, opsi, promo, catatan, pembayaran)
│   ├── orders/[id].tsx       # Detail pesanan (antrean, QR, pembayaran, file, pengingat)
│   ├── scan.tsx              # Admin: scan QR ambil pesanan
│   ├── shop-settings.tsx     # Admin: jam buka, info rekening, kecepatan cetak
│   ├── report.tsx            # Admin: laporan toko
│   ├── delivery.tsx          # Cek area & ongkir pengantaran (GPS)
│   ├── notifications.tsx     # Pusat notifikasi & uji coba
│   ├── settings.tsx          # Pengaturan
│   └── theme.tsx             # Pilihan tema
├── components/
│   ├── AdminDashboard.tsx    # Dashboard admin
│   ├── PaymentCard.tsx       # Kartu pembayaran (unggah bukti / verifikasi)
│   ├── DeliveryPaymentCard.tsx # Pembayaran ongkir (tunai / QRIS)
│   ├── RatingCard.tsx        # Bintang & ulasan
│   ├── SuccessOverlay.tsx    # Animasi sukses (konfeti + getar)
│   ├── Skeleton.tsx          # Skeleton loading
│   ├── AppLock.tsx           # Layar kunci sidik jari / Face ID
│   ├── PickupQR.tsx          # QR ambil pesanan
│   ├── ShopStatusBanner.tsx  # Penanda toko buka / tutup
│   ├── CameraCapture.tsx     # Kamera
│   ├── TimeStepper.tsx       # Pemilih jam
│   └── Glass.tsx             # Efek kaca
├── constants/                # Context (auth, order, notifikasi, tema), palet & styles
├── data/
│   ├── service.ts            # Type, interface, data layanan, fungsi bantu
│   ├── printOptions.ts       # Opsi cetak & hitung harga
│   └── report.ts             # Hitung laporan
├── lib/supabase.ts           # Client Supabase + SecureStore
└── services/                 # API eksternal, lokasi, pesanan, storage, antrean, toko, notifikasi, push token,
                              # struk PDF (receipt), WhatsApp (contact), biometrik, onboarding
docs/                         # Dokumentasi alur logika (PDF)
supabase-*.sql                # Skrip database (lihat tabel urutan di atas)
```
