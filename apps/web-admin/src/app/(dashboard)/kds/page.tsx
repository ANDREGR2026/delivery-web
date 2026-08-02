// apps/web-admin/src/app/(dashboard)/kds/page.tsx
"use client";

import { useCallback, useState } from "react";

import type { OrderStatus } from "@delivery/db";

import { KdsColumn }   from "@/components/KdsColumn";
import { KdsHeader }   from "@/components/KdsHeader";
import { KdsSkeleton } from "@/components/KdsSkeleton";
import { useLiveOrders, type LiveOrder } from "@/hooks/useLiveOrders";

// ─── Constante: storeId de la tienda activa ───────────────────────────────────
// TODO Fase 4: Obtener desde el contexto de sesión autenticada del STORE_OWNER.
// Por ahora se usa el ID del dato semilla de Barranca (migración SQL).
const ACTIVE_STORE_ID = "00000000-0000-0000-0000-000000000001";
const STORE_NAME      = "El Pollo de Barranca";

// ─── Columnas del Kanban ──────────────────────────────────────────────────────

const COLUMNS = [
  {
    key:          "pending" as const,
    title:        "Pendientes",
    accentColor:  "bg-amber-500",
    emptyMessage: "Sin pedidos nuevos",
  },
  {
    key:          "preparing" as const,
    title:        "Preparando",
    accentColor:  "bg-violet-500",
    emptyMessage: "Sin pedidos en cocina",
  },
  {
    key:          "ready" as const,
    title:        "Listos",
    accentColor:  "bg-emerald-500",
    emptyMessage: "Sin pedidos listos",
  },
] as const;

// ─── Página principal del KDS ─────────────────────────────────────────────────

export default function KdsPage() {
  const {
    orders,
    pending,
    preparing,
    ready,
    isLoading,
    error,
    refetch,
  } = useLiveOrders(ACTIVE_STORE_ID);

  // Estado de conexión: true cuando el canal WebSocket está suscrito
  // useLiveOrders gestiona la suscripción internamente; aquí asumimos
  // que si hay datos (o isLoading finalizó sin error) = conectado.
  const isConnected = !error;

  // Feedback optimista: permite actualizar la UI antes de que llegue
  // la confirmación de Realtime (evita sensación de lag)
  const [optimisticUpdates, setOptimisticUpdates] = useState<
    Record<string, OrderStatus>
  >({});

  const handleOptimisticUpdate = useCallback(
    (orderId: string, newStatus: OrderStatus) => {
      setOptimisticUpdates((prev) => ({ ...prev, [orderId]: newStatus }));
    },
    [],
  );

  // Aplicar actualizaciones optimistas a los pedidos
  const applyOptimistic = (orderList: LiveOrder[]): LiveOrder[] =>
    orderList
      .map((o) =>
        optimisticUpdates[o.id]
          ? { ...o, status: optimisticUpdates[o.id] }
          : o,
      )
      .filter((o) =>
        // Filtrar pedidos que ya salieron del KDS tras el update optimista
        ["PENDING", "ACCEPTED", "PREPARING", "READY"].includes(o.status as OrderStatus),
      );

  // Columnas con datos reales + optimismo aplicado
  const columnData = {
    pending:   applyOptimistic(pending),
    preparing: applyOptimistic(preparing),
    ready:     applyOptimistic(ready),
  };

  return (
    <div className="flex min-h-dvh flex-col">
      {/* ── Barra superior ── */}
      <KdsHeader
        storeName={STORE_NAME}
        totalOrders={orders.length}
        isConnected={isConnected}
        isLoading={isLoading}
        onRefresh={refetch}
      />

      {/* ── Contenido principal ── */}
      <div className="flex-1 p-6">
        <div className="mx-auto max-w-screen-2xl">

          {/* Estado: error de conexión */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-center gap-3 rounded-xl border border-red-600/30
                         bg-red-600/10 px-4 py-3 text-sm text-red-400"
            >
              <span className="shrink-0 text-lg">⚠️</span>
              <span>{error}</span>
              <button
                type="button"
                onClick={refetch}
                className="ml-auto rounded-lg bg-red-600/20 px-3 py-1 text-xs font-medium
                           hover:bg-red-600/30 transition-colors"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Estado: carga inicial */}
          {isLoading && orders.length === 0 ? (
            <KdsSkeleton />
          ) : (
            /* ── Grid Kanban 3 columnas ── */
            <div
              className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
              role="region"
              aria-label="Tablero KDS"
            >
              {COLUMNS.map((col) => (
                <KdsColumn
                  key={col.key}
                  title={col.title}
                  count={columnData[col.key].length}
                  orders={columnData[col.key]}
                  accentColor={col.accentColor}
                  emptyMessage={col.emptyMessage}
                  onStatusChange={handleOptimisticUpdate}
                />
              ))}
            </div>
          )}

          {/* Leyenda / ayuda rápida */}
          {!isLoading && orders.length === 0 && !error && (
            <div className="mt-16 flex flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1e1e28]">
                <span className="text-3xl">🍽️</span>
              </div>
              <h3 className="text-lg font-semibold text-zinc-400">
                Sin pedidos activos
              </h3>
              <p className="mt-2 max-w-sm text-sm text-zinc-600">
                Los pedidos aparecerán aquí automáticamente en tiempo real
                cuando los clientes realicen pedidos en tu tienda.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Footer con leyenda de estados ── */}
      <footer
        className="border-t border-white/5 bg-[#0f0f13]/80 px-6 py-3"
        aria-label="Leyenda de estados"
      >
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-4 text-xs text-zinc-600">
          <span className="font-medium text-zinc-500">Estados:</span>
          {[
            { dot: "bg-amber-500",   label: "Nuevo pedido"    },
            { dot: "bg-blue-500",    label: "Aceptado"        },
            { dot: "bg-violet-500",  label: "En preparación"  },
            { dot: "bg-emerald-500", label: "Listo"           },
            { dot: "bg-red-500",     label: "Urgente (+10min)"},
          ].map(({ dot, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className={`inline-block h-2 w-2 rounded-full ${dot}`} />
              {label}
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
