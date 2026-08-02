// apps/app-client/app/(auth)/login.tsx
// =============================================================================
// Pantalla de inicio de sesión con email + contraseña.
// =============================================================================

import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { router } from "expo-router";

import { supabase } from "@/utils/supabase";
import { COLORS }   from "@/theme/colors";

export default function LoginScreen() {
  const [email,     setEmail]     = useState("");
  const [password,  setPassword]  = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp,  setIsSignUp]  = useState(false);

  async function handleAuth() {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Datos incompletos", "Por favor ingresa tu email y contraseña.");
      return;
    }

    setIsLoading(true);

    try {
      if (isSignUp) {
        // ── Registro nuevo ──────────────────────────────────────────────────
        const { error } = await supabase.auth.signUp({
          email:    email.trim().toLowerCase(),
          password,
          options:  {
            data: { role: "CLIENT" },
          },
        });
        if (error) throw error;

        Alert.alert(
          "¡Registro exitoso! 🎉",
          "Revisa tu email para verificar tu cuenta.",
        );
      } else {
        // ── Inicio de sesión ────────────────────────────────────────────────
        const { error } = await supabase.auth.signInWithPassword({
          email:    email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;

        // El Root Layout detectará el cambio de sesión y redirigirá
        router.replace("/(tabs)");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      Alert.alert("Error de autenticación", message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo / Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>🛵</Text>
          <Text style={styles.appName}>Delivery Perú</Text>
          <Text style={styles.tagline}>
            {isSignUp ? "Crea tu cuenta" : "¡Bienvenido de vuelta!"}
          </Text>
        </View>

        {/* Formulario */}
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@email.com"
              placeholderTextColor={COLORS.zinc[600]}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="next"
              accessibilityLabel="Campo email"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={COLORS.zinc[600]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={isSignUp ? "new-password" : "current-password"}
              returnKeyType="done"
              onSubmitEditing={handleAuth}
              accessibilityLabel="Campo contraseña"
            />
          </View>

          {/* Botón principal */}
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.primaryButtonPressed,
              isLoading && styles.primaryButtonDisabled,
            ]}
            onPress={handleAuth}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel={isSignUp ? "Crear cuenta" : "Iniciar sesión"}
          >
            {isLoading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isSignUp ? "Crear cuenta" : "Iniciar sesión"}
              </Text>
            )}
          </Pressable>

          {/* Toggle registro/login */}
          <Pressable
            onPress={() => setIsSignUp((v) => !v)}
            style={styles.toggleButton}
            accessibilityRole="button"
          >
            <Text style={styles.toggleText}>
              {isSignUp
                ? "¿Ya tienes cuenta? Inicia sesión"
                : "¿Sin cuenta? Regístrate gratis"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:   { flex: 1, backgroundColor: COLORS.surface[900] },
  container: {
    flexGrow:        1,
    justifyContent:  "center",
    paddingHorizontal: 24,
    paddingVertical:   48,
  },
  header: {
    alignItems:   "center",
    marginBottom: 40,
  },
  logo: {
    fontSize:     56,
    marginBottom: 12,
  },
  appName: {
    fontSize:   28,
    fontWeight: "800",
    color:      COLORS.white,
    letterSpacing: -0.5,
  },
  tagline: {
    marginTop:  6,
    fontSize:   15,
    color:      COLORS.zinc[400],
  },
  form: { gap: 16 },
  inputGroup: { gap: 6 },
  label: {
    fontSize:   13,
    fontWeight: "600",
    color:      COLORS.zinc[300],
    marginLeft: 2,
  },
  input: {
    backgroundColor: COLORS.surface[700],
    borderWidth:     1,
    borderColor:     COLORS.surface[500],
    borderRadius:    12,
    paddingHorizontal: 16,
    paddingVertical:   13,
    fontSize:        15,
    color:           COLORS.white,
  },
  primaryButton: {
    backgroundColor: COLORS.brand[500],
    borderRadius:    14,
    paddingVertical: 15,
    alignItems:      "center",
    marginTop:       8,
    shadowColor:     COLORS.brand[500],
    shadowOpacity:   0.4,
    shadowRadius:    12,
    shadowOffset:    { width: 0, height: 4 },
    elevation:       8,
  },
  primaryButtonPressed:  { opacity: 0.85, transform: [{ scale: 0.98 }] },
  primaryButtonDisabled: { opacity: 0.6 },
  primaryButtonText: {
    color:      COLORS.white,
    fontSize:   16,
    fontWeight: "700",
  },
  toggleButton: { alignItems: "center", paddingVertical: 8 },
  toggleText: {
    color:    COLORS.brand[400],
    fontSize: 14,
  },
});
