// apps/web-admin/src/utils/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@delivery/db";

/**
 * Singleton del cliente Supabase para Client Components.
 * Se crea una sola instancia para toda la sesión del browser.
 *
 * Uso en Client Components:
 * @example
 * const supabase = getSupabaseBrowserClient();
 * const { data } = await supabase.from("orders").select("*");
 */
let _client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function getSupabaseBrowserClient() {
  if (_client) return _client;

  _client = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  return _client;
}
