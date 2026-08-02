// apps/web-admin/src/hooks/useLiveOrders.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Database, OrderStatus } from "@delivery/db";

import { getSupabaseBrowserClient } from "@/utils/supabase/client";

// ─── Tipos estrictos derivados del schema ────────────────────────────────────

/** Row completa de orders con order_items anidados */
export type LiveOrder = Database["public"]["Tables"]["orders"]["Row"] & {
  order_items: Array<
    Database["public"]["Tables"]["order_items"]["Row"]
  >;
};

/** Estados activos del KDS (los que aparecen en pantalla) */
const KDS_ACTIVE_STATUSES: OrderStatus[] = ["PENDING", "ACCEPTED", "PREPARING", "READY"];

// ─── Estado interno del hook ─────────────────────────────────────────────────

interface UseLiveOrdersState {
  orders:     LiveOrder[];
  isLoading:  boolean;
  error:      string | null;
}

interface UseLiveOrdersReturn extends UseLiveOrdersState {
  /** Pedidos en estado PENDING */
  pending:   LiveOrder[];
  /** Pedidos en estado ACCEPTED o PREPARING */
  preparing: LiveOrder[];
  /** Pedidos en estado READY */
  ready:     LiveOrder[];
  /** Fuerza un refetch manual */
  refetch:   () => Promise<void>;
}

/**
 * Hook principal del KDS. Hace fetch inicial y mantiene suscripción
 * Realtime a la tabla `orders` filtrando por `store_id`.
 *
 * @param storeId UUID de la tienda cuyo KDS se está mostrando.
 *
 * @example
 * const { pending, preparing, ready, isLoading } = useLiveOrders(storeId);
 */
export function useLiveOrders(storeId: string): UseLiveOrdersReturn {
  const supabase    = getSupabaseBrowserClient();
  const channelRef  = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const [state, setState] = useState<UseLiveOrdersState>({
    orders:    [],
    isLoading: true,
    error:     null,
  });

  // ─── Fetch inicial y refetch manual ─────────────────────────────────────

  const fetchOrders = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        order_items (
          id,
          menu_item_id,
          name_snapshot,
          price_snapshot,
          quantity,
          subtotal,
          notes
        )
      `)
      .eq("store_id", storeId)
      .in("status", KDS_ACTIVE_STATUSES)
      .order("created_at", { ascending: true });

    if (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error:     `Error al cargar pedidos: ${error.message}`,
      }));
      return;
    }

    setState({
      orders:    (data as LiveOrder[]) ?? [],
      isLoading: false,
      error:     null,
    });
  }, [supabase, storeId]);

  // ─── Suscripción Realtime ────────────────────────────────────────────────

  useEffect(() => {
    void fetchOrders();

    // Limpiar canal previo si el storeId cambia
    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current);
    }

    const channel = supabase
      .channel(`kds:store:${storeId}`)
      .on(
        "postgres_changes",
        {
          event:  "*",          // INSERT | UPDATE | DELETE
          schema: "public",
          table:  "orders",
          filter: `store_id=eq.${storeId}`,
        },
        (payload) => {
          const { eventType, new: newRecord, old: oldRecord } = payload;

          setState((prev) => {
            let orders = [...prev.orders];

            if (eventType === "INSERT") {
              // Pedido nuevo: sólo mostrar si es un estado activo del KDS
              const incoming = newRecord as Database["public"]["Tables"]["orders"]["Row"];
              if (KDS_ACTIVE_STATUSES.includes(incoming.status as OrderStatus)) {
                // El INSERT de Realtime no trae order_items → agregar vacío y fetchear
                const newOrder: LiveOrder = { ...incoming, order_items: [] };
                orders = [newOrder, ...orders];
                // Refetch asíncrono para obtener los order_items
                void fetchOrders();
              }
            }

            if (eventType === "UPDATE") {
              const updated = newRecord as Database["public"]["Tables"]["orders"]["Row"];

              if (KDS_ACTIVE_STATUSES.includes(updated.status as OrderStatus)) {
                // Actualizar el pedido existente, preservando order_items
                orders = orders.map((o) =>
                  o.id === updated.id
                    ? { ...o, ...updated }
                    : o,
                );
              } else {
                // El pedido salió del KDS (DELIVERED / CANCELLED): removerlo
                orders = orders.filter((o) => o.id !== updated.id);
              }
            }

            if (eventType === "DELETE") {
              const deleted = oldRecord as { id: string };
              orders = orders.filter((o) => o.id !== deleted.id);
            }

            return { ...prev, orders };
          });
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          setState((prev) => ({
            ...prev,
            error: "Error de conexión con tiempo real. Reconectando...",
          }));
        }
      });

    channelRef.current = channel;

    // Cleanup al desmontar o cuando cambia storeId
    return () => {
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [storeId, fetchOrders, supabase]);

  // ─── Derivar columnas del Kanban ─────────────────────────────────────────

  const { orders } = state;

  const pending   = orders.filter((o) => o.status === "PENDING");
  const preparing = orders.filter((o) => o.status === "ACCEPTED" || o.status === "PREPARING");
  const ready     = orders.filter((o) => o.status === "READY");

  return {
    ...state,
    pending,
    preparing,
    ready,
    refetch: fetchOrders,
  };
}
