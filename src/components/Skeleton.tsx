// =====================================================================
// FITUR SKELETON LOADING: kerangka abu-abu berkilau selama data dimuat
// Kilau dibuat dengan Animated (bawaan React Native), tanpa library.
// - <Skeleton />          : satu kotak berkilau (lebar, tinggi, sudut bebas)
// - <OrderCardSkeleton /> : bentuk kartu pesanan
// - <OrderListSkeleton /> : beberapa kartu sekaligus
// =====================================================================
import { useEffect, useRef } from "react";
import {
    Animated,
    Easing,
    StyleSheet,
    View,
    type DimensionValue,
    type ViewStyle,
} from "react-native";
import type { Palette } from "../constants/palette";

// Satu animasi bersama untuk semua kotak, supaya kilaunya serempak
let shared: Animated.Value | null = null;
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

function useShimmer() {
  if (!shared) shared = new Animated.Value(0);
  const value = useRef(shared).current;
  useEffect(() => {
    users += 1;
    if (users === 1) {
      value.setValue(0);
      loop = Animated.loop(
        Animated.timing(value, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      );
      loop.start();
    }
    return () => {
      users -= 1;
      if (users === 0) loop?.stop();
    };
  }, [value]);
  return value;
}

export function Skeleton({
  width = "100%",
  height = 14,
  radius = 8,
  c,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  c: Palette;
  style?: ViewStyle;
}) {
  const shimmer = useShimmer();
  // kilau: opasitas naik-turun antara 0.45 dan 1
  const opacity = shimmer.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.45, 1, 0.45],
  });
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: c.dark
            ? "rgba(255,255,255,0.12)"
            : "rgba(20,33,61,0.10)",
          opacity,
        },
        style,
      ]}
    />
  );
}

export function OrderCardSkeleton({ c }: { c: Palette }) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Skeleton c={c} width={44} height={44} radius={14} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton c={c} width="75%" height={14} />
        <Skeleton c={c} width="50%" height={11} />
      </View>
      <Skeleton c={c} width={58} height={22} radius={11} />
    </View>
  );
}

export function OrderListSkeleton({
  c,
  count = 3,
}: {
  c: Palette;
  count?: number;
}) {
  return (
    <View accessibilityLabel="Memuat pesanan">
      {Array.from({ length: count }).map((_, i) => (
        <OrderCardSkeleton key={i} c={c} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 10,
  },
});
