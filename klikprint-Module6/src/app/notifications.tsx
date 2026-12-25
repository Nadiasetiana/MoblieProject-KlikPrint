import { useState } from "react";
import { View, Text, Pressable, Alert, ScrollView, ActivityIndicator, } from "react-native";
import { useRouter } from "expo-router";

import {
  scheduleTestNotification,
  scheduleDailyReminder,
  scheduleOrderReminder,
  registerPushToken,
  cancelScheduledNotifications,
} from "../lib/notifications";

export default function NotificationsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [pushToken, setPushToken] = useState("");

  async function runAction(action: () => Promise<unknown>, message: string) {
    try {
      setLoading(true);
      await action();
      Alert.alert("Berhasil", message);
    } catch (error) {
      Alert.alert(
        "Gagal",
        error instanceof Error ? error.message : "Terjadi kesalahan."
      );
    } finally {
      setLoading(false);
    }
  }

  async function getPushToken() {
    try {
      setLoading(true);
      const token = await registerPushToken();
      setPushToken(token);
      Alert.alert("Berhasil", "Expo Push Token berhasil diperoleh.");
    } catch (error) {
      Alert.alert(
        "Gagal",
        error instanceof Error ? error.message : "Terjadi kesalahan."
      );
    } finally {
      setLoading(false);
    }
  }

  const buttonStyle = {
    backgroundColor: "#210a43",
    padding: 15,
    borderRadius: 10,
    marginBottom: 12,
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#f6f3f5" }}
      contentContainerStyle={{ padding: 20 }}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: "#210a43", marginBottom: 20 }}> Kembali </Text>
      </Pressable>

      <Text style={{ fontSize: 24, fontWeight: "bold", color: "#210a43" }}>
        Notifikasi KlikPrint
      </Text>

      <Text style={{ color: "grey", marginTop: 6, marginBottom: 20 }}>
        Pengaturan dan pengujian notifikasi aplikasi.
      </Text>

      {loading && (
        <ActivityIndicator size="large" color="#210a43" />
      )}

      <Pressable
        style={buttonStyle}
        onPress={() =>
          runAction(
            scheduleDailyReminder,
            "Pengingat harian pukul 07.00 berhasil dijadwalkan."
          )
        }
      >
        <Text style={{ color: "white", fontWeight: "bold" }}>
          Aktifkan Pengingat Harian (07.00)
        </Text>
      </Pressable>

      <Pressable
        style={buttonStyle}
        onPress={() =>
          runAction(
            scheduleOrderReminder,
            "Pengingat pesanan berhasil dijadwalkan untuk 1 menit."
          )
        }
      >
        <Text style={{ color: "white", fontWeight: "bold" }}>
          Jadwalkan Pengingat Pesanan (1 Menit)
        </Text>
      </Pressable>

      <Pressable
        style={buttonStyle}
        onPress={() =>
          runAction(
            scheduleTestNotification,
            "Tes Tambahan."
          )
        }
      >
        <Text style={{ color: "white", fontWeight: "bold" }}>
          Tes Notifikasi (2 Detik)
        </Text>
      </Pressable>

      <Pressable
        style={[buttonStyle, { backgroundColor: "#f1a1ae" }]}
        onPress={() =>
          runAction(
            cancelScheduledNotifications,
            "Semua notifikasi terjadwal berhasil dibatalkan."
          )
        }
      >
        <Text style={{ color: "white", fontWeight: "bold" }}>
          Batalkan Semua Jadwal
        </Text>
      </Pressable>

  

      {pushToken !== "" && (
        <View
          style={{
            backgroundColor: "white",
            padding: 14,
            borderRadius: 10,
            marginTop: 5,
          }}
        >
          <Text style={{ fontWeight: "bold", marginBottom: 8 }}>
            Expo Push Token:
          </Text>
          <Text selectable style={{ color: "#333" }}>
            {pushToken}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}
