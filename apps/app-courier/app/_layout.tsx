// apps/app-courier/app/_layout.tsx
// =============================================================================
// Root Layout App Repartidor
// Gestiona el ciclo de vida, la sesión y las notificaciones iniciales.
// =============================================================================

import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { supabase } from "@/utils/supabase";
import { registerForPushNotificationsAsync } from "@/utils/notifications";

// Registrar la tarea de location antes del montaje principal
import "@/tasks/locationTask";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
      SplashScreen.hideAsync();
    });

    supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (!session) {
        // Flujo Auth
        // Nota: Crear /login si no existe o redirigir
        // router.replace("/(auth)/login");
      } else {
        // Flujo Main + Pedir notificaciones
        registerForPushNotificationsAsync();
        router.replace("/(tabs)");
      }
    }
  }, [isLoading, session]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0f0f13", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#16161d" },
          headerTintColor: "#fff",
          contentStyle: { backgroundColor: "#0f0f13" }
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="delivery/[orderId]" options={{ title: "Entrega Activa", headerBackVisible: false }} />
      </Stack>
    </>
  );
}
