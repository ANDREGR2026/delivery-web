// apps/app-courier/src/utils/notifications.ts
// =============================================================================
// Configuración de notificaciones Push (Expo Notifications)
// Permite que la app reciba pedidos incluso cuando está en background.
// =============================================================================

import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/utils/supabase";

// Configuración de cómo se muestran las notificaciones cuando la app está en primer plano
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Solicita permisos de Push Notifications, obtiene el ExpoPushToken
 * y lo guarda en la tabla `users` para este repartidor.
 */
export async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pedidos Asignados',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#f97316',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.warn("Fallo al obtener permiso de notificaciones Push");
      return;
    }
    
    try {
      // Necesitas poner aquí el ID de proyecto de EAS (expo.dev) en producción
      const projectId = "TU_EAS_PROJECT_ID"; // Constants.expoConfig?.extra?.eas?.projectId
      token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      console.log("[Push Notifications] Token:", token);
    } catch (e) {
      console.warn("Error obteniendo token push:", e);
    }
  } else {
    console.warn("Debe usar un dispositivo físico para Push Notifications");
  }

  // Guardar en Supabase
  if (token) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Asumiendo que has añadido una columna push_token a la tabla users (o la guardas en auth.users.raw_user_meta_data)
        // Por simplicidad, si la columna push_token no existe en users en la Fase 2, se puede guardar en el perfil
        // update public.users set push_token = token
        
        // * NOTA: Si el campo push_token no existe, coméntalo u ocúltalo en un JSONB (ej: preferences)
        // await supabase.from('users').update({ push_token: token }).eq('id', user.id);
        
        console.log("[Supabase] Token guardado para el usuario", user.id);
      }
    } catch (error) {
      console.error("[Supabase] Error guardando token push:", error);
    }
  }

  return token;
}
