// =====================================================================
// FITUR RATING & ULASAN (di Detail Pesanan, setelah pesanan selesai)
// - Pelanggan: pilih 1-5 bintang + ulasan singkat -> RPC submit_review
// - Admin    : melihat bintang & ulasan dari pelanggan (hanya baca)
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useOrders } from "../constants/ordercontext";
import type { Palette } from "../constants/palette";
import type { Order } from "../data/service";
import { submitReview } from "../services/orderApi";

const LABELS = ["Kurang", "Cukup", "Lumayan", "Puas", "Sangat puas!"];
const REVIEW_MAX = 300; // sama dengan batas di supabase-extra.sql

export function Stars({
  value,
  size = 20,
  onChange,
}: {
  value: number;
  size?: number;
  onChange?: (v: number) => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          disabled={!onChange}
          onPress={() => onChange?.(n)}
          hitSlop={6}
          accessibilityRole={onChange ? "button" : undefined}
          accessibilityLabel={`${n} bintang`}
        >
          <Ionicons
            name={n <= value ? "star" : "star-outline"}
            size={size}
            color="#FCA311"
          />
        </Pressable>
      ))}
    </View>
  );
}

export default function RatingCard({
  order,
  isAdmin,
  c,
}: {
  order: Order;
  isAdmin: boolean;
  c: Palette;
}) {
  const { refresh } = useOrders();
  const [rating, setRating] = useState(order.rating ?? 0);
  const [review, setReview] = useState(order.review ?? "");
  const [editing, setEditing] = useState(!order.rating);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // ---------- Admin: hanya melihat ----------
  if (isAdmin) {
    return (
      <View>
        <Text style={[styles.title, { color: c.text }]}>Ulasan pelanggan</Text>
        {order.rating ? (
          <>
            <Stars value={order.rating} />
            {order.review ? (
              <Text style={[styles.reviewText, { color: c.text }]}>
                "{order.review}"
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={[styles.muted, { color: c.muted }]}>
            Pelanggan belum memberi ulasan.
          </Text>
        )}
      </View>
    );
  }

  const send = async () => {
    if (rating < 1) {
      setMessage("Pilih bintang dulu, ya.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await submitReview(order.id, rating, review);
      await refresh();
      setEditing(false);
      setMessage("Terima kasih atas ulasannya! 🧡");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Ulasan gagal dikirim.");
    } finally {
      setBusy(false);
    }
  };

  // ---------- Pelanggan: sudah memberi ulasan ----------
  if (!editing) {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { color: c.text, marginBottom: 0 }]}>
            Ulasanmu
          </Text>
          <Pressable onPress={() => setEditing(true)} hitSlop={8}>
            <Text style={[styles.link, { color: c.primary }]}>Ubah</Text>
          </Pressable>
        </View>
        <View style={{ marginTop: 8 }}>
          <Stars value={rating} />
        </View>
        {review ? (
          <Text style={[styles.reviewText, { color: c.text }]}>"{review}"</Text>
        ) : null}
        {message ? (
          <Text style={[styles.muted, { color: c.success, marginTop: 8 }]}>
            {message}
          </Text>
        ) : null}
      </View>
    );
  }

  // ---------- Pelanggan: memberi / mengubah ulasan ----------
  return (
    <View>
      <Text style={[styles.title, { color: c.text }]}>
        Gimana hasil cetaknya?
      </Text>
      <View style={{ alignItems: "center", marginVertical: 6 }}>
        <Stars value={rating} size={34} onChange={setRating} />
        <Text style={[styles.label, { color: c.warning }]}>
          {rating ? LABELS[rating - 1] : "Ketuk bintang"}
        </Text>
      </View>
      <View>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: c.surfaceAlt,
              color: c.text,
              borderColor: c.border,
            },
          ]}
          placeholder="Ceritakan pengalamanmu (opsional)"
          placeholderTextColor={c.muted}
          value={review}
          onChangeText={(t) => setReview(t.slice(0, REVIEW_MAX))}
          multiline
          maxLength={REVIEW_MAX}
        />
      </View>
      <Text
        style={[
          styles.muted,
          { color: c.muted, textAlign: "right", marginTop: 4 },
        ]}
      >
        {review.length}/{REVIEW_MAX}
      </Text>
      {message ? (
        <Text style={[styles.muted, { color: c.danger, marginTop: 6 }]}>
          {message}
        </Text>
      ) : null}
      <Pressable
        style={[
          styles.button,
          { backgroundColor: c.primary },
          busy && { opacity: 0.6 },
        ]}
        onPress={send}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={c.onPrimary} />
        ) : (
          <>
            <Ionicons name="star" size={16} color={c.onPrimary} />
            <Text style={[styles.buttonText, { color: c.onPrimary }]}>
              Kirim Ulasan
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: "800", marginBottom: 8 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: { fontWeight: "700" },
  label: { fontSize: 13, fontWeight: "700", marginTop: 6 },
  muted: { fontSize: 13 },
  reviewText: {
    fontSize: 14,
    fontStyle: "italic",
    marginTop: 8,
    lineHeight: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 70,
    textAlignVertical: "top",
    fontSize: 14,
    marginTop: 8,
  },
  button: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    borderRadius: 14,
    marginTop: 10,
  },
  buttonText: { fontWeight: "800", fontSize: 15 },
});
