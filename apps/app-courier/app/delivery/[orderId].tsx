// apps/app-courier/app/delivery/[orderId].tsx
// =============================================================================
// Pantalla de Viaje Activo
// Gestión de estados (En restaurante -> En camino -> Entregado)
// y enlace a navegación externa nativa.
// =============================================================================

import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { OrderStatus } from "@delivery/db";
import { supabase } from "@/utils/supabase";
import { ACTIVE_ORDER_STORAGE_KEY } from "@/tasks/locationTask";

export default function ActiveDeliveryScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

  const [status, setStatus] = useState<OrderStatus>("READY");
  const [address, setAddress] = useState("");
  const [storeName, setStoreName] = useState("");
  const [destLat, setDestLat] = useState<number>(0);
  const [destLng, setDestLng] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadOrder() {
      const { data, error } = await supabase
        .from("orders")
        .select(`
          status,
          delivery_address,
          delivery_location,
          stores!orders_store_id_fkey(trade_name, location)
        `)
        .eq("id", orderId)
        .single();

      if (data) {
        setStatus(data.status as OrderStatus);
        setAddress(data.delivery_address);
        
        const storeData = data.stores as { trade_name: string, location: unknown } | null;
        setStoreName(storeData?.trade_name ?? "Restaurante");

        // Extraer coords del cliente (WKT POINT)
        const match = typeof data.delivery_location === 'string' 
          ? data.delivery_location.match(/POINT\(([^ ]+) ([^)]+)\)/i) 
          : null;
        if (match) {
          setDestLng(parseFloat(match[1]!));
          setDestLat(parseFloat(match[2]!));
        }
      }
      setIsLoading(false);
    }
    loadOrder();
  }, [orderId]);

  const openNavigation = () => {
    // Abre Google Maps / Apple Maps / Waze
    const scheme = Platform.select({ ios: 'maps://0,0?q=', android: 'geo:0,0?q=' });
    const latLng = `${destLat},${destLng}`;
    const label = 'Destino de entrega';
    const url = Platform.select({
      ios: `${scheme}${label}@${latLng}`,
      android: `${scheme}${latLng}(${label})`
    }) ?? `https://www.google.com/maps/search/?api=1&query=${latLng}`;

    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'No se pudo abrir la aplicación de mapas.');
    });
  };

  const advanceState = async () => {
    let nextStatus: OrderStatus | null = null;
    
    if (status === "READY") nextStatus = "ON_THE_WAY";
    else if (status === "ON_THE_WAY") nextStatus = "DELIVERED";

    if (!nextStatus) return;

    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: nextStatus })
        .eq("id", orderId);

      if (error) throw error;
      
      setStatus(nextStatus);

      if (nextStatus === "DELIVERED") {
        // Viaje completado: limpiar AsyncStorage
        await AsyncStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
        
        // Volver a estar AVAILABLE
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from("users").update({ courier_status: "AVAILABLE" }).eq("id", user.id);
        }

        Alert.alert("¡Entrega Exitosa!", "Regresando al radar...", [
          { text: "OK", onPress: () => router.replace("/(tabs)") }
        ]);
      }
    } catch (e) {
      Alert.alert("Error", "No se pudo actualizar el estado del pedido.");
    }
  };

  if (isLoading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#f97316" /></View>;
  }

  // Textos del botón
  let btnLabel = "";
  if (status === "READY") btnLabel = "Confirmar Recojo";
  else if (status === "ON_THE_WAY") btnLabel = "Marcar como Entregado";

  return (
    <View style={styles.container}>
      {/* ── Info del Viaje ── */}
      <View style={styles.infoCard}>
        <Text style={styles.label}>Recoger en</Text>
        <Text style={styles.value}>{storeName}</Text>
        
        <View style={styles.divider} />
        
        <Text style={styles.label}>Entregar a</Text>
        <Text style={styles.value}>{address}</Text>
        
        <Pressable style={styles.navBtn} onPress={openNavigation}>
          <Text style={styles.navBtnText}>🗺️ Iniciar Navegación Externa</Text>
        </Pressable>
      </View>

      <View style={{ flex: 1 }} />

      {/* ── Botón de Acción Principal ── */}
      {status !== "DELIVERED" && (
        <View style={styles.actionContainer}>
          <Pressable style={styles.actionBtn} onPress={advanceState}>
            <Text style={styles.actionBtnText}>{btnLabel}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f0f13", padding: 16 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0f0f13" },
  
  infoCard: {
    backgroundColor: "#16161d",
    borderRadius: 16,
    padding: 24,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#27273a"
  },
  label: { fontSize: 13, color: "#a1a1aa", textTransform: "uppercase", letterSpacing: 1 },
  value: { fontSize: 20, color: "#ffffff", fontWeight: "700", marginTop: 6 },
  divider: { height: 1, backgroundColor: "#27273a", marginVertical: 20 },
  
  navBtn: {
    marginTop: 24,
    backgroundColor: "#1e1e28",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#32324a"
  },
  navBtnText: { color: "#ffffff", fontSize: 16, fontWeight: "600" },

  actionContainer: { paddingBottom: 40 },
  actionBtn: {
    backgroundColor: "#f97316",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#f97316",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  actionBtnText: { color: "#ffffff", fontSize: 18, fontWeight: "800" }
});
