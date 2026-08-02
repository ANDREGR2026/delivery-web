// apps/app-client/src/utils/supabase.ts
// =============================================================================
// Cliente Supabase optimizado para React Native / Expo
// Usa AsyncStorage para persistir la sesión entre reinicios de la app.
// =============================================================================

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@delivery/db";

const SUPABASE_URL       = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY  = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "[Supabase] Faltan variables de entorno: " +
    "EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY son obligatorias.",
  );
}

/**
 * Instancia singleton de Supabase para la app del cliente.
 *
 * Configuraciones clave para React Native:
 *  - `storage: AsyncStorage`     → persiste el token de sesión en disco seguro
 *  - `autoRefreshToken: true`    → renueva el JWT automáticamente
 *  - `detectSessionInUrl: false` → en RN no hay URL de callback OAuth
 *  - `persistSession: true`      → mantiene la sesión entre cierres de app
 */
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage:            AsyncStorage,
    autoRefreshToken:   true,
    persistSession:     true,
    detectSessionInUrl: false,
  },
});

// ─── Helpers tipados ──────────────────────────────────────────────────────────

/** Obtiene el usuario autenticado actual o null */
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}

/** Obtiene el perfil del usuario desde public.users */
export async function getUserProfile(userId: string) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) throw error;
  return data;
}

/** Cierra sesión */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
