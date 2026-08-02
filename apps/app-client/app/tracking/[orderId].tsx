// apps/app-client/app/tracking/[orderId].tsx
// =============================================================================
// Pantalla de seguimiento en vivo del pedido.
// Suscripción Realtime a `delivery_tracking` + MapView con marcador dinámico.
// =============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useLocalSearchParams } from "expo-router";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";

import type { Database, OrderStatus } from "@delivery/db";

import { supabase }   from "@/utils/supabase";
import { COLORS }     from "@/theme/colors";

// ─── Tipos ────────────────────────────────────────────────────────────────────

type OrderRow    = Database["public"]["Tables"]["orders"]["Row"];
type TrackingRow = Database["public"]["Tables"]["delivery_tracking"]["Row"];

interface CourierPosition {
  latitude:  number;
  longitude: number;
  heading:   number | null;
  speed:     number | null;
}

interface OrderDetails {
  status:            OrderStatus;
  delivery_address:  string;
  deliveryLat:       number;
  deliveryLng:       number;
  storeName?:        string;
  courierName?:      string;
  courierPhone?:     string;
}

// ─── Etiquetas de estado para el cliente ─────────────────────────────────────

const STATUS_MESSAGES: Partial<Record<OrderStatus, { title: string; emoji: string; subtitle: string }>> = {
  PENDING:    { title: "Esperando confirmación",   emoji: "⏳", subtitle: "La tienda está revisando tu pedido" },
  ACCEPTED:   { title: "¡Pedido aceptado!",        emoji: "✅", subtitle: "La tienda está preparando tu pedido" },
  PREPARING:  { title: "Preparando tu pedido",     emoji: "👨‍🍳", subtitle: "Tu comida está en camino a estar lista" },
  READY:      { title: "¡Pedido listo!",           emoji: "📦", subtitle: "Esperando al repartidor" },
  ON_THE_WAY: { title: "¡Tu pedido está en camino!", emoji: "🛵", subtitle: "El repartidor ya tiene tu pedido" },
  DELIVERED:  { title: "¡Pedido entregado! 🎉",    emoji: "🎉", subtitle: "Buen provecho, gracias por tu pedido" },
  CANCELLED:  { title: "Pedido cancelado",         emoji: "❌", subtitle: "Tu pedido fue cancelado" },
};

// ─── Utilidad: parse geography string de PostGIS ─────────────────────────────
// Supabase devuelve geography como GeoJSON o como string WKT dependiendo del contexto.

function parseLocation(raw: unknown): { lat: number; lng: number } | null {
  if (!raw) return null;
  try {
    if (typeof raw === "string") {
      // Formato WKT: "POINT(-77.7635 -10.7522)"
      const match = raw.match(/POINT\(([^ ]+) ([^)]+)\)/i);
      if (match) {
        return { lng: parseFloat(match[1]!), lat: parseFloat(match[2]!) };
      }
    }
    if (typeof raw === "object" && raw !== null && "coordinates" in raw) {
      // Formato GeoJSON
      const coords = (raw as { coordinates: [number, number] }).coordinates;
      return { lng: coords[0], lat: coords[1] };
    }
  } catch {
    // ignorar parse error
  }
  return null;
}

// ─── Componente: Panel de estado del pedido ───────────────────────────────────

