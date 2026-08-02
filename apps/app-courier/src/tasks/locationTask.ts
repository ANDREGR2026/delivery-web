// apps/app-courier/src/tasks/locationTask.ts
// =============================================================================
// Tarea en segundo plano para captura de geolocalización.
// Esta tarea corre en un hilo independiente del ciclo de vida de React (Headless).
// =============================================================================

import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "@/utils/supabase";

export const LOCATION_TASK_NAME = "background-location-task";

// Clave para guardar el orderId activo en AsyncStorage (ya que la tarea no tiene acceso directo al estado de Zustand/React)
export const ACTIVE_ORDER_STORAGE_KEY = "@courier_active_order_id";

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error(`[TaskManager] Error en ${LOCATION_TASK_NAME}:`, error.message);
    return;
  }

  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    if (!locations || locations.length === 0) return;

    // Obtener la ubicación más reciente del lote
    const location = locations[locations.length - 1]!;
    const { latitude, longitude, speed, heading, accuracy } = location.coords;

    try {
      // 1. Obtener orderId activo desde AsyncStorage
      const activeOrderId = await AsyncStorage.getItem(ACTIVE_ORDER_STORAGE_KEY);
      
      // Si no hay pedido activo, solo actualizamos la posición del courier para ser descubierto (rpc update_courier_location pero sin order)
      // Nota: update_courier_location actual requiere p_order_id. Si no hay pedido, podríamos saltarnos la actualización o actualizar solo public.users.
      // Para optimizar batería y DB, si no hay pedido activo, podríamos apagar el background tracking y usar solo foreground, 
      // pero si el diseño requiere que la central vea dónde están los libres, hacemos un update directo a users.
      
      if (!activeOrderId) {
        // El courier está online pero sin pedido. Actualizamos solo su perfil.
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user) {
          await supabase
            .from("users")
            .update({
              location: `POINT(${longitude} ${latitude})` as unknown,
              updated_at: new Date().toISOString()
            })
            .eq("id", authData.user.id);
        }
        return;
      }

      // 2. Ejecutar la función RPC atómica para actualizar tanto la ubicación actual como el historial (delivery_tracking)
      // Transformar speed (m/s a km/h)
      const speedKmh = speed !== null && speed >= 0 ? speed * 3.6 : null;
      
      const { error: rpcError } = await supabase.rpc("update_courier_location", {
        p_order_id:    activeOrderId,
        p_lat:         latitude,
        p_lng:         longitude,
        p_speed_kmh:   speedKmh,
        p_heading_deg: heading && heading >= 0 ? heading : null,
        p_accuracy_m:  accuracy ?? null,
      });

      if (rpcError) {
        console.error("[LocationTask] Error al sincronizar con Supabase:", rpcError.message);
      } else {
        console.log(`[LocationTask] Ubicación sincronizada. (Order: ${activeOrderId}) Lat: ${latitude}, Lng: ${longitude}`);
      }

    } catch (err) {
      console.error("[LocationTask] Excepción en background:", err);
    }
  }
});
