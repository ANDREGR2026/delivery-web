// apps/app-courier/app/(tabs)/index.tsx
// =============================================================================
// Pantalla Radar: Interfaz principal para ponerse En Línea.
// Se suscribe a pedidos que le sean asignados (estado READY)
// =============================================================================

import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Database } from "@delivery/db";

import { supabase } from "@/utils/supabase";
import { useCourierLocation } from "@/hooks/useCourierLocation";
import { ACTIVE_ORDER_STORAGE_KEY } from "@/tasks/locationTask";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

export default function RadarScreen() {
  const { isTracking, startTracking, stopTracking } = useCourierLocation();
  const [userId, setUserId] = useState<string | null>(null);
  
  // Estado para el modal de nuevo pedido
  const [incomingOrder, setIncomingOrder] = useState<OrderRow | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Inicialización de sesión
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
    });
  }, []);

  // Suscripción Realtime para pedidos asignados
  useEffect(() => {
    if (!userId || !isTracking) return;

    // Escuchar cambios en `orders` donde `courier_id` sea el actual y el estado sea READY
    const channel = supabase
      .channel(`courier:orders:${userId}`)
      .on(
        "postgres_changes",
        {
          event:  "UPDATE",
          schema: "public",
          table:  "orders",
          filter: `courier_id=eq.${userId}`,
        },
        (payload) => {
          const order = payload.new as OrderRow;
          // Si el pedido nos fue asignado y está listo para recoger
          if (order.status === "READY") {
            setIncomingOrder(order);
          }
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, [userId, isTracking]);

  const handleToggleOnline = async (value: boolean) => {
    if (value) {
      const started = await startTracking();
      if (started && userId) {
        await supabase
          .from("users")
          .update({ courier_status: "AVAILABLE" })
          .eq("id", userId);
      }
    } else {
      await stopTracking();
      if (userId) {
        await supabase
          .from("users")
          .update({ courier_status: "OFFLINE" })
          .eq("id", userId);
      }
    }
  };

  const acceptOrder = async () => {
    if (!incomingOrder) return;
    try {
      // 1. Guardar orderId en AsyncStorage para el background task
      await AsyncStorage.setItem(ACTIVE_ORDER_STORAGE_KEY, incomingOrder.id);
      
      // 2. Actualizar estado del courier a BUSY
      if (userId) {
        await supabase
          .from("users")
          .update({ courier_status: "BUSY" })
          .eq("id", userId);
      }
      
      const oId = incomingOrder.id;
      setIncomingOrder(null);
      
      // 3. Navegar a pantalla de entrega
      router.replace(`/delivery/${oId}`);
    } catch (e) {
      Alert.alert("Error", "No se pudo aceptar el pedido.");
    }
  };

  const rejectOrder = () => {
    // En una plataforma real, esto desasignaría al courier en Supabase y lo devolvería a pool
    setIncomingOrder(null);
  };

  return (
    <View style={styles.container}>
      {/* ── Status Header ── */}
      <View style={styles.header}>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, isTracking ? styles.dotOnline : styles.dotOffline]} />
          <Text style={styles.statusText}>
            {isTracking ? "Estás En Línea" : "Desconectado"}
          </Text>
        </View>
        <Switch
          value={isTracking}
          onValueChange={handleToggleOnline}
          trackColor={{ false: "#3f3f46", true: "#f97316" }}
          thumbColor={"#ffffff"}
          style={Platform.OS === "ios" ? { transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }] } : {}}
        />
      </View>

      {/* ── Radar visual ── */}
      <View style={styles.radarContainer}>
        {isTracking ? (
          <View style={styles.radarActive}>
            <ActivityIndicator size="large" color="#f97316" />
            <Text style={styles.radarText}>Buscando pedidos cercanos...</Text>
          </View>
        ) : (
          <View style={styles.radarInactive}>
            <Text style={styles.radarTextMuted}>Conéctate para recibir viajes</Text>
          </View>
        )}
      </View>

      {/* ── Modal Nuevo Pedido ── */}
      <Modal
        visible={!!incomingOrder}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>¡Nuevo Pedido Asignado!</Text>
            
            <View style={styles.orderInfoCard}>
              <Text style={styles.infoLabel}>Ganancia Estimada</Text>
              <Text style={styles.infoEarn}>S/ {incomingOrder?.delivery_fee?.toFixed(2) ?? "0.00"}</Text>
              
              <Text style={styles.infoLabel}>Distancia Total</Text>
              <Text style={styles.infoValue}>Aprox 2.5 km</Text>

              <Text style={styles.infoLabel}>Dirección de entrega</Text>
              <Text style={styles.infoValue} numberOfLines={2}>
                {incomingOrder?.delivery_address}
              </Text>
            </View>

            <View style={styles.modalActions}>
              <Pressable style={styles.rejectBtn} onPress={rejectOrder}>
                <Text style={styles.rejectText}>Rechazar</Text>
              </Pressable>
              <Pressable style={styles.acceptBtn} onPress={acceptOrder}>
                <Text style={styles.acceptText}>Aceptar Viaje</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f0f13" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 24,
    borderBottomWidth: 1,
    borderBottomColor: "#1e1e28",
    backgroundColor: "#16161d"
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  dotOnline: { backgroundColor: "#10b981", shadowColor: "#10b981", shadowOpacity: 0.8, shadowRadius: 8 },
  dotOffline: { backgroundColor: "#ef4444" },
  statusText: { fontSize: 18, fontWeight: "700", color: "#ffffff" },
  
  radarContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  radarActive: { alignItems: "center", gap: 20 },
  radarInactive: { alignItems: "center" },
  radarText: { color: "#f97316", fontSize: 16, fontWeight: "600" },
  radarTextMuted: { color: "#52525b", fontSize: 16, fontWeight: "600" },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#16161d",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: "#27273a"
  },
  modalTitle: { fontSize: 24, fontWeight: "800", color: "#ffffff", marginBottom: 20, textAlign: "center" },
  orderInfoCard: {
    backgroundColor: "#1e1e28",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  infoLabel: { fontSize: 13, color: "#a1a1aa", marginTop: 12 },
  infoValue: { fontSize: 16, color: "#ffffff", fontWeight: "600", marginTop: 4 },
  infoEarn: { fontSize: 28, color: "#10b981", fontWeight: "800", marginTop: 4 },
  
  modalActions: { flexDirection: "row", gap: 12 },
  rejectBtn: { flex: 1, paddingVertical: 16, borderRadius: 14, backgroundColor: "#27273a", alignItems: "center" },
  rejectText: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  acceptBtn: { flex: 2, paddingVertical: 16, borderRadius: 14, backgroundColor: "#f97316", alignItems: "center" },
  acceptText: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
});
