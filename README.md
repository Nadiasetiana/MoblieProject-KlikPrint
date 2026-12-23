# 🖨️ KlikPrint

Aplikasi pemesanan jasa cetak (dokumen, foto, poster) untuk mahasiswa. Pelanggan cukup memesan dari HP, mengunggah file, lalu tinggal mengambil cetakan di toko. Admin toko memproses pesanan dan setiap perubahan status langsung dikabarkan ke HP pelanggan lewat notifikasi.

Proyek kelompok **Praktikum Pemrograman Mobile**, Universitas Muhammadiyah Malang.

| Anggota          |
| ---------------- |
| Niken Nur Faizah |
| Nadia Setiana    |

---

## ✨ Fitur

**Pelanggan**

- Daftar & masuk akun (Supabase Auth), sesi tersimpan aman di HP
- Lihat layanan cetak beserta harga per lembar
- Buat pesanan: pilih layanan, jumlah lembar, kode promo, dan lampirkan file dari **dokumen**, **kamera**, atau **galeri**
- Lacak status pesanan: Diterima → Dicetak → Siap → Diambil
- Salin kode pesanan ke clipboard
- Cek area & ongkir pengantaran berdasarkan **lokasi GPS** atau pilihan kota
- Info libur nasional terdekat (toko tutup)
- Notifikasi: konfirmasi pesanan, pengingat pesanan belum diproses, **pengingat ambil pesanan** (hari & jam dipilih sendiri), **pengingat harian** (jam dipilih sendiri), dan kabar status dari toko
- Pengaturan: akun, izin & preferensi notifikasi, mode gelap

**Admin toko**

- Dashboard semua pesanan + statistik per status
- Filter pesanan, lihat data pemesan, ubah status / batalkan pesanan
- Notifikasi push saat ada pesanan baru

---

## 🧰 Teknologi

| Bagian           | Yang dipakai                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Framework        | Expo SDK 58, React Native, TypeScript                                                              |
| Navigasi         | expo-router (file-based routing, Stack)                                                            |
| Backend          | Supabase (Auth, Postgres, Row Level Security, Realtime, pg_net)                                    |
| Penyimpanan aman | expo-secure-store                                                                                  |
| Akses perangkat  | expo-document-picker, expo-camera, expo-image-picker, expo-location, expo-clipboard                |
| Notifikasi       | expo-notifications, expo-device, expo-constants, Expo Push API, Firebase Cloud Messaging (Android) |
| API eksternal    | API Wilayah Indonesia (emsifa), Nager.Date (hari libur)                                            |

---

## 📚 Penerapan Materi Modul 1–6

### Modul 1 — Sintaks & UI Dasar

| Kriteria                 | Lokasi                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Custom function & loop   | `formatRupiah`, `formatFileSize`, `getNextStatus` di `src/data/service.ts`; `.map()` untuk daftar layanan, pesanan, promo |
| Type & array of objects  | `OrderStatus`, `Service`, `Order`, array `services` di `src/data/service.ts`                                              |
| Inline & external styles | External: `src/constants/styles.ts`; inline: `style={{ ... }}` di tiap layar                                              |

### Modul 2 — State, Hooks & Navigasi

| Kriteria                         | Lokasi                                                                |
| -------------------------------- | --------------------------------------------------------------------- |
| `useState` & `useEffect`         | Semua layar dan context (`src/app`, `src/constants`)                  |
| `push()`, `back()`, `replace()`  | `src/app/index.tsx`, `src/app/orders/[id].tsx`, `src/app/_layout.tsx` |
| `_layout.tsx` & `<Stack.Screen>` | `src/app/_layout.tsx`, judul dinamis di `src/app/orders/[id].tsx`     |

### Modul 3 — Asynchronous & API Call

| Kriteria                               | Lokasi                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| Data External API → Object (Interface) | `getProvinces`, `getCities`, `getNextHoliday` di `src/services/api.ts`           |
| Custom & pre-built async function      | `async/await` + `fetch()` / `response.json()` di `src/services/api.ts`           |
| `.then()`, `.resolve()`, `.reject()`   | `checkDelivery` (`new Promise`) dan validasi kode promo di `src/services/api.ts` |

