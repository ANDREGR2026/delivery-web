// packages/db/src/client/server.ts
// =============================================================================
// Cliente de Supabase para uso en SERVER (Next.js Server Components, API Routes)
// USA: @supabase/ssr (no el cliente de browser)
// =============================================================================

import { createServerClient as createSupabaseServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "../database.types";

/**
 * Crea un cliente de Supabase tipado para Server Components y API Routes.
 * Lee las cookies del request para mantener la sesión del usuario.
 *
 * @example
 * // En un Server Component:
 * import { createServerClient } from "@delivery/db";
 *
 * export default async function Page() {
 *   const supabase = await createServerClient();
 *   const { data: stores } = await supabase.from("stores").select("*");
 *   ...
 * }
 */
export async function createServerClient() {
  const cookieStore = await cookies();

  return createSupabaseServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // setAll puede fallar en Server Components de solo lectura.
            // Es seguro ignorar si el middleware ya gestiona las sesiones.
          }
        },
      },
    },
  );
}

/**
 * Crea un cliente de Supabase con el SERVICE_ROLE_KEY.
 * SOLO usar en rutas de API del servidor (nunca en el cliente/browser).
 * Bypasea RLS — usar con extremo cuidado.
 */
export function createServiceRoleClient() {
  const { createClient } = require("@supabase/supabase-js");

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY no está definida");
  }

  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken:  false,
        persistSession:    false,
      },
    },
  );
}