function OrderStatusPanel({ status, courierName }: {
  status:      OrderStatus;
  courierName: string | undefined;
}) {
  const info = STATUS_MESSAGES[status];
  if (!info) return null;

  return (
    <View style={styles.statusPanel}>
      <Text style={styles.statusEmoji}>{info.emoji}</Text>
      <View style={styles.statusText}>
        <Text style={styles.statusTitle}>{info.title}</Text>
        <Text style={styles.statusSubtitle}>
          {status === "ON_THE_WAY" && courierName
            ? `${courierName} está llevando tu pedido`
            : info.subtitle}
        </Text>
      </View>
    </View>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function TrackingScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

  const mapRef              = useRef<MapView>(null);
  const channelRef          = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const pulseAnim           = useRef(new Animated.Value(1)).current;

  const [order,           setOrder]           = useState<OrderDetails | null>(null);
  const [courierPosition, setCourierPosition] = useState<CourierPosition | null>(null);
  const [positionHistory, setPositionHistory] = useState<CourierPosition[]>([]);
  const [isLoading,       setIsLoading]       = useState(true);

  // ── Animación de pulso para el marcador del courier ─────────────────────────

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue:         1.3,
          duration:        800,
          easing:          Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue:         1,
          duration:        800,
          easing:          Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // ── Obtener datos iniciales del pedido ──────────────────────────────────────

  const fetchOrderDetails = useCallback(async () => {
    if (!orderId) return;

    try {
      const { data, error } = await supabase
        .from("orders")
        .select(`
          id,
          status,
          delivery_address,
          delivery_location,
          stores!orders_store_id_fkey (trade_name, business_name),
          users!orders_courier_id_fkey (full_name, phone)
        `)
        .eq("id", orderId)
        .single();

      if (error) throw error;

      const deliveryCoords = parseLocation(data.delivery_location);
      const storeData  = data.stores as { trade_name: string | null; business_name: string } | null;
      const courierData= data.users  as { full_name: string; phone: string | null } | null;

      setOrder({
        status:           data.status as OrderStatus,
        delivery_address: data.delivery_address,
        deliveryLat:      deliveryCoords?.lat ?? -10.7522,
        deliveryLng:      deliveryCoords?.lng ?? -77.7635,
        storeName:        storeData?.trade_name ?? storeData?.business_name,
        courierName:      courierData?.full_name,
        courierPhone:     courierData?.phone ?? undefined,
      });

      // Si ya está en ON_THE_WAY, obtener la última posición del courier
      if (data.status === "ON_THE_WAY") {
        const { data: tracking } = await supabase
          .from("delivery_tracking")
          .select("current_location, speed_kmh, heading_deg")
          .eq("order_id", orderId)
          .order("captured_at", { ascending: false })
          .limit(1)
          .single();

        if (tracking) {
          const pos = parseLocation(tracking.current_location);
          if (pos) {
            setCourierPosition({
              latitude:  pos.lat,
              longitude: pos.lng,
              heading:   tracking.heading_deg !== null ? Number(tracking.heading_deg) : null,
              speed:     tracking.speed_kmh   !== null ? Number(tracking.speed_kmh)   : null,
            });
          }
        }
      }

    } catch (err) {
      Alert.alert("Error", "No se pudo cargar el seguimiento del pedido.");
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  // ── Suscripciones Realtime ──────────────────────────────────────────────────

  useEffect(() => {
    if (!orderId) return;

    void fetchOrderDetails();

    // Canal 1: Cambios de estado del pedido
    const orderChannel = supabase
      .channel(`tracking:order:${orderId}`)
      .on(
        "postgres_changes",
        {
          event:  "UPDATE",
          schema: "public",
          table:  "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          const updated = payload.new as OrderRow;
          setOrder((prev) =>
            prev ? { ...prev, status: updated.status as OrderStatus } : prev,
          );
        },
      )
      .subscribe();

    // Canal 2: Posición en tiempo real del courier (delivery_tracking)
    const trackingChannel = supabase
      .channel(`tracking:gps:${orderId}`)
      .on(
        "postgres_changes",
        {
          event:  "INSERT",
          schema: "public",
          table:  "delivery_tracking",
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          const row = payload.new as TrackingRow;
          const pos = parseLocation(row.current_location);

          if (!pos) return;

          const newPosition: CourierPosition = {
            latitude:  pos.lat,
            longitude: pos.lng,
            heading:   row.heading_deg !== null ? Number(row.heading_deg) : null,
            speed:     row.speed_kmh   !== null ? Number(row.speed_kmh)   : null,
          };

          setCourierPosition(newPosition);
          setPositionHistory((prev) => [...prev.slice(-19), newPosition]); // últimas 20 pos

          // Animar el mapa para seguir al courier
          mapRef.current?.animateToRegion(
            {
              latitude:        pos.lat,
              longitude:       pos.lng,
              latitudeDelta:   0.01,
              longitudeDelta:  0.01,
            },
            800,
          );
        },
      )
      .subscribe();

    channelRef.current = orderChannel;

    return () => {
      void supabase.removeChannel(orderChannel);
      void supabase.removeChannel(trackingChannel);
    };
  }, [orderId, fetchOrderDetails]);

  // ── Pantalla de carga ────────────────────────────────────────────────────────

  if (isLoading || !order) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.brand[500]} />
        <Text style={styles.loadingText}>Conectando con el seguimiento…</Text>
      </View>
    );
  }

  const initialRegion = {
    latitude:       courierPosition?.latitude  ?? order.deliveryLat,
    longitude:      courierPosition?.longitude ?? order.deliveryLng,
    latitudeDelta:  0.02,
    longitudeDelta: 0.02,
  };

  // ── Renderizado del mapa ─────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* ── Mapa ── */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        showsUserLocation={false}
        showsCompass
        customMapStyle={DARK_MAP_STYLE}
        accessibilityLabel="Mapa de seguimiento del pedido"
      >
        {/* Marcador: destino del cliente (fijo) */}
        <Marker
          coordinate={{ latitude: order.deliveryLat, longitude: order.deliveryLng }}
          title="Tu dirección"
          description={order.delivery_address}
          identifier="delivery-destination"
          accessibilityLabel="Marcador de tu dirección de entrega"
        >
          <View style={styles.destinationMarker}>
            <Text style={styles.destinationMarkerEmoji}>🏠</Text>
          </View>
        </Marker>

        {/* Marcador dinámico: posición del courier (se actualiza por WebSocket) */}
        {courierPosition && (
          <Marker
            coordinate={{
              latitude:  courierPosition.latitude,
              longitude: courierPosition.longitude,
            }}
            title={order.courierName ?? "Repartidor"}
            description={
              courierPosition.speed !== null
                ? `${courierPosition.speed.toFixed(0)} km/h`
                : "En camino"
            }
            identifier="courier-position"
            rotation={courierPosition.heading ?? 0}
            accessibilityLabel="Marcador de posición del repartidor"
          >
            <Animated.View
              style={[
                styles.courierMarker,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <Text style={styles.courierMarkerEmoji}>🛵</Text>
            </Animated.View>
          </Marker>
        )}

        {/* Línea de ruta histórica del courier */}
        {positionHistory.length > 1 && (
          <Polyline
            coordinates={positionHistory.map((p) => ({
              latitude:  p.latitude,
              longitude: p.longitude,
            }))}
            strokeColor={COLORS.brand[500]}
            strokeWidth={3}
            lineDashPattern={[8, 4]}
          />
        )}
      </MapView>

      {/* ── Panel inferior con estado ── */}
      <View style={styles.bottomPanel}>
        <OrderStatusPanel
          status={order.status}
          courierName={order.courierName}
        />

        {/* Dirección de entrega */}
        <View style={styles.addressRow}>
          <Text style={styles.addressIcon}>📍</Text>
          <Text style={styles.addressText} numberOfLines={2}>
            {order.delivery_address}
          </Text>
        </View>

        {/* Velocidad del courier si está disponible */}
        {courierPosition?.speed !== null && courierPosition?.speed !== undefined && (
          <View style={styles.speedRow}>
            <View style={styles.speedBadge}>
              <Text style={styles.speedText}>
                🏎️ {courierPosition.speed.toFixed(0)} km/h
              </Text>
            </View>
          </View>
        )}

        {/* Estado de pedido entregado */}
        {order.status === "DELIVERED" && (
          <View style={styles.deliveredBanner}>
            <Text style={styles.deliveredText}>
              🎉 ¡Gracias por tu pedido! Buen provecho.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.surface[900] },
  loadingContainer: {
    flex:            1,
    alignItems:      "center",
    justifyContent:  "center",
    backgroundColor: COLORS.surface[900],
    gap:             12,
  },
  loadingText:    { color: COLORS.zinc[400], fontSize: 14 },

  map: { flex: 1 },

  // Marcadores del mapa
  destinationMarker: {
    backgroundColor: COLORS.white,
    borderRadius:    24,
    padding:         8,
    shadowColor:     COLORS.black,
    shadowOpacity:   0.3,
    shadowRadius:    6,
    shadowOffset:    { width: 0, height: 2 },
    elevation:       6,
  },
  destinationMarkerEmoji: { fontSize: 22 },

  courierMarker: {
    backgroundColor: COLORS.brand[500],
    borderRadius:    30,
    padding:         10,
    shadowColor:     COLORS.brand[500],
    shadowOpacity:   0.6,
    shadowRadius:    10,
    shadowOffset:    { width: 0, height: 4 },
    elevation:       8,
  },
  courierMarkerEmoji: { fontSize: 22 },

  // Panel inferior
  bottomPanel: {
    backgroundColor:   COLORS.surface[800],
    borderTopLeftRadius:  24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop:        20,
    paddingBottom:     40,
    borderTopWidth:    1,
    borderTopColor:    COLORS.surface[600],
    gap:               12,
  },

  statusPanel: {
    flexDirection: "row",
    alignItems:    "center",
    gap:           14,
    backgroundColor: COLORS.surface[700],
    borderRadius:    16,
    padding:         16,
  },
  statusEmoji:    { fontSize: 32 },
  statusText:     { flex: 1 },
  statusTitle: {
    fontSize:   17,
    fontWeight: "700",
    color:      COLORS.white,
  },
  statusSubtitle: {
    marginTop: 3,
    fontSize:  13,
    color:     COLORS.zinc[400],
  },

  addressRow: {
    flexDirection: "row",
    alignItems:    "flex-start",
    gap:           8,
  },
  addressIcon:    { fontSize: 16, marginTop: 1 },
  addressText: {
    flex:       1,
    fontSize:   14,
    color:      COLORS.zinc[300],
    lineHeight: 20,
  },

  speedRow:  { alignItems: "flex-start" },
  speedBadge: {
    backgroundColor: COLORS.surface[700],
    borderRadius:    10,
    paddingHorizontal: 12,
    paddingVertical:   6,
    borderWidth:     1,
    borderColor:     COLORS.surface[500],
  },
  speedText:    { color: COLORS.zinc[300], fontSize: 13, fontWeight: "600" },

  deliveredBanner: {
    backgroundColor: `${COLORS.semantic.success}20`,
    borderRadius:    12,
    padding:         14,
    borderWidth:     1,
    borderColor:     `${COLORS.semantic.success}40`,
    alignItems:      "center",
  },
  deliveredText: {
    color:      COLORS.semantic.success,
    fontSize:   15,
    fontWeight: "700",
    textAlign:  "center",
  },
});

// ─── Estilo oscuro para Google Maps ──────────────────────────────────────────

const DARK_MAP_STYLE = [
  { elementType: "geometry",                            stylers: [{ color: "#1a1a2e" }] },
  { elementType: "labels.text.fill",                    stylers: [{ color: "#8a8ba8" }] },
  { elementType: "labels.text.stroke",                  stylers: [{ color: "#1a1a2e" }] },
  { featureType: "road",  elementType: "geometry",      stylers: [{ color: "#2d2d44" }] },
  { featureType: "road",  elementType: "geometry.stroke", stylers: [{ color: "#212135" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#3c3c5e" }] },
  { featureType: "water", elementType: "geometry",      stylers: [{ color: "#0f0f23" }] },
  { featureType: "poi",   stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];
