// apps/web-admin/src/components/OrderCard.tsx
"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Loader2,
  Package,
  XCircle,
} from "lucide-react";
import { useTransition } from "react";

import type { OrderStatus } from "@delivery/db";

import { updateOrderStatus } from "@/app/actions/orders";
import { cn, formatPEN, isUrgent, timeAgo } from "@/lib/utils";
import type { LiveOrder } from "@/hooks/useLiveOrders";

// ─── Configuración visual por estado ─────────────────────────────────────────

interface StatusConfig {
  label:       string;
  borderColor: string;
  badgeBg:     string;
  badgeText:   string;
  icon:        React.ComponentType<{ className?: string }>;
}

const STATUS_CONFIG: Record<OrderStatus, StatusConfig> = {
  PENDING: {
    label:       "Nuevo pedido",
    borderColor: "border-amber-500/60",
    badgeBg:     "bg-amber-500/15",
    badgeText:   "text-amber-400",
    icon:        Clock,
  },
  ACCEPTED: {
    label:       "Aceptado",
    borderColor: "border-blue-500/60",
    badgeBg:     "bg-blue-500/15",
    badgeText:   "text-blue-400",
    icon:        CheckCircle2,
  },
  PREPARING: {
    label:       "Preparando",
    borderColor: "border-violet-500/60",
    badgeBg:     "bg-violet-500/15",
    badgeText:   "text-violet-400",
    icon:        ChefHat,
  },
  READY: {
    label:       "Listo",
    borderColor: "border-emerald-500/60",
    badgeBg:     "bg-emerald-500/15",
    badgeText:   "text-emerald-400",
    icon:        Package,
  },
  ON_THE_WAY: {
    label:       "En camino",
    borderColor: "border-orange-500/60",
    badgeBg:     "bg-orange-500/15",
    badgeText:   "text-orange-400",
    icon:        Package,
  },
  DELIVERED: {
    label:       "Entregado",
    borderColor: "border-zinc-600/60",
    badgeBg:     "bg-zinc-700/40",
    badgeText:   "text-zinc-400",
    icon:        CheckCircle2,
  },
  CANCELLED: {
    label:       "Cancelado",
    borderColor: "border-red-600/60",
    badgeBg:     "bg-red-600/15",
    badgeText:   "text-red-400",
    icon:        XCircle,
  },
};

// ─── Botón de acción por estado ───────────────────────────────────────────────

interface ActionButton {
  label:     string;
  nextStatus: OrderStatus;
  className: string;
}

const ACTION_BUTTON: Partial<Record<OrderStatus, ActionButton>> = {
  PENDING: {
    label:      "Aceptar pedido",
    nextStatus: "ACCEPTED",
    className:  "bg-blue-600 hover:bg-blue-500 text-white",
  },
  ACCEPTED: {
    label:      "Comenzar preparación",
    nextStatus: "PREPARING",
    className:  "bg-violet-600 hover:bg-violet-500 text-white",
  },
  PREPARING: {
    label:      "Marcar como listo",
    nextStatus: "READY",
    className:  "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  READY: {
    label:      "Listo para recoger ✓",
    nextStatus: "ON_THE_WAY",
    className:  "bg-emerald-700/40 text-emerald-300 border border-emerald-600/50 cursor-default",
  },
};

// ─── Etiqueta de método de pago ───────────────────────────────────────────────

const PAYMENT_LABELS: Record<string, string> = {
  CASH:        "Efectivo",
  YAPE:        "Yape",
  PLIN:        "Plin",
  CARD_CREDIT: "Tarjeta crédito",
  CARD_DEBIT:  "Tarjeta débito",
};

// ─── Props del componente ─────────────────────────────────────────────────────

interface OrderCardProps {
  order: LiveOrder;
  /** Callback opcional para feedback optimista en el padre */
  onStatusChange?: (orderId: string, newStatus: OrderStatus) => void;
}

// ─── Componente principal ─────────────────────────────────────────────────────

