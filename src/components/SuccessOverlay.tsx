// =====================================================================
// FITUR ANIMASI SUKSES: muncul setelah pesanan berhasil terkirim
// - Centang oranye "meletup" (Animated.spring) + gelombang cincin
// - Konfeti jatuh (40 potong kertas, Animated.timing + useNativeDriver)
// - Getaran halus "sukses" (expo-haptics)
// - Lanjut ke Detail Pesanan lewat tombol, atau otomatis setelah 3,5 detik
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef } from "react";
import {
    Animated,
    Easing,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";

const NAVY = "#0D1527";
const ORANGE = "#FCA311";
const CREAM = "#FBF5EA";
const MUTED = "#A9B3C7";
const COLORS = [ORANGE, CREAM, "#4ADE80", "#5B8DEF", "#F26B5B"];
const PIECES = 40;
const AUTO_CLOSE_MS = 3500;

type Piece = {
  x: number;
  drift: number;
  spin: number;
  delay: number;
  duration: number;
  color: string;
  round: boolean;
};

export default function SuccessOverlay({
  visible,
  code,
  title,
  onDone,
}: {
  visible: boolean;
  code?: string;
  title?: string;
  onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const pop = useRef(new Animated.Value(0)).current; // centang
  const ring = useRef(new Animated.Value(0)).current; // gelombang
  const text = useRef(new Animated.Value(0)).current; // teks naik
  // satu nilai 0..1 per potong konfeti
  const fall = useRef(
    Array.from({ length: PIECES }, () => new Animated.Value(0)),
  ).current;

  // posisi & gaya tiap potong konfeti dibuat acak sekali saja
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        x: Math.random() * width,
        drift: Math.random() * 140 - 70,
        spin: Math.random() * 720 - 360,
        delay: Math.random() * 450,
        duration: 1800 + Math.random() * 900,
        color: COLORS[i % COLORS.length],
        round: i % 3 === 0,
      })),
    [width],
  );

  useEffect(() => {
    if (!visible) return;
    [pop, ring, text, ...fall].forEach((v) => v.setValue(0));

    // getaran "sukses" (tidak ada di web)
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
    }

    Animated.parallel([
      Animated.spring(pop, {
        toValue: 1,
        friction: 5,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.timing(ring, {
        toValue: 1,
        duration: 900,
        delay: 150,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(text, {
        toValue: 1,
        duration: 400,
        delay: 350,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      ...fall.map((v, i) =>
        Animated.timing(v, {
          toValue: 1,
          duration: pieces[i].duration,
          delay: pieces[i].delay,
          easing: Easing.bezier(0.2, 0.6, 0.4, 1),
          useNativeDriver: true,
        }),
      ),
    ]).start();

    const timer = setTimeout(onDone, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  const ringScale = ring.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 1.5],
  });
  const ringOpacity = ring.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 0],
  });
  const textY = text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDone}
    >
      <View style={styles.screen}>
        {/* konfeti */}
        {pieces.map((p, i) => {
          const translateY = fall[i].interpolate({
            inputRange: [0, 1],
            outputRange: [-40, height + 40],
          });
          const translateX = fall[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0, p.drift],
          });
          const rotate = fall[i].interpolate({
            inputRange: [0, 1],
            outputRange: ["0deg", `${p.spin}deg`],
          });
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                p.round ? styles.dot : styles.paper,
                {
                  left: p.x,
                  backgroundColor: p.color,
                  transform: [{ translateY }, { translateX }, { rotate }],
                },
              ]}
            />
          );
        })}

        <View style={styles.center}>
          <View style={styles.checkWrap}>
            <Animated.View
              style={[
                styles.ring,
                { opacity: ringOpacity, transform: [{ scale: ringScale }] },
              ]}
            />
            <Animated.View
              style={[styles.check, { transform: [{ scale: pop }] }]}
            >
              <Ionicons name="checkmark" size={64} color={NAVY} />
            </Animated.View>
          </View>
          <Animated.View
            style={{
              opacity: text,
              transform: [{ translateY: textY }],
              alignItems: "center",
            }}
          >
            <Text style={styles.title}>Pesanan terkirim!</Text>
            {code || title ? (
              <Text style={styles.sub} numberOfLines={2}>
                {[code, title].filter(Boolean).join(" · ")}
              </Text>
            ) : null}
            <Text style={styles.hint}>
              Kamu akan dapat notifikasi saat pesanan siap.
            </Text>
          </Animated.View>
        </View>

        <Animated.View
          style={{ opacity: text, width: "100%", alignItems: "center" }}
        >
          <Pressable
            style={styles.button}
            onPress={onDone}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Lihat Pesanan</Text>
            <Ionicons name="arrow-forward" size={18} color={NAVY} />
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: NAVY,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 60,
    overflow: "hidden",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  checkWrap: {
    width: 150,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  ring: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 4,
    borderColor: ORANGE,
  },
  check: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: CREAM, fontSize: 28, fontWeight: "800" },
  sub: { color: MUTED, fontSize: 15, marginTop: 8, textAlign: "center" },
  hint: {
    color: ORANGE,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 16,
    textAlign: "center",
  },
  button: {
    width: "86%",
    maxWidth: 480,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
    paddingVertical: 17,
    borderRadius: 18,
  },
  buttonText: { color: NAVY, fontSize: 17, fontWeight: "800" },
  paper: {
    position: "absolute",
    top: 0,
    width: 10,
    height: 16,
    borderRadius: 2,
  },
  dot: { position: "absolute", top: 0, width: 10, height: 10, borderRadius: 5 },
});
