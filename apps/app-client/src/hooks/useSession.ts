// apps/app-client/src/hooks/useSession.ts
// =============================================================================
// Hook que inicializa y observa la sesión de Supabase Auth.
// Expone el estado de autenticación reactivo para el Root Layout.
// =============================================================================

import { useEffect, useState } from "react";

import type { Session, User } from "@supabase/supabase-js";

import { supabase } from "@/utils/supabase";

interface SessionState {
  session:     Session | null;
  user:        User | null;
  isLoading:   boolean;
  isSignedIn:  boolean;
}

/**
 * Observa los cambios de sesión de Supabase Auth.
 * Combina `getSession()` inicial con el listener `onAuthStateChange`
 * para mantener el estado sincronizado en toda la app.
 */
export function useSession(): SessionState {
  const [session,   setSession]   = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Cargar sesión existente (desde AsyncStorage)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
    });

    // 2. Suscribirse a cambios de autenticación (login, logout, token refresh)
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setIsLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  return {
    session,
    user:       session?.user ?? null,
    isLoading,
    isSignedIn: session !== null,
  };
}