export function OrderCard({ order, onStatusChange }: OrderCardProps) {
  const [isPending, startTransition] = useTransition();

  const status    = order.status as OrderStatus;
  const config    = STATUS_CONFIG[status];
  const action    = ACTION_BUTTON[status];
  const StatusIcon = config.icon;
  const urgent    = isUrgent(order.created_at, 10);

  // Número de orden: últimos 6 caracteres del UUID (legible para el cocinero)
  const orderRef = order.id.slice(-6).toUpperCase();

  function handleAction() {
    if (!action) return;

    const nextStatus = action.nextStatus;

    startTransition(async () => {
      onStatusChange?.(order.id, nextStatus); // feedback optimista

      const result = await updateOrderStatus(order.id, nextStatus);

      if (!result.success) {
        // Revertir feedback optimista si falla
        onStatusChange?.(order.id, status);
        console.error("[OrderCard] Error al actualizar estado:", result.error);
      }
    });
  }

  return (
    <article
      className={cn(
        // Layout base de la tarjeta
        "relative flex flex-col rounded-xl border bg-[#16161d]",
        "transition-all duration-300 ease-out",
        "animate-slide-in",
        // Borde coloreado según estado
        config.borderColor,
        // Pulso de urgencia si el pedido lleva más de 10 min
        urgent && status === "PENDING" && "animate-pulse-ring",
      )}
      aria-label={`Pedido #${orderRef}`}
    >
      {/* ── Indicador de urgencia ── */}
      {urgent && status === "PENDING" && (
        <div className="absolute -top-2 -right-2 z-10 flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white shadow-lg">
          <AlertTriangle className="h-3 w-3" />
          URGENTE
        </div>
      )}

      {/* ── Encabezado ── */}
      <header className="flex items-start justify-between gap-3 border-b border-white/5 p-4">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs font-medium tracking-wider text-zinc-500">
            PEDIDO
          </span>
          <span className="text-xl font-bold text-white">
            #{orderRef}
          </span>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {/* Badge de estado */}
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1",
              "text-xs font-semibold",
              config.badgeBg,
              config.badgeText,
            )}
          >
            <StatusIcon className="h-3 w-3" />
            {config.label}
          </span>

          {/* Tiempo transcurrido */}
          <span
            className={cn(
              "flex items-center gap-1 text-xs",
              urgent ? "font-semibold text-red-400" : "text-zinc-500",
            )}
          >
            <Clock className="h-3 w-3" />
            {timeAgo(order.created_at)}
          </span>
        </div>
      </header>

      {/* ── Lista de ítems ── */}
      <div className="flex-1 space-y-2 p-4">
        {order.order_items.length === 0 ? (
          <p className="text-center text-xs text-zinc-600 italic">
            Cargando ítems…
          </p>
        ) : (
          <ul className="space-y-2" role="list">
            {order.order_items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-2"
              >
                {/* Cantidad + nombre */}
                <div className="flex min-w-0 items-start gap-2">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md
                               bg-[#1e1e28] text-xs font-bold text-white"
                    aria-label={`Cantidad: ${item.quantity}`}
                  >
                    {item.quantity}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {item.name_snapshot}
                    </p>
                    {item.notes && (
                      <p className="mt-0.5 text-xs text-amber-400/80 italic">
                        ↳ {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Subtotal del ítem */}
                <span className="shrink-0 text-xs font-medium text-zinc-400">
                  {formatPEN(Number(item.subtotal))}
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Instrucciones de entrega */}
        {order.delivery_instructions && (
          <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5">
            <p className="text-xs font-medium text-amber-400">
              📝 Nota del cliente:
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              {order.delivery_instructions}
            </p>
          </div>
        )}
      </div>

      {/* ── Footer: totales + pago + acción ── */}
      <footer className="flex flex-col gap-3 border-t border-white/5 p-4">
        {/* Desglose de costos */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-zinc-500">
            <span>Subtotal</span>
            <span>{formatPEN(Number(order.subtotal))}</span>
          </div>
          {Number(order.delivery_fee) > 0 && (
            <div className="flex justify-between text-xs text-zinc-500">
              <span>Delivery</span>
              <span>{formatPEN(Number(order.delivery_fee))}</span>
            </div>
          )}
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-xs text-emerald-400">
              <span>Descuento</span>
              <span>- {formatPEN(Number(order.discount_amount))}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-white/5 pt-1 text-sm font-bold text-white">
            <span>Total</span>
            <span>{formatPEN(Number(order.total_amount))}</span>
          </div>
        </div>

        {/* Método de pago */}
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <CreditCard className="h-3.5 w-3.5" />
          <span>{PAYMENT_LABELS[order.payment_method] ?? order.payment_method}</span>
          {order.is_paid && (
            <span className="ml-auto rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-400">
              Pagado
            </span>
          )}
        </div>

        {/* Botón de acción principal */}
        {action && (
          <button
            type="button"
            onClick={handleAction}
            disabled={isPending || status === "READY"}
            aria-label={action.label}
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5",
              "text-sm font-semibold",
              "transition-all duration-150 active:scale-95",
              "disabled:cursor-not-allowed disabled:opacity-60",
              action.className,
            )}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Actualizando…
              </>
            ) : (
              action.label
            )}
          </button>
        )}

        {/* Botón de cancelar (solo en PENDING) */}
        {status === "PENDING" && (
          <button
            type="button"
            onClick={() => {
              startTransition(async () => {
                await updateOrderStatus(order.id, "CANCELLED");
              });
            }}
            disabled={isPending}
            aria-label="Rechazar pedido"
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2",
              "text-xs font-medium text-red-400",
              "border border-red-600/30 bg-red-600/10",
              "hover:bg-red-600/20 transition-colors",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            <XCircle className="h-3.5 w-3.5" />
            Rechazar pedido
          </button>
        )}
      </footer>
    </article>
  );
}
