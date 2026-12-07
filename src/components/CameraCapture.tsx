// =====================================================================
// MODUL 5 – CAMERA ACCESS (expo-camera)
// Kamera untuk memotret dokumen yang ingin dicetak.
//
// DAFTAR ISI
// 1.1 Import Section
// 1.2 Export Default Function
//     2.1 State & Ref
//     2.2 Function (flip kamera, ambil foto)
//     2.3 Conditional Rendering (izin masih loading / belum diberikan)
//     2.4 Main Render (CameraView + tombol)
// 1.3 Stylesheet Section
// =====================================================================

// 1.1 IMPORT SECTION
import { useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  onCapture: (photo: { uri: string; width: number; height: number }) => void; // dikirim balik ke form
  onClose: () => void;
};

// 1.2 EXPORT DEFAULT FUNCTION
export default function CameraCapture({ onCapture, onClose }: Props) {
  // 2.1 STATE & REF
  const [permission, requestPermission] = useCameraPermissions(); // status izin kamera
  const [facing, setFacing] = useState<CameraType>("back");      // kamera belakang / depan
  const [ready, setReady] = useState(false);                      // kamera siap dipakai?
  const [taking, setTaking] = useState(false);                    // sedang memotret?
  const cameraRef = useRef<CameraView>(null);                     // akses ke CameraView

  // 2.2 FUNCTION
  // Ganti kamera depan <-> belakang
  const toggleFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  // Ambil foto lalu kirim hasilnya ke halaman Buat Pesanan
  const takePhoto = async () => {
    if (!cameraRef.current || !ready || taking) return;
    setTaking(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      onCapture({ uri: photo.uri, width: photo.width, height: photo.height });
    } catch (err) {
      console.warn("Gagal mengambil foto:", err);
    } finally {
      setTaking(false);
    }
  };

  // 2.3 CONDITIONAL RENDERING
  // a) status izin masih dibaca
  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  // b) izin belum diberikan -> tampilkan tombol minta izin
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Ionicons name="camera-outline" size={56} color="#FFFFFF" />
        <Text style={styles.message}>KlikPrint butuh izin kamera untuk memotret dokumen.</Text>
        <Pressable style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionText}>Izinkan Kamera</Text>
        </Pressable>
        {!permission.canAskAgain ? (
          <Text style={styles.hint}>Izin ditolak permanen. Aktifkan lewat Pengaturan HP.</Text>
        ) : null}
        <Pressable style={styles.cancelLink} onPress={onClose}>
          <Text style={styles.cancelText}>Batal</Text>
        </Pressable>
      </View>
    );
  }

  // 2.4 MAIN RENDER (izin sudah diberikan)
  return (
    <View style={styles.container}>
      {/* flex: 1 wajib, tanpa ukuran CameraView tidak terlihat */}
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        onCameraReady={() => setReady(true)}
      />

      <View style={styles.topBar}>
        <Pressable style={styles.roundButton} onPress={onClose}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.facingText}>{facing === "back" ? "Kamera Belakang" : "Kamera Depan"}</Text>
      </View>

      <View style={styles.bottomBar}>
        <View style={styles.sideSlot} />
        <Pressable
          style={[styles.shutter, (!ready || taking) && { opacity: 0.5 }]}
          onPress={takePhoto}
          disabled={!ready || taking}
        >
          {taking ? <ActivityIndicator color="#111111" /> : <View style={styles.shutterInner} />}
        </Pressable>
        <Pressable style={[styles.roundButton, styles.sideSlot]} onPress={toggleFacing}>
          <Ionicons name="camera-reverse" size={28} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000000" },
  camera: { flex: 1 },
  center: { flex: 1, backgroundColor: "#111827", alignItems: "center", justifyContent: "center", padding: 24 },
  message: { color: "#FFFFFF", fontSize: 16, textAlign: "center", marginTop: 12 },
  hint: { color: "#FCA5A5", fontSize: 13, textAlign: "center", marginTop: 10 },
  permissionButton: { backgroundColor: "#2563EB", paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10, marginTop: 20 },
  permissionText: { color: "#FFFFFF", fontWeight: "bold" },
  cancelLink: { marginTop: 16, padding: 8 },
  cancelText: { color: "#CBD5E1", fontWeight: "600" },
  topBar: { position: "absolute", top: 48, left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  facingText: {
    color: "#FFFFFF", fontWeight: "bold", backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: "hidden",
  },
  bottomBar: {
    position: "absolute", bottom: 40, left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "space-around",
  },
  sideSlot: { width: 52, height: 52 },
  roundButton: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center", justifyContent: "center",
  },
  shutter: { width: 76, height: 76, borderRadius: 38, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 62, height: 62, borderRadius: 31, borderWidth: 3, borderColor: "#111111" },
});