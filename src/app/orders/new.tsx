import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import SuccessOverlay from "../../components/SuccessOverlay"; // FITUR ANIMASI SUKSES
import { useOrders } from "../../constants/ordercontext";
import { getPalette } from "../../constants/palette";
import { useTheme } from "../../constants/themecontext";
import {
  DELIVERY_PAY_METHOD_LABEL,
  formatFileSize,
  formatRupiah,
  FULFILLMENT_LABEL,
  paymentMethodLabel,
  services,
  type Attachment,
  type DeliveryPayMethod,
  type Fulfillment,
  type PaymentMethod,
} from "../../data/service";
import { validateVoucher, type Voucher } from "../../services/api";
import { toOrderCode } from "../../services/orderApi";
// MODUL 5: library akses perangkat
import * as DocumentPicker from "expo-document-picker"; // pilih file dari penyimpanan HP
import * as ImagePicker from "expo-image-picker"; // pilih foto dari galeri (library lain)
import CameraCapture from "../../components/CameraCapture"; // kamera (expo-camera)
import { GlassBackground, GlassFill } from "../../components/Glass";
import { MAX_FILE_SIZE } from "../../services/storageApi"; // FITUR STORAGE: batas ukuran file
// FITUR OPSI CETAK: daftar opsi per layanan + hitung harga otomatis
import {
  calculatePrice,
  defaultSelection,
  formatExtra,
  getOptionGroups,
  type Selection,
} from "../../data/printOptions";
// FITUR JAM BUKA: status toko buka / tutup
import ShopStatusBanner, {
  closedMessage,
  useShopStatus,
} from "../../components/ShopStatusBanner";
// FITUR PENGANTARAN: lokasi GPS pelanggan -> jarak ke toko -> ongkir
import * as Location from "expo-location";
import { formatDistance, getShippingByDistance } from "../../services/location";
import {
  DEFAULT_SHOP_SETTINGS,
  deliveryUnavailableMessage,
  fetchShopSettings,
  isDeliveryAvailableToday,
  toDeliveryRates,
  type ShopSettings,
} from "../../services/shopSettingsApi";

