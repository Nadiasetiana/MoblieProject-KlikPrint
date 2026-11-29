import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useAuth } from "../../context/AuthContext";

export default function LoginScreen() {
  const { signIn, signUp, isLoading } = useAuth();

  const [isRegistering, setIsRegistering] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");

  const handleAuth = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    setMessage("");

    if (!cleanEmail || !password) {
      setMessage("Email dan password wajib diisi.");
      setMessageType("error");
      return;
    }

    if (!cleanEmail.includes("@")) {
      setMessage("Format email tidak valid.");
      setMessageType("error");
      return;
    }

    if (password.length < 6) {
      setMessage("Password minimal 6 karakter.");
      setMessageType("error");
      return;
    }

    if (isRegistering && !cleanName) {
      setMessage("Nama lengkap wajib diisi.");
      setMessageType("error");
      return;
    }

    setLoading(true);

    try {
      if (isRegistering) {
        const result = await signUp(
          cleanEmail,
          password,
          cleanName
        );

        if (result.emailConfirmationRequired) {
          setMessage(
            "Registrasi berhasil! Silakan periksa email untuk verifikasi akun."
          );
          setMessageType("success");
          setIsRegistering(false);
          setPassword("");
        } else {
          setMessage("Registrasi berhasil! Kamu sudah login.");
          setMessageType("success");
        }
      } else {
        await signIn(cleanEmail, password);
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan autentikasi."
      );
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#14B8A6" />
        <Text>Memeriksa sesi pengguna...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.logo}>KlikPrint</Text>

          <Text style={styles.title}>
            {isRegistering ? "Buat Akun Baru" : "Selamat Datang"}
          </Text>

          <Text style={styles.subtitle}>
            {isRegistering
              ? "Daftar untuk mulai menggunakan layanan KlikPrint."
              : "Login untuk melanjutkan ke layanan KlikPrint."}
          </Text>

          {isRegistering && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nama Lengkap</Text>
              <TextInput
                style={styles.input}
                placeholder="Masukkan nama lengkap"
                value={fullName}
                onChangeText={setFullName}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="nama@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Minimal 6 karakter"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {message !== "" && (
            <View
              style={[
                styles.messageBox,
                messageType === "error"
                  ? styles.errorBox
                  : styles.successBox,
              ]}
            >
              <Text
                style={
                  messageType === "error"
                    ? styles.errorText
                    : styles.successText
                }
              >
                {message}
              </Text>
            </View>
          )}

          <Pressable
            style={[styles.button, loading && { opacity: 0.6 }]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>
                {isRegistering ? "Daftar Sekarang" : "Login"}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchButton}
            onPress={() => {
              setIsRegistering(!isRegistering);
              setMessage("");
            }}
          >
            <Text style={styles.switchText}>
              {isRegistering
                ? "Sudah punya akun? Login"
                : "Belum punya akun? Registrasi"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EEF0FF",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    backgroundColor: "#FFFFFF",
    padding: 24,
    borderRadius: 18,
    gap: 16,
  },
  logo: {
    fontSize: 30,
    fontWeight: "800",
    color: "#14B8A6",
    textAlign: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#202030",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#777777",
    textAlign: "center",
    marginBottom: 8,
  },
  inputGroup: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333333",
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDDEEA",
    borderRadius: 10,
    padding: 13,
    backgroundColor: "#FAFAFC",
    color: "#222222",
  },
  button: {
    backgroundColor: "#14B8A6",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  switchButton: {
    alignItems: "center",
    padding: 8,
  },
  switchText: {
    color: "#0F9488",
    fontWeight: "600",
  },
  messageBox: {
    padding: 12,
    borderRadius: 8,
  },
  errorBox: {
    backgroundColor: "#FEE2E2",
  },
  successBox: {
    backgroundColor: "#DCFCE7",
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
  },
  successText: {
    color: "#166534",
    fontSize: 13,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#EEF0FF",
  },
});
