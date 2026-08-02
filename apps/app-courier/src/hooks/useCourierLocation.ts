// apps/app-courier/src/hooks/useCourierLocation.ts
// =============================================================================
// Hook para gestión de permisos y rastreo GPS en primer y segundo plano.
// =============================================================================

import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

import { LOCATION_TASK_NAME } from "@/tasks/locationTask";

interface UseCourierLocationReturn {
  hasPermissions: boolean;
  isTracking:     boolean;
  startTracking:  () => Promise<boolean>;
  stopTracking:   () => Promise<void>;
  checkStatus:    () => Promise<void>;
}

export function useCourierLocation(): UseCourierLocationReturn {
  const [hasPermissions, setHasPermissions] = useState(false);
  const [isTracking,     setIsTracking]     = useState(false);

  const checkStatus = useCallback(async () => {
    // Verificar si la tarea está registrada actualmente
    const tracking = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
    setIsTracking(tracking);

    // Verificar permisos actuales
    const fg = await Location.getForegroundPermissionsAsync();
    const bg = await Location.getBackgroundPermissionsAsync();
    setHasPermissions(fg.granted && bg.granted);
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  const requestPermissions = async (): Promise<boolean> => {
    const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
    if (fgStatus !== "granted") {
      Alert.alert(
        "Permiso denegado",
        "Se requiere acceso a la ubicación mientras usas la app para trabajar.",
      );
      return false;
    }

    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    if (bgStatus !== "granted") {
      Alert.alert(
        "Permiso de segundo plano denegado",
        "Se requiere acceso a la ubicación en todo momento para que la central sepa tu posición incluso con la pantalla apagada.",
      );
      return false;
    }

    setHasPermissions(true);
    return true;
  };

  const startTracking = async (): Promise<boolean> => {
    const granted = await requestPermissions();
    if (!granted) return false;

    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (isRegistered) {
        setIsTracking(true);
        return true;
      }

      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.High,
        timeInterval: 5000,      // mínimo 5 segundos
        distanceInterval: 10,    // mínimo 10 metros
        showsBackgroundLocationIndicator: true, // Requerido en iOS 11+ (icono azul en status bar)
        foregroundService: {
          notificationTitle: "App Repartidor Activa",
          notificationBody:  "Compartiendo tu ubicación en tiempo real.",
          notificationColor: "#f97316", // Naranja brand
        },
      });

      setIsTracking(true);
      console.log("[CourierLocation] Rastreo iniciado");
      return true;
    } catch (err) {
      console.error("[CourierLocation] Error al iniciar rastreo:", err);
      Alert.alert("Error", "No se pudo iniciar el rastreo de ubicación.");
      return false;
    }
  };

  const stopTracking = async (): Promise<void> => {
    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
      setIsTracking(false);
      console.log("[CourierLocation] Rastreo detenido");
    } catch (err) {
      console.error("[CourierLocation] Error al detener rastreo:", err);
    }
  };

  return {
    hasPermissions,
    isTracking,
    startTracking,
    stopTracking,
    checkStatus,
  };
}