// Jenis file yang boleh dicetak: PDF, Word, dan gambar
const PRINTABLE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/*",
];
const PHOTO_SERVICE_ID = "2"; // id layanan "Cetak Foto" di data/service.ts

const SOURCE_LABEL = { dokumen: "Dokumen", kamera: "Kamera", galeri: "Galeri" };
const NOTES_MAX = 300; // FITUR CATATAN: sama dengan batas di supabase-notes-reorder.sql
const ADDRESS_MAX = 200; // FITUR PENGANTARAN: sama dengan batas di supabase-delivery.sql

// FITUR PENGANTARAN: titik tujuan dari GPS (ongkirnya dihitung dari tarif terbaru admin)
// inMalang: hasil cek nama daerah (null = nama daerah tidak bisa dibaca, mis. di web)
type DeliveryPoint = {
  lat: number;
  lng: number;
  place: string;
  inMalang: boolean | null;
};

// FITUR BARU: form Buat Pesanan
export default function NewOrderPage() {
  const router = useRouter();
  // serviceId dikirim dari kartu layanan di Home (opsional)
  // reorderId dikirim dari tombol "Pesan Lagi" di Detail Pesanan (opsional)
  // fulfillment="antar" dikirim dari halaman Cek Pengantaran (opsional)
  const params = useLocalSearchParams<{
    serviceId?: string;
    reorderId?: string;
    fulfillment?: string;
  }>();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { addOrder, orders } = useOrders();
  // FITUR JAM BUKA: kalau toko tutup & admin tidak menerima pesanan saat tutup -> kirim diblokir
  const shopStatus = useShopStatus();
  const orderingBlocked =
    !!shopStatus && !shopStatus.isOpen && !shopStatus.acceptWhenClosed;

  // FITUR PESAN ULANG: pesanan lama yang dijadikan contoh isian form
  const source = params.reorderId
    ? orders.find((o) => o.id === params.reorderId)
    : undefined;
  const sourceService = source
    ? services.find((s) => s.name === source.serviceName)
    : undefined;
  const initialService =
    sourceService ??
    services.find((s) => s.id === params.serviceId) ??
    services[0];

  // ---------- useState ----------
  const [title, setTitle] = useState(source?.title ?? ""); // nama file / judul pesanan
  const [serviceId, setServiceId] = useState(initialService.id); // layanan yang dipilih
  const [sheets, setSheets] = useState(source?.sheets ?? 1); // jumlah lembar
  const [total, setTotal] = useState(0); // total harga
  // FITUR OPSI CETAK: pilihan ukuran / warna / sisi / finishing
  const [selection, setSelection] = useState<Selection>(() => ({
    ...defaultSelection(initialService.type),
    ...(source?.printSelection ?? {}), // FITUR PESAN ULANG: opsi pesanan lama
  }));
  // FITUR CATATAN: pesan untuk admin (opsional)
  const [notes, setNotes] = useState(source?.notes ?? "");
  // FITUR PEMBAYARAN: tunai di kasir / transfer
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    source?.paymentMethod ?? "tunai",
  );
  // FITUR PENGANTARAN: ambil di toko / antar ke lokasi pelanggan
  const [fulfillment, setFulfillment] = useState<Fulfillment>(
    source?.fulfillment ?? (params.fulfillment === "antar" ? "antar" : "ambil"),
  );
  const [deliveryPoint, setDeliveryPoint] = useState<DeliveryPoint | null>(
    () =>
      source?.deliveryLat != null && source?.deliveryLng != null
        ? {
            lat: source.deliveryLat,
            lng: source.deliveryLng,
            place: "Lokasi dari pesanan sebelumnya",
            inMalang: true,
          }
        : null,
  );
  const [deliveryPayMethod, setDeliveryPayMethod] = useState<DeliveryPayMethod>(
    source?.deliveryPayMethod ?? "tunai",
  );
  // Pengaturan toko: tarif ongkir, jangkauan, jadwal kurir, QRIS (diatur admin)
  const [shop, setShop] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [deliveryAddress, setDeliveryAddress] = useState(
    source?.deliveryAddress ?? "",
  );
  const [locating, setLocating] = useState(false);
  const [deliveryError, setDeliveryError] = useState("");
  const [error, setError] = useState(""); // pesan validasi
  // State untuk fitur Kode Promo
  const [voucherCode, setVoucherCode] = useState("");
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [voucherMessage, setVoucherMessage] = useState("");
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  // MODUL 5: file yang akan dicetak + kamera
  // FITUR PESAN ULANG: file lama dipakai lagi lewat path di Storage (tidak perlu unggah ulang)
  const [attachment, setAttachment] = useState<Attachment | null>(
    source?.attachment?.path ? { ...source.attachment, uri: "" } : null,
  );
  const [cameraOpen, setCameraOpen] = useState(false);
  const [fileError, setFileError] = useState("");
  // Simpan ke Supabase
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  // FITUR ANIMASI SUKSES: pesanan yang baru terkirim (null = belum ada)
  const [success, setSuccess] = useState<{
    id: string;
    code: string;
    title: string;
  } | null>(null);
  const leaving = useRef(false); // cegah pindah halaman dua kali (tombol + otomatis)

  const goToDetail = () => {
    if (!success || leaving.current) return;
    leaving.current = true;
    // router.replace(): form diganti halaman detail, jadi tombol back tidak kembali ke form
    router.replace({ pathname: "/orders/[id]", params: { id: success.id } });
  };

  const selectedService =
    services.find((s) => s.id === serviceId) ?? services[0];
  // FITUR OPSI CETAK: harga per lembar + tambahan dihitung dari opsi yang dipilih
  const optionGroups = getOptionGroups(selectedService.type);
  const price = calculatePrice(selectedService, selection, sheets);
  const subtotal = price.subtotal;
  const discount = voucher ? Math.round((subtotal * voucher.percent) / 100) : 0;
  // FITUR PENGANTARAN: ongkir dihitung dari titik GPS + tarif admin, DIBAYAR TERPISAH (tidak masuk total cetak)
  const courierToday = isDeliveryAvailableToday(shop);
  const shipping = deliveryPoint
    ? getShippingByDistance(
        deliveryPoint.lat,
        deliveryPoint.lng,
        toDeliveryRates(shop),
      )
    : null;
  const deliverable =
    !!shipping?.deliverable && deliveryPoint?.inMalang !== false;
  const deliveryFee =
    fulfillment === "antar" && deliverable && shipping ? shipping.cost : 0;

  // ---------- useEffect ----------
  // Ganti layanan -> opsi kembali ke pilihan bawaan layanan tersebut
  // (dilewati saat pertama dibuka, supaya opsi dari "Pesan Lagi" tidak tertimpa)
  const firstServiceRun = useRef(true);
  useEffect(() => {
    if (firstServiceRun.current) {
      firstServiceRun.current = false;
      return;
    }
    setSelection(defaultSelection(selectedService.type));
  }, [serviceId]);

  // Total dihitung ulang setiap kali layanan, opsi, jumlah lembar, promo, atau ongkir berubah
  useEffect(() => {
    const service = services.find((s) => s.id === serviceId) ?? services[0];
    const { subtotal: priceNow } = calculatePrice(service, selection, sheets);
    const cut = voucher ? Math.round((priceNow * voucher.percent) / 100) : 0;
    setTotal(priceNow - cut); // ongkir tidak ikut, punya tagihan sendiri
  }, [serviceId, selection, sheets, voucher]);

  // FITUR PENGANTARAN: ambil pengaturan toko terbaru (tarif & jadwal kurir)
  useEffect(() => {
    fetchShopSettings()
      .then(setShop)
      .catch(() => {});
  }, []);

  // FITUR PENGANTARAN: ambil lokasi GPS (expo-location) lalu hitung jarak & ongkir
  const handleUseMyLocation = async () => {
    setLocating(true);
    setDeliveryError("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setDeliveryError(
          "Izin lokasi ditolak. Aktifkan izin lokasi untuk memakai pengantaran.",
        );
        return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = current.coords;
      // Nama daerah untuk cek "area Malang" (boleh gagal, mis. di web -> cukup cek jarak)
      let place = "";
      let inMalang: boolean | null = null;
      try {
        const [p] = await Location.reverseGeocodeAsync(current.coords);
        if (p) {
          place = [p.street, p.district, p.city ?? p.subregion]
            .filter(Boolean)
            .join(", ");
          const area = [p.city, p.subregion, p.region, p.district]
            .filter(Boolean)
            .join(" ");
          inMalang = area ? /malang/i.test(area) : null;
        }
      } catch {
        place = "";
      }
      const result = getShippingByDistance(
        latitude,
        longitude,
        toDeliveryRates(shop),
      );
      setDeliveryPoint({
        lat: latitude,
        lng: longitude,
        place: place || "Lokasimu saat ini",
        inMalang,
      });
      if (inMalang === false) {
        setDeliveryError(
          "Lokasimu di luar area Malang. Pengantaran khusus area Malang, silakan pilih ambil di toko.",
        );
      } else if (!result.deliverable) {
        setDeliveryError(
          `Lokasimu ${formatDistance(result.distanceKm)} dari toko. Pengantaran hanya sampai ${shop.deliveryMaxKm} km, silakan pilih ambil di toko.`,
        );
      }
    } catch {
      setDeliveryError(
        "Gagal mengambil lokasi. Pastikan GPS / Location Services menyala.",
      );
    } finally {
      setLocating(false);
    }
  };

  const chooseFulfillment = (next: Fulfillment) => {
    if (next === "antar" && !courierToday) {
      setDeliveryError(deliveryUnavailableMessage(shop));
      return;
    }
    setFulfillment(next);
    setDeliveryError("");
    // Pertama kali memilih "antar" -> langsung minta lokasi
    if (next === "antar" && !deliveryPoint && !locating) handleUseMyLocation();
  };

  const chooseOption = (groupKey: string, choiceId: string) =>
    setSelection((prev) => ({ ...prev, [groupKey]: choiceId }));

  // FITUR BARU: cek kode promo -> Promise dengan .then() / .catch() / .finally()
  const handleApplyVoucher = () => {
    if (voucherCode.trim() === "") {
      setVoucherMessage("Masukkan kode promo dulu.");
      return;
    }
    setCheckingVoucher(true);
    setVoucherMessage("");
    validateVoucher(voucherCode)
      .then((result) => {
        // resolve(): kode benar
        setVoucher(result);
        setVoucherMessage(`Berhasil! ${result.label} dipakai.`);
      })
      .catch((err: Error) => {
        // reject(): kode salah
        setVoucher(null);
        setVoucherMessage(err.message);
      })
      .finally(() => setCheckingVoucher(false));
  };

  const removeVoucher = () => {
    setVoucher(null);
    setVoucherCode("");
    setVoucherMessage("");
  };

  // Pesan error hilang otomatis begitu user mulai mengetik judul
  useEffect(() => {
    if (title.trim() !== "") setError("");
  }, [title]);

  // ---------- MODUL 5: LAMPIRAN FILE ----------
  // Simpan file terpilih ke state + isi judul otomatis
  // (kalau judul masih kosong atau masih nama file sebelumnya)
  const attachFile = (file: Attachment) => {
    // FITUR STORAGE: file lebih dari 20 MB ditolak (batas bucket Supabase)
    if (file.size && file.size > MAX_FILE_SIZE) {
      setFileError(`Ukuran file ${formatFileSize(file.size)}. Maksimal 20 MB.`);
      return;
    }
    if (title.trim() === "" || title === attachment?.name) setTitle(file.name);
    setAttachment(file);
    setFileError("");
  };

  // (1) DOCUMENT PICKER: tidak perlu izin, sistem menampilkan UI pemilih file
  const handlePickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: PRINTABLE_TYPES,
      copyToCacheDirectory: true, // salin ke cache agar file bisa dibaca aplikasi
      multiple: false, // hanya 1 file
    });

    // DocumentPickerCanceledResult -> canceled: true, assets: null
    // (di browser, batal kadang mengembalikan assets kosong, jadi dicek juga)
    if (result.canceled || result.assets.length === 0) return;
    // DocumentPickerSuccessResult -> assets berisi array DocumentPickerAsset
    const file = result.assets[0];
    attachFile({
      name: file.name,
      uri: file.uri,
      size: file.size,
      mimeType: file.mimeType,
      source: "dokumen",
    });
  };

  // (2) IMAGE PICKER (library lain): minta izin galeri, lalu buka galeri
  const handlePickGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Izin ditolak",
        "KlikPrint tidak bisa membuka galeri tanpa izin.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1, // kualitas penuh, karena akan dicetak
    });
    if (result.canceled || result.assets.length === 0) return;

    const photo = result.assets[0];
    attachFile({
      name: photo.fileName ?? `Foto_Galeri_${Date.now()}.jpg`,
      uri: photo.uri,
      size: photo.fileSize,
      mimeType: photo.mimeType ?? "image/jpeg",
      source: "galeri",
    });
    setServiceId(PHOTO_SERVICE_ID); // foto otomatis memakai layanan Cetak Foto
  };

  // (3) CAMERA: hasil jepretan dari komponen CameraCapture
  const handleCapture = (photo: {
    uri: string;
    width: number;
    height: number;
  }) => {
    setCameraOpen(false);
    attachFile({
      name: `Foto_Dokumen_${Date.now()}.jpg`,
      uri: photo.uri,
      mimeType: "image/jpeg",
      source: "kamera",
    });
  };

  const removeAttachment = () => setAttachment(null);

  const decreaseSheets = () => setSheets((prev) => (prev > 1 ? prev - 1 : 1));
  const increaseSheets = () =>
    setSheets((prev) => (prev < 100 ? prev + 1 : 100));

  // Simpan pesanan ke Supabase; total dihitung langsung dari promo yang dipakai
  const saveOrder = async (usedVoucher: Voucher | null) => {
    const cut = usedVoucher
      ? Math.round((subtotal * usedVoucher.percent) / 100)
      : 0;
    setSaving(true);
    setSaveError("");
    try {
      const newId = await addOrder({
        title: title.trim(),
        total: subtotal - cut, // ongkir ditagih terpisah
        serviceName: selectedService.name,
        sheets,
        printOptions: price.summary, // FITUR OPSI CETAK
        unitPrice: price.unitPrice, // FITUR OPSI CETAK
        printSelection: selection, // FITUR PESAN ULANG
        notes, // FITUR CATATAN
        paymentMethod, // FITUR PEMBAYARAN
        // FITUR PENGANTARAN
        fulfillment,
        deliveryPayMethod,
        deliveryAddress:
          fulfillment === "antar" ? deliveryAddress.trim() : undefined,
        deliveryLat: fulfillment === "antar" ? deliveryPoint?.lat : undefined,
        deliveryLng: fulfillment === "antar" ? deliveryPoint?.lng : undefined,
        discount: cut,
        voucherCode: usedVoucher?.code,
        attachment: attachment ?? undefined, // MODUL 5: file ikut tersimpan di pesanan
      });
      // FITUR ANIMASI SUKSES: tampilkan centang + konfeti dulu, lalu ke Detail Pesanan
      setSuccess({ id: newId, code: toOrderCode(newId), title: title.trim() });
    } catch (err) {
      // FITUR STORAGE: pesan dari unggah file (mis. "File gagal diunggah: ...") ditampilkan apa adanya
      const message =
        err instanceof Error &&
        ["File", "Ukuran", "Toko", "Lokasi", "Alamat", "Pengantaran"].some(
          (w) => err.message.startsWith(w),
        )
          ? err.message
          : "";
      setSaveError(
        message ||
          "Pesanan gagal dikirim. Cek koneksi internet lalu coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = () => {
    // FITUR JAM BUKA: dicek juga oleh server (trigger orders_check_shop_open)
    if (orderingBlocked && shopStatus) {
      setSaveError(`Toko sedang tutup. ${closedMessage(shopStatus)}`.trim());
      return;
    }
    if (title.trim() === "") {
      setError("Nama file / judul pesanan wajib diisi.");
      return;
    }
    // MODUL 5: percetakan butuh file, jadi lampiran wajib ada
    if (!attachment) {
      setFileError("Lampirkan file atau foto yang mau dicetak.");
      return;
    }
    // FITUR PENGANTARAN: pesanan antar butuh lokasi terjangkau + detail alamat
    if (fulfillment === "antar") {
      if (!courierToday) {
        setDeliveryError(deliveryUnavailableMessage(shop));
        return;
      }
      if (!deliveryPoint) {
        setDeliveryError(
          'Ambil lokasimu dulu dengan tombol "Pakai Lokasi Saya".',
        );
        return;
      }
      if (!deliverable) {
        setDeliveryError(
          `Lokasimu di luar area pengantaran Malang (maks. ${shop.deliveryMaxKm} km dari toko).`,
        );
        return;
      }
      if (deliveryAddress.trim() === "") {
        setDeliveryError(
          "Isi detail alamat supaya kurir mudah menemukan lokasimu.",
        );
        return;
      }
    }
    // Kode promo sudah diketik tapi belum ditekan "Pakai" -> dicek otomatis dulu
    if (voucherCode.trim() !== "" && !voucher) {
      setCheckingVoucher(true);
      validateVoucher(voucherCode)
        .then((result) => saveOrder(result)) // resolve(): kode benar -> simpan dengan diskon
        .catch((err: Error) => {
          // reject(): kode salah -> pesanan TIDAK dikirim
          setVoucherMessage(
            `${err.message}. Perbaiki atau kosongkan kode promo.`,
          );
        })
        .finally(() => setCheckingVoucher(false));
      return;
    }
    saveOrder(voucher);
  };

  // Gaya kartu kaca: transparan + garis tepi terang + bayangan lembut
  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };
  const inputStyle = [
    styles.input,
    { backgroundColor: c.surfaceAlt, color: c.text, borderColor: c.border },
  ];

  // Tombol kecil sumber file (Pilih File / Kamera / Galeri)
  const SourceChip = ({
    icon,
    label,
    onPress,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    onPress: () => void;
  }) => (
    <Pressable
      style={[styles.chip, { backgroundColor: c.primarySoft }]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={16} color={c.primary} />
      <Text style={[styles.chipText, { color: c.primary }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <GlassBackground />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- FITUR JAM BUKA: info toko buka / tutup ---------- */}
        <ShopStatusBanner status={shopStatus} c={c} />

        {/* ---------- 1. FILE (MODUL 5) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                1
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              File yang dicetak
            </Text>
          </View>

          {/* Conditional rendering: area pilih file saat kosong, kartu file saat sudah ada */}
          {attachment ? (
            <>
              <View
                style={[
                  styles.fileCard,
                  { backgroundColor: c.surfaceAlt, borderColor: c.border },
                ]}
              >
                {attachment.mimeType?.startsWith("image/") && attachment.uri ? (
                  <Image
                    source={{ uri: attachment.uri }}
                    style={styles.thumbnail}
                  />
                ) : (
                  <View
                    style={[
                      styles.thumbnail,
                      styles.center,
                      { backgroundColor: c.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="document-text"
                      size={28}
                      color={c.primary}
                    />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text
                    style={[styles.fileName, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {attachment.name}
                  </Text>
                  <Text
                    style={[styles.fileMeta, { color: c.muted }]}
                    numberOfLines={1}
                  >
                    {formatFileSize(attachment.size)} ·{" "}
                    {attachment.mimeType ?? "tipe tidak diketahui"}
                  </Text>
                  <Text style={[styles.fileMeta, { color: c.muted }]}>
                    Sumber: {attachment.source}
                  </Text>
                  <Text
                    style={[styles.fileUri, { color: c.muted }]}
                    numberOfLines={1}
                  >
                    {attachment.uri || "Memakai file dari pesanan sebelumnya"}
                  </Text>
                </View>
                <Pressable
                  onPress={removeAttachment}
                  hitSlop={10}
                  accessibilityLabel="Hapus lampiran"
                >
                  <Ionicons name="close-circle" size={24} color={c.danger} />
                </Pressable>
              </View>
              <Text style={[styles.helper, { color: c.muted }]}>
                Ganti dengan:
              </Text>
              <View style={styles.chipRow}>
                <SourceChip
                  icon="document-attach"
                  label="Pilih File"
                  onPress={handlePickDocument}
                />
                <SourceChip
                  icon="camera"
                  label="Kamera"
                  onPress={() => setCameraOpen(true)}
                />
                <SourceChip
                  icon="images"
                  label="Galeri"
                  onPress={handlePickGallery}
                />
              </View>
            </>
          ) : (
            <>
              <Pressable
                style={[
                  styles.dropzone,
                  {
                    borderColor: fileError ? c.danger : c.primary,
                    backgroundColor: c.primarySoft,
                  },
                ]}
                onPress={handlePickDocument}
              >
                <View style={[styles.dropIcon, { backgroundColor: c.surface }]}>
                  <Ionicons name="cloud-upload" size={26} color={c.primary} />
                </View>
                <Text style={[styles.dropTitle, { color: c.text }]}>
                  Pilih File
                </Text>
                <Text style={[styles.dropSub, { color: c.muted }]}>
                  PDF, Word, atau gambar dari HP (maks. 20 MB)
                </Text>
              </Pressable>
              <Text style={[styles.helper, { color: c.muted }]}>
                atau ambil langsung dari:
              </Text>
              <View style={styles.chipRow}>
                <SourceChip
                  icon="camera"
                  label="Kamera"
                  onPress={() => setCameraOpen(true)}
                />
                <SourceChip
                  icon="images"
                  label="Galeri"
                  onPress={handlePickGallery}
                />
              </View>
            </>
          )}
          {fileError ? (
            <Text style={[styles.errorText, { color: c.danger }]}>
              {fileError}
            </Text>
          ) : null}

          <Text style={[styles.label, { color: c.text }]}>
            Nama file / judul
          </Text>
          {/* Dibungkus View supaya input selalu di atas lapisan kaca (perlu untuk versi web) */}
          <View>
            <TextInput
              style={[inputStyle, error ? { borderColor: c.danger } : null]}
              placeholder="Contoh: Makalah Basis Data.pdf"
              placeholderTextColor={c.muted}
              value={title}
              onChangeText={setTitle}
            />
          </View>
          {error ? (
            <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
          ) : null}
        </View>

        {/* Kamera dibuka sebagai layar penuh di atas form */}
        <Modal
          visible={cameraOpen}
          animationType="slide"
          onRequestClose={() => setCameraOpen(false)}
        >
          <CameraCapture
            onCapture={handleCapture}
            onClose={() => setCameraOpen(false)}
          />
        </Modal>

        {/* ---------- 2. LAYANAN ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                2
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Pilih layanan
            </Text>
          </View>
          <View style={styles.serviceRow}>
            {services.map((service) => {
              const active = service.id === serviceId;
              return (
                <Pressable
                  key={service.id}
                  style={[
                    styles.serviceTile,
                    {
                      borderColor: active ? c.primary : c.border,
                      backgroundColor: active ? c.primarySoft : c.surface,
                    },
                  ]}
                  onPress={() => setServiceId(service.id)}
                >
                  {active ? (
                    <View
                      style={[styles.checkDot, { backgroundColor: c.primary }]}
                    >
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={c.onPrimary}
                      />
                    </View>
                  ) : null}
                  <Ionicons
                    name={service.icon}
                    size={24}
                    color={active ? c.primary : c.muted}
                  />
                  <Text
                    style={[styles.serviceName, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {service.name.replace("Cetak ", "")}
                  </Text>
                  <Text style={[styles.servicePrice, { color: c.muted }]}>
                    {formatRupiah(service.price)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ---------- 3. OPSI CETAK (FITUR OPSI CETAK) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                3
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Opsi cetak
            </Text>
          </View>
          {optionGroups.map((group) => (
            <View key={group.key} style={styles.optionGroup}>
              <Text style={[styles.optionLabel, { color: c.text }]}>
                {group.label}
                {group.per === "pesanan" ? (
                  <Text style={{ color: c.muted, fontWeight: "500" }}>
                    {" "}
                    (per pesanan)
                  </Text>
                ) : null}
              </Text>
              <View style={styles.chipRow}>
                {group.choices.map((choice) => {
                  const active =
                    (selection[group.key] ?? group.choices[0].id) === choice.id;
                  return (
                    <Pressable
                      key={choice.id}
                      onPress={() => chooseOption(group.key, choice.id)}
                      style={[
                        styles.optionChip,
                        {
                          backgroundColor: active ? c.primary : c.surfaceAlt,
                          borderColor: active ? c.primary : c.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          { color: active ? c.onPrimary : c.text },
                        ]}
                      >
                        {choice.label}
                      </Text>
                      <Text
                        style={[
                          styles.optionExtra,
                          { color: active ? c.onPrimary : c.muted },
                        ]}
                      >
                        {formatExtra(choice.extra, group.per)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <View style={[styles.priceBox, { backgroundColor: c.primarySoft }]}>
            <Text style={[styles.priceBoxLabel, { color: c.primary }]}>
              Harga per lembar
            </Text>
            <Text style={[styles.priceBoxValue, { color: c.primary }]}>
              {formatRupiah(price.unitPrice)}
            </Text>
          </View>
        </View>

        {/* ---------- 4. JUMLAH & PROMO ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                4
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Jumlah & promo
            </Text>
          </View>

          <View style={styles.rowBetween}>
            <View>
              <Text style={[styles.rowLabel, { color: c.text }]}>
                Jumlah lembar
              </Text>
              <Text style={[styles.fileMeta, { color: c.muted }]}>
                {formatRupiah(price.unitPrice)} / lembar
              </Text>
            </View>
            <View style={[styles.stepper, { backgroundColor: c.surfaceAlt }]}>
              <Pressable
                style={[styles.stepButton, { backgroundColor: c.surface }]}
                onPress={decreaseSheets}
              >
                <Ionicons name="remove" size={18} color={c.text} />
              </Pressable>
              <Text style={[styles.sheetsText, { color: c.text }]}>
                {sheets}
              </Text>
              <Pressable
                style={[styles.stepButton, { backgroundColor: c.primary }]}
                onPress={increaseSheets}
              >
                <Ionicons name="add" size={18} color={c.onPrimary} />
              </Pressable>
            </View>
          </View>

          {/* FITUR OPSI CETAK: rincian harga */}
          <View style={[styles.breakdown, { borderColor: c.border }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.fileMeta, { color: c.muted }]}>
                {formatRupiah(price.unitPrice)} × {sheets} lembar
              </Text>
              <Text style={[styles.fileMeta, { color: c.text }]}>
                {formatRupiah(price.unitPrice * sheets)}
              </Text>
            </View>
            {price.perOrderExtra > 0 ? (
              <View style={styles.rowBetween}>
                <Text style={[styles.fileMeta, { color: c.muted }]}>
                  Finishing
                </Text>
                <Text style={[styles.fileMeta, { color: c.text }]}>
                  {formatRupiah(price.perOrderExtra)}
                </Text>
              </View>
            ) : null}
            {voucher ? (
              <View style={styles.rowBetween}>
                <Text style={[styles.fileMeta, { color: c.muted }]}>
                  Promo {voucher.code}
                </Text>
                <Text style={[styles.fileMeta, { color: c.danger }]}>
                  -{formatRupiah(discount)}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.label, { color: c.text }]}>
            Kode promo (opsional)
          </Text>
          <View style={styles.voucherRow}>
            <TextInput
              style={[
                inputStyle,
                { flex: 1, minWidth: 0 },
                voucher ? { borderColor: c.success } : null,
              ]}
              placeholder="Contoh: HEMAT10"
              placeholderTextColor={c.muted}
              autoCapitalize="characters"
              value={voucherCode}
              editable={!voucher}
              onChangeText={setVoucherCode}
            />
            <Pressable
              style={[
                styles.voucherButton,
                { backgroundColor: voucher ? c.dangerSoft : c.primary },
              ]}
              onPress={voucher ? removeVoucher : handleApplyVoucher}
              disabled={checkingVoucher}
            >
              {checkingVoucher ? (
                <ActivityIndicator
                  size="small"
                  color={voucher ? c.danger : c.onPrimary}
                />
              ) : (
                <Text
                  style={[
                    styles.voucherButtonText,
                    { color: voucher ? c.danger : c.onPrimary },
                  ]}
                >
                  {voucher ? "Hapus" : "Pakai"}
                </Text>
              )}
            </Pressable>
          </View>
          {voucherMessage ? (
            <Text
              style={[
                styles.helper,
                { color: voucher ? c.success : c.danger, marginTop: 8 },
              ]}
            >
              {voucherMessage}
            </Text>
          ) : null}

          {/* FITUR CATATAN: pesan untuk admin */}
          <Text style={[styles.label, { color: c.text }]}>
            Catatan untuk admin (opsional)
          </Text>
          <View>
            <TextInput
              style={[inputStyle, styles.notesInput]}
              placeholder="Contoh: cetak halaman 3-10 saja, sampul warna biru"
              placeholderTextColor={c.muted}
              value={notes}
              onChangeText={(text) => setNotes(text.slice(0, NOTES_MAX))}
              multiline
              maxLength={NOTES_MAX}
            />
          </View>
          <Text
            style={[
              styles.helper,
              { color: c.muted, textAlign: "right", marginTop: 4 },
            ]}
          >
            {notes.length}/{NOTES_MAX}
          </Text>
        </View>

        {/* ---------- 5. PENGAMBILAN (FITUR PENGANTARAN) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                5
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Pengambilan
            </Text>
          </View>
          <View style={styles.serviceRow}>
            {(["ambil", "antar"] as Fulfillment[]).map((f) => {
              const active = fulfillment === f;
              const unavailable = f === "antar" && !courierToday;
              return (
                <Pressable
                  key={f}
                  style={[
                    styles.serviceTile,
                    {
                      borderColor: active ? c.primary : c.border,
                      backgroundColor: active ? c.primarySoft : c.surface,
                    },
                    unavailable && { opacity: 0.5 },
                  ]}
                  onPress={() => chooseFulfillment(f)}
                >
                  <Ionicons
                    name={
                      f === "ambil" ? "storefront-outline" : "bicycle-outline"
                    }
                    size={24}
                    color={active ? c.primary : c.muted}
                  />
                  <Text style={[styles.serviceName, { color: c.text }]}>
                    {FULFILLMENT_LABEL[f]}
                  </Text>
                  <Text
                    style={[
                      styles.servicePrice,
                      { color: unavailable ? c.danger : c.muted },
                    ]}
                  >
                    {f === "ambil"
                      ? "Gratis"
                      : unavailable
                        ? "Kurir libur hari ini"
                        : "Khusus area Malang"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {fulfillment === "ambil" ? (
            <Text style={[styles.helper, { color: c.muted }]}>
              Ambil di Toko KlikPrint ({shop.storeAddress}) dengan menunjukkan
              QR saat pesanan siap.
            </Text>
          ) : (
            <>
              {/* Hasil lokasi: jarak + ongkir */}
              {deliveryPoint && shipping ? (
                <View
                  style={[
                    styles.locationBox,
                    {
                      backgroundColor: c.surfaceAlt,
                      borderColor: deliverable ? c.border : c.danger,
                    },
                  ]}
                >
                  <Ionicons
                    name="location"
                    size={22}
                    color={deliverable ? c.primary : c.danger}
                  />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text
                      style={[styles.rowLabel, { color: c.text }]}
                      numberOfLines={2}
                    >
                      {deliveryPoint.place}
                    </Text>
                    <Text style={[styles.fileMeta, { color: c.muted }]}>
                      {formatDistance(shipping.distanceKm)} dari toko
                      {deliverable
                        ? ` · ${shipping.estimate}`
                        : " · di luar area"}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.rowLabel,
                      { color: deliverable ? c.primary : c.danger },
                    ]}
                  >
                    {deliverable ? formatRupiah(shipping.cost) : "-"}
                  </Text>
                </View>
              ) : null}
              <Pressable
                style={[
                  styles.chip,
                  {
                    backgroundColor: c.primarySoft,
                    alignSelf: "flex-start",
                    marginTop: 12,
                  },
                ]}
                onPress={handleUseMyLocation}
                disabled={locating}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={c.primary} />
                ) : (
                  <Ionicons name="navigate" size={16} color={c.primary} />
                )}
                <Text style={[styles.chipText, { color: c.primary }]}>
                  {locating
                    ? "Mencari lokasi..."
                    : deliveryPoint
                      ? "Perbarui Lokasi"
                      : "Pakai Lokasi Saya"}
                </Text>
              </Pressable>

              <Text style={[styles.label, { color: c.text }]}>
                Detail alamat
              </Text>
              <View>
                <TextInput
                  style={[inputStyle, styles.notesInput, { minHeight: 64 }]}
                  placeholder="Contoh: Kos Melati no. 5, pagar hijau, dekat masjid"
                  placeholderTextColor={c.muted}
                  value={deliveryAddress}
                  onChangeText={(text) =>
                    setDeliveryAddress(text.slice(0, ADDRESS_MAX))
                  }
                  multiline
                  maxLength={ADDRESS_MAX}
                />
              </View>
              <Text style={[styles.helper, { color: c.muted }]}>
                Ongkir: {formatRupiah(shop.deliveryBaseFee)} +{" "}
                {formatRupiah(shop.deliveryStepFee)} tiap {shop.deliveryStepM}{" "}
                m, maks. {shop.deliveryMaxKm} km dari toko (area Malang).
              </Text>

              {/* Ongkir punya pembayaran sendiri, terpisah dari biaya cetak */}
              <Text style={[styles.label, { color: c.text }]}>
                Bayar ongkir (terpisah dari biaya cetak)
              </Text>
              <View style={styles.serviceRow}>
                {(["tunai", "qris"] as DeliveryPayMethod[]).map((m) => {
                  const active = deliveryPayMethod === m;
                  return (
                    <Pressable
                      key={m}
                      style={[
                        styles.serviceTile,
                        {
                          borderColor: active ? c.primary : c.border,
                          backgroundColor: active ? c.primarySoft : c.surface,
                        },
                      ]}
                      onPress={() => setDeliveryPayMethod(m)}
                    >
                      <Ionicons
                        name={
                          m === "tunai" ? "cash-outline" : "qr-code-outline"
                        }
                        size={22}
                        color={active ? c.primary : c.muted}
                      />
                      <Text style={[styles.serviceName, { color: c.text }]}>
                        {DELIVERY_PAY_METHOD_LABEL[m]}
                      </Text>
                      <Text style={[styles.servicePrice, { color: c.muted }]}>
                        {deliveryFee > 0 ? formatRupiah(deliveryFee) : "-"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.helper, { color: c.muted }]}>
                {deliveryPayMethod === "qris"
                  ? "QRIS toko muncul di Detail Pesanan. Scan, bayar ongkirnya, lalu unggah buktinya."
                  : "Bayar ongkir tunai ke kurir saat pesanan sampai."}
              </Text>
            </>
          )}
          {deliveryError ? (
            <Text style={[styles.errorText, { color: c.danger }]}>
              {deliveryError}
            </Text>
          ) : null}
        </View>

        {/* ---------- 6. PEMBAYARAN (FITUR PEMBAYARAN) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: c.primary }]}>
              <Text style={[styles.stepBadgeText, { color: c.onPrimary }]}>
                6
              </Text>
            </View>
            <Text style={[styles.stepTitle, { color: c.text }]}>
              Pembayaran
            </Text>
          </View>
          <View style={styles.serviceRow}>
            {(["tunai", "transfer"] as PaymentMethod[]).map((m) => {
              const active = paymentMethod === m;
              return (
                <Pressable
                  key={m}
                  style={[
                    styles.serviceTile,
                    {
                      borderColor: active ? c.primary : c.border,
                      backgroundColor: active ? c.primarySoft : c.surface,
                    },
                  ]}
                  onPress={() => setPaymentMethod(m)}
                >
                  <Ionicons
                    name={
                      m === "tunai" ? "cash-outline" : "phone-portrait-outline"
                    }
                    size={24}
                    color={active ? c.primary : c.muted}
                  />
                  <Text style={[styles.serviceName, { color: c.text }]}>
                    {paymentMethodLabel(m, fulfillment)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.helper, { color: c.muted }]}>
            {paymentMethod === "tunai"
              ? fulfillment === "antar"
                ? "Bayar tunai ke kurir saat pesanan sampai."
                : "Bayar langsung di kasir saat mengambil pesanan."
              : "Info rekening muncul di Detail Pesanan. Setelah transfer, unggah foto buktinya di sana."}
          </Text>
        </View>

        {/* router.back(): batal, kembali ke halaman sebelumnya */}
        <Pressable style={styles.cancel} onPress={() => router.back()}>
          <Text style={[styles.cancelText, { color: c.muted }]}>Batal</Text>
        </Pressable>
      </ScrollView>

      {/* FITUR ANIMASI SUKSES */}
      <SuccessOverlay
        visible={!!success}
        code={success?.code}
        title={success?.title}
        onDone={goToDetail}
      />

      {/* ---------- RINGKASAN (menempel di bawah) ---------- */}
      <View
        style={[
          styles.bottomBar,
          { backgroundColor: c.surface, borderTopColor: c.border },
        ]}
      >
        <GlassFill />
        <View style={{ flex: 1 }}>
          {saveError ? (
            <Text
              style={[styles.fileMeta, { color: c.danger }]}
              numberOfLines={2}
            >
              {saveError}
            </Text>
          ) : (
            <Text
              style={[styles.fileMeta, { color: c.muted }]}
              numberOfLines={1}
            >
              {selectedService.name} × {sheets}
              {price.summary ? ` · ${price.summary}` : ""}
              {fulfillment === "antar"
                ? ` · ongkir ${deliveryFee > 0 ? formatRupiah(deliveryFee) : "-"} terpisah`
                : ""}
            </Text>
          )}
          <Text style={[styles.totalText, { color: c.text }]}>
            {formatRupiah(total)}
          </Text>
        </View>
        <Pressable
          style={[
            styles.submit,
            { backgroundColor: c.primary },
            (checkingVoucher || saving || orderingBlocked) && { opacity: 0.6 },
          ]}
          onPress={handleSubmit}
          disabled={checkingVoucher || saving}
        >
          <Text style={[styles.submitText, { color: c.onPrimary }]}>
            {checkingVoucher
              ? "Mengecek..."
              : saving
                ? "Mengunggah file..."
                : orderingBlocked
                  ? "Toko Tutup"
                  : "Kirim Pesanan"}
          </Text>
          {!checkingVoucher && !saving ? (
            <Ionicons name="paper-plane" size={16} color={c.onPrimary} />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 120 },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  center: { alignItems: "center", justifyContent: "center" },
  stepHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  stepBadgeText: { fontSize: 12, fontWeight: "800" },
  stepTitle: { fontSize: 16, fontWeight: "800" },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 18,
    paddingVertical: 22,
    alignItems: "center",
  },
  dropIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  dropTitle: { fontSize: 16, fontWeight: "800" },
  dropSub: { fontSize: 12, marginTop: 4 },
  helper: { fontSize: 12, marginTop: 12, marginBottom: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  chipText: { fontSize: 13, fontWeight: "700" },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  thumbnail: { width: 56, height: 56, borderRadius: 12 },
  fileName: { fontSize: 15, fontWeight: "700" },
  fileMeta: { fontSize: 12, marginTop: 2 },
  fileUri: { fontSize: 10, marginTop: 2 },
  label: { fontSize: 14, fontWeight: "700", marginTop: 16, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  errorText: { fontSize: 13, marginTop: 8 },
  serviceRow: { flexDirection: "row", gap: 10 },
  serviceTile: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  checkDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceName: { fontSize: 13, fontWeight: "800", marginTop: 8 },
  servicePrice: { fontSize: 11, marginTop: 2 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLabel: { fontSize: 14, fontWeight: "700" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    padding: 4,
    borderRadius: 14,
  },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetsText: {
    fontSize: 17,
    fontWeight: "800",
    minWidth: 40,
    textAlign: "center",
  },
  voucherRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  voucherButton: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  voucherButtonText: { fontWeight: "800", fontSize: 14 },
  cancel: { alignItems: "center", padding: 12 },
  cancelText: { fontWeight: "700" },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  totalText: { fontSize: 22, fontWeight: "800", marginTop: 2 },
  submit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  submitText: { fontWeight: "800", fontSize: 15 },
  // FITUR OPSI CETAK
  optionGroup: { marginBottom: 12 },
  optionLabel: { fontSize: 14, fontWeight: "700", marginBottom: 8 },
  optionChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    minWidth: 72,
  },
  optionText: { fontSize: 13, fontWeight: "800" },
  optionExtra: { fontSize: 10, marginTop: 2 },
  priceBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    marginTop: 4,
  },
  priceBoxLabel: { fontSize: 13, fontWeight: "700" },
  priceBoxValue: { fontSize: 16, fontWeight: "800" },
  breakdown: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    marginTop: 14,
    paddingTop: 10,
    gap: 4,
  },
  // FITUR CATATAN
  notesInput: { minHeight: 80, textAlignVertical: "top" },
  // FITUR PENGANTARAN
  locationBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 12,
  },
});
