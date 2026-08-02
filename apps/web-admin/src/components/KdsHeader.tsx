// apps/web-admin/src/components/KdsHeader.tsx
"use client";

import { ChefHat, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface KdsHeaderProps {
  storeName:    string;
  totalOrders:  number;
  isConnected:  boolean;
  isLoading:    boolean;
  onRefresh:    () => void;
}

/**
 * Barra superior del KDS con estado de conexión Realtime y acciones globales.
 */
export function KdsHeader({
  storeName,
  totalOrders,
  isConnected,
  isLoading,
  onRefresh,
}: KdsHeaderProps) {
  const now = new Date().toLocaleTimeString("es-PE", {
    hour:   "2-digit",
    minute: "2-digit",
  });

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-[#0f0f13]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-6 py-4">

        {/* Marca + tienda */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/15">
            <ChefHat className="h-5 w-5 text-brand-400" />
          </div>
          <div>
            <p className="text-xs font-medium text-zinc-500">Kitchen Display System</p>
            <h1 className="text-sm font-bold text-white">{storeName}</h1>
          </div>
        </div>

        {/* Centro: métricas en vivo */}
        <div className="hidden items-center gap-6 md:flex">
          <Metric label="Pedidos activos" value={totalOrders} />
          <div className="h-8 w-px bg-white/5" />
          <Metric label="Hora actual (Lima)" value={now} mono />
        </div>

        {/* Derecha: estado de conexión + refetch */}
        <div className="flex items-center gap-3">
          {/* Indicador de conexión WebSocket */}
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium",
              isConnected
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-red-500/10 text-red-400",
            )}
            title={isConnected ? "Tiempo real activo" : "Sin conexión — reintentando..."}
          >
            {isConnected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isConnected ? "En vivo" : "Desconectado"}
            </span>
            {isConnected && (
              <span
                className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"
                aria-hidden="true"
              />
            )}
          </div>

          {/* Botón de refetch manual */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Recargar pedidos"
            className={cn(
              "flex items-center gap-2 rounded-lg border border-white/10",
              "bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300",
              "hover:bg-white/10 transition-colors",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
            />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </div>
    </header>
  );
}

// Pequeño subcomponente de métrica
function Metric({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-xs text-zinc-600">{label}</span>
      <span
        className={cn(
          "text-base font-bold text-white",
          mono && "font-mono tracking-wider",
        )}
      >
        {value}
      </span>
    </div>
  );
}
