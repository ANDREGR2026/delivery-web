// apps/app-client/app/(tabs)/index.tsx
// =============================================================================
// Pantalla Home: Listado de restaurantes cercanos.
// Fetch a Supabase RPC `find_nearby_stores` + FlatList optimizada.
// =============================================================================

import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { router } from "expo-router";
import * as Location from "expo-location";

import { supabase }     from "@/utils/supabase";
import { COLORS }       from "@/theme/colors";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface NearbyStore {
  store_id:         string;
  trade_name:       string;
  category:         string;
  address_line:     string;
  district:         string;
  logo_url:         string | null;
  delivery_fee:     number;
  min_order_amount: number;
  rating_avg:       number;
  rating_count:     number;
  distance_meters:  number;
  is_open_now:      boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function estimateDeliveryTime(meters: number): string {
  // Estimación: 30 km/h promedio + 5 min buffer
  const minutes = Math.ceil((meters / 1000 / 30) * 60) + 5;
  return `${minutes}–${minutes + 5} min`;
}

function formatRating(avg: number, count: number): string {
  if (count === 0) return "Nuevo";
  return `⭐ ${avg.toFixed(1)} (${count})`;
}

// ─── Componente: Tarjeta de restaurante ──────────────────────────────────────

interface StoreCardProps {
  store:    NearbyStore;
  onPress:  () => void;
}

function StoreCard({ store, onPress }: StoreCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ver restaurante ${store.trade_name}`}
    >
      {/* Imagen / logo */}
      <View style={styles.cardImageContainer}>
        {store.logo_url ? (
          <Image
            source={{ uri: store.logo_url }}
            style={styles.cardImage}
            resizeMode="cover"
            accessibilityLabel={`Logo de ${store.trade_name}`}
          />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Text style={styles.cardImageEmoji}>🍽️</Text>
          </View>
        )}

        {/* Badge: cerrado / abierto */}
        {!store.is_open_now && (
          <View style={styles.closedBadge}>
            <Text style={styles.closedBadgeText}>Cerrado</Text>
          </View>
        )}
      </View>

      {/* Info principal */}
      <View style={styles.cardBody}>
        <View style={styles.cardRow}>
          <Text style={styles.cardName} numberOfLines={1}>
            {store.trade_name}
          </Text>
          <Text style={styles.cardRating}>
            {formatRating(store.rating_avg, store.rating_count)}
          </Text>
        </View>

        <Text style={styles.cardCategory} numberOfLines={1}>
          {store.category} • {store.district}
        </Text>

        <View style={styles.cardFooter}>
          <Text style={styles.cardMeta}>
            🕐 {estimateDeliveryTime(store.distance_meters)}
          </Text>
          <Text style={styles.cardDot}>·</Text>
          <Text style={styles.cardMeta}>
            📍 {formatDistance(store.distance_meters)}
          </Text>
          <Text style={styles.cardDot}>·</Text>
          <Text style={styles.cardMeta}>
            Delivery S/ {Number(store.delivery_fee).toFixed(2)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function HomeScreen() {
  const [stores,      setStores]      = useState<NearbyStore[]>([]);
  const [isLoading,   setIsLoading]   = useState(true);
  const [isRefreshing,setIsRefreshing]= useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const fetchStores = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    else             setIsLoading(true);

    try {
      // 1. Solicitar permiso de ubicación
      const { status } = await Location.requestForegroundPermissionsAsync();

      let lat = -10.7522;  // Coordenadas por defecto: Barranca, Lima
      let lng = -77.7635;

      if (status === "granted") {
        setLocationError(null);
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        setLocationError(
          "Sin acceso a ubicación. Mostrando tiendas en Barranca, Lima.",
        );
      }

      // 2. Llamar a la función RPC de PostGIS
      const { data, error } = await supabase.rpc("find_nearby_stores", {
        lat,
        lng,
        radius_meters: 10000, // 10 km
        p_category:    null,  // Sin filtro de categoría
      });

      if (error) throw error;

      setStores((data as NearbyStore[]) ?? []);

    } catch (err) {
      const message = err instanceof Error ? err.message : "Error de red";
      Alert.alert("Error al cargar restaurantes", message, [
        { text: "Reintentar", onPress: () => void fetchStores() },
        { text: "Cancelar", style: "cancel" },
      ]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchStores();
  }, [fetchStores]);

  // ── Renderizado ─────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.brand[500]} />
        <Text style={styles.loadingText}>Buscando restaurantes cerca de ti…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Banner de ubicación no disponible */}
      {locationError && (
        <View style={styles.locationBanner}>
          <Text style={styles.locationBannerText}>📍 {locationError}</Text>
        </View>
      )}

      <FlatList
        data={stores}
        keyExtractor={(item) => item.store_id}
        renderItem={({ item }) => (
          <StoreCard
            store={item}
            onPress={() =>
              router.push({
                pathname: "/store/[storeId]",
                params:   { storeId: item.store_id },
              })
            }
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void fetchStores(true)}
            tintColor={COLORS.brand[500]}
            colors={[COLORS.brand[500]]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>Restaurantes cercanos</Text>
            <Text style={styles.listHeaderSubtitle}>
              {stores.length} disponibles ahora
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyTitle}>Sin restaurantes cerca</Text>
            <Text style={styles.emptySubtitle}>
              No encontramos tiendas en un radio de 10 km desde tu ubicación.
            </Text>
          </View>
        }
      />
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface[900] },
  centered: {
    flex:            1,
    alignItems:      "center",
    justifyContent:  "center",
    backgroundColor: COLORS.surface[900],
    gap:             12,
  },
  loadingText: { color: COLORS.zinc[400], fontSize: 14 },

  locationBanner: {
    backgroundColor: COLORS.surface[700],
    paddingHorizontal: 16,
    paddingVertical:   10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface[600],
  },
  locationBannerText: { color: COLORS.zinc[400], fontSize: 13 },

  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  listHeader:  { paddingTop: 20, paddingBottom: 12 },
  listHeaderTitle: {
    fontSize:   22,
    fontWeight: "800",
    color:      COLORS.white,
    letterSpacing: -0.3,
  },
  listHeaderSubtitle: {
    marginTop: 2,
    fontSize:  14,
    color:     COLORS.zinc[500],
  },

  // Tarjeta de restaurante
  card: {
    backgroundColor: COLORS.surface[800],
    borderRadius:    16,
    marginBottom:    16,
    overflow:        "hidden",
    borderWidth:     1,
    borderColor:     COLORS.surface[600],
  },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },

  cardImageContainer: { position: "relative" },
  cardImage:          { width: "100%", height: 160 },
  cardImagePlaceholder: {
    backgroundColor: COLORS.surface[700],
    alignItems:      "center",
    justifyContent:  "center",
  },
  cardImageEmoji: { fontSize: 48 },

  closedBadge: {
    position:        "absolute",
    top:             12,
    right:           12,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 10,
    paddingVertical:   5,
    borderRadius:    8,
  },
  closedBadgeText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },

  cardBody: { padding: 14 },
  cardRow:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardName: {
    flex:       1,
    fontSize:   17,
    fontWeight: "700",
    color:      COLORS.white,
    marginRight: 8,
  },
  cardRating: { fontSize: 13, color: COLORS.zinc[300] },
  cardCategory: { marginTop: 3, fontSize: 13, color: COLORS.zinc[500] },
  cardFooter: {
    flexDirection:  "row",
    alignItems:     "center",
    marginTop:      10,
    gap:            6,
    flexWrap:       "wrap",
  },
  cardMeta: { fontSize: 12, color: COLORS.zinc[400] },
  cardDot:  { fontSize: 12, color: COLORS.zinc[600] },

  emptyContainer: {
    alignItems:   "center",
    paddingTop:   60,
    gap:          12,
  },
  emptyEmoji:     { fontSize: 48 },
  emptyTitle:     { fontSize: 18, fontWeight: "700", color: COLORS.zinc[300] },
  emptySubtitle:  {
    fontSize:  14,
    color:     COLORS.zinc[600],
    textAlign: "center",
    maxWidth:  280,
  },
});
