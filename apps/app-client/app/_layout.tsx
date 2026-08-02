// apps/app-client/app/_layout.tsx
// =============================================================================
// Root Layout de Expo Router.
// Inicializa la sesión de Supabase y gestiona la redirección de Auth.
// =============================================================================

import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { useSession } from "@/hooks/useSession";
import { COLORS } from "@/theme/colors";

// Mantener el Splash Screen visible hasta que tengamos estado de sesión
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { isLoading, isSignedIn } = useSession();

  useEffect(() => {
    if (isLoading) return;

    // Ocultar splash screen cuando ya sabemos si hay sesión
    SplashScreen.hideAsync();

    // Redirigir según estado de autenticación
    if (!isSignedIn) {
      // Sin sesión → ir al flujo de autenticación
      router.replace("/(auth)/login");
    }
  }, [isLoading, isSignedIn]);

  // Pantalla de carga mientras se verifica la sesión de AsyncStorage
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.brand[500]} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" backgroundColor={COLORS.surface[900]} />
      <Stack
        screenOptions={{
          headerStyle:     { backgroundColor: COLORS.surface[800] },
          headerTintColor: "#ffffff",
          headerTitleStyle: {
            fontWeight: "700",
            fontSize:   17,
          },
          contentStyle: { backgroundColor: COLORS.surface[900] },
          animation:    "slide_from_right",
        }}
      >
        {/* Grupo de tabs (app principal) */}
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false }}
        />

        {/* Grupo de autenticación */}
        <Stack.Screen
          name="(auth)"
          options={{ headerShown: false, animation: "fade" }}
        />

        {/* Pantalla de detalle de restaurante */}
        <Stack.Screen
          name="store/[storeId]"
          options={{
            title:            "Restaurante",
            headerBackTitle:  "Volver",
          }}
        />

        {/* Checkout */}
        <Stack.Screen
          name="checkout"
          options={{
            title:         "Confirmar pedido",
            presentation:  "modal",
            animation:     "slide_from_bottom",
          }}
        />

        {/* Tracking en vivo */}
        <Stack.Screen
          name="tracking/[orderId]"
          options={{
            title:            "Seguimiento en vivo",
            headerTransparent: true,
            headerTintColor:   "#ffffff",
          }}
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex:            1,
    alignItems:      "center",
    justifyContent:  "center",
    backgroundColor: COLORS.surface[900],
  },
});
