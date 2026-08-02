// apps/web-admin/src/components/KdsColumn.tsx
import { cn } from "@/lib/utils";
import type { LiveOrder } from "@/hooks/useLiveOrders";
import type { OrderStatus } from "@delivery/db";
import { OrderCard } from "./OrderCard";

interface KdsColumnProps {
  title:           string;
  count:           number;
  orders:          LiveOrder[];
  accentColor:     string;   // clase de color Tailwind para el header
  emptyMessage:    string;
  onStatusChange?: (orderId: string, newStatus: OrderStatus) => void;
}

/**
 * Columna Kanban del KDS. Muestra un grupo de pedidos por estado.
 */
export function KdsColumn({
  title,
  count,
  orders,
  accentColor,
  emptyMessage,
  onStatusChange,
}: KdsColumnProps) {
  return (
    <section
      className="flex flex-col gap-4"
      aria-label={`Columna: ${title}`}
    >
      {/* Header de columna */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={cn("h-1 w-8 rounded-full", accentColor)} />
          <h2 className="text-sm font-semibold uppercase tracking-widest text-zinc-400">
            {title}
          </h2>
        </div>
        {/* Contador de pedidos */}
        <span
          className={cn(
            "flex h-6 min-w-6 items-center justify-center rounded-full",
            "px-2 text-xs font-bold text-white",
            count > 0 ? accentColor : "bg-zinc-700",
          )}
          aria-label={`${count} pedidos`}
        >
          {count}
        </span>
      </div>

      {/* Lista de tarjetas */}
      <div className="flex flex-col gap-4">
        {orders.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-xl border border-dashed
                       border-zinc-700/60 bg-[#16161d]/40 py-12 text-center"
          >
            <p className="text-sm font-medium text-zinc-600">{emptyMessage}</p>
            <p className="mt-1 text-xs text-zinc-700">Los pedidos aparecerán aquí</p>
          </div>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onStatusChange={onStatusChange}
            />
          ))
        )}
      </div>
    </section>
  );
}
