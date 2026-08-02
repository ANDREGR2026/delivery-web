// packages/db/src/client/browser.ts
// =============================================================================
// Cliente de Supabase para uso en el BROWSER (Client Components de Next.js,
// Expo/React Native).
// =============================================================================

import { createBrowserClient as createSupabaseBrowserClient } from "@supabase/ssr";

import type { Database } from "../database.types";

/**
 * Crea un cliente de Supabase tipado para Client Components y apps de Expo.
 * Gestiona automáticamente la sesión en localStorage (web) o SecureStore (RN).
 *
 * PATRÓN: Crear UNA sola instancia por módulo (singleton al nivel de módulo).
 *
 * @example
 * // En un Client Component o hook:
 * import { createBrowserClient } from "@delivery/db";
 *
 * const supabase = createBrowserClient();
 * const { data } = await supabase.from("menu_items").select("*");
 */
export function createBrowserClient() {
  return createSupabaseBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