### Modul 4 — Database & Autentikasi

| Kriteria                                   | Lokasi                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| Secure Token Storage                       | Adapter `expo-secure-store` di `src/lib/supabase.ts`                     |
| Auth flow (daftar, masuk, keluar, loading) | `src/app/(auth)/login.tsx`, `signOut` di `src/constants/authcontext.tsx` |
| Global AuthContext & real-time session     | `onAuthStateChange` di `src/constants/authcontext.tsx`                   |
| Route protection guard                     | `RootNavigator` di `src/app/_layout.tsx`                                 |

### Modul 5 — Device Access

| Kriteria           | Lokasi                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Library dari modul | `expo-document-picker` & `expo-image-picker` di `src/app/orders/new.tsx`, `expo-camera` di `src/components/CameraCapture.tsx`, `expo-location` di `src/app/delivery.tsx` |
| Library lain       | `expo-clipboard` (salin kode pesanan & promo)                                                                                                                            |

### Modul 6 — Push Notification

| Kriteria                     | Lokasi                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Notifikasi lokal & terjadwal | `src/services/notifications.ts` (pesanan dibuat, pengingat, pengingat ambil, pengingat harian)  |
| Pendaftaran token push       | `registerForPushNotificationsAsync` + tabel `push_tokens` (`supabase-push.sql`)                 |
| Push jarak jauh              | Trigger server `orders_push_notify` (`supabase-push-server.sql`) + uji coba di layar Notifikasi |
| Penerima & perutean          | `src/constants/notificationcontext.tsx` (foreground, background, cold start → Detail Pesanan)   |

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

Buka **Supabase → SQL Editor → New query**, lalu jalankan file berikut **berurutan**:

1. `supabase-admin.sql` — tabel `orders`, `admins`, RLS, realtime
2. `supabase-push.sql` — tabel `push_tokens`
3. `supabase-push-server.sql` — trigger push dari server + tabel `notification_logs`

Jadikan sebuah akun sebagai admin:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'email_admin@gmail.com'
on conflict do nothing;
```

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

> Notifikasi hanya berjalan di HP fisik. Izinkan notifikasi untuk **Expo Go** di Pengaturan HP.

---

## 🧪 Cara Menguji Notifikasi

1. **HP** — login sebagai **pelanggan** → buat pesanan → muncul _"Pesanan diterima"_.
2. **Laptop** (tekan `w`) — login sebagai **admin** → ubah status pesanan tadi.
3. HP pelanggan menerima push (_Dicetak / Siap diambil / Terima kasih / Dibatalkan_), walaupun aplikasinya sedang ditutup.
4. Ketuk notifikasi → aplikasi membuka **Detail Pesanan**.
5. Cek riwayat pengiriman di Supabase, tabel **`notification_logs`**.

---

## 📁 Struktur Folder

```
src/
├── app/                      # Layar (expo-router)
│   ├── (auth)/login.tsx      # Masuk & daftar
│   ├── _layout.tsx           # Stack + route guard + provider
│   ├── index.tsx             # Beranda pelanggan / dashboard admin
│   ├── orders/new.tsx        # Buat pesanan + lampiran file
│   ├── orders/[id].tsx       # Detail pesanan + pengingat ambil
│   ├── delivery.tsx          # Cek pengantaran (GPS)
│   ├── notifications.tsx     # Pusat notifikasi & uji coba
│   ├── settings.tsx          # Pengaturan
│   └── theme.tsx             # Pilihan tema
├── components/               # AdminDashboard, CameraCapture, Glass, TimeStepper
├── constants/                # Context (auth, order, notifikasi, tema), palet & styles
├── data/service.ts           # Type, interface, data layanan, fungsi bantu
├── lib/supabase.ts           # Client Supabase + SecureStore
└── services/                 # API eksternal, lokasi, pesanan, notifikasi, push token
supabase-admin.sql            # Tabel pesanan, admin, RLS
supabase-push.sql             # Tabel push token
supabase-push-server.sql      # Trigger push dari server
```
