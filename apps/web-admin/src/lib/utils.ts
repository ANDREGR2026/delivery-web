// apps/web-admin/src/lib/utils.ts
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combina clases de Tailwind de forma segura, resolviendo conflictos.
 * @example cn("px-2 py-1", isActive && "bg-brand-500", "text-white")
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formatea un número como moneda peruana (Soles PEN).
 * @example formatPEN(25.5) → "S/ 25.50"
 */
export function formatPEN(amount: number): string {
  return new Intl.NumberFormat("es-PE", {
    style:    "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Retorna el tiempo transcurrido desde una fecha ISO como string legible.
 * @example timeAgo("2024-01-01T10:00:00Z") → "5 min"
 */
export function timeAgo(isoDate: string): string {
  const diffMs      = Date.now() - new Date(isoDate).getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours   = Math.floor(diffMinutes / 60);

  if (diffSeconds < 60)  return `${diffSeconds}s`;
  if (diffMinutes < 60)  return `${diffMinutes} min`;
  return `${diffHours}h ${diffMinutes % 60}min`;
}

/**
 * Retorna si han pasado más de N minutos desde la fecha dada.
 * Útil para alertas visuales en el KDS (pedido urgente).
 */
export function isUrgent(isoDate: string, thresholdMinutes = 10): boolean {
  const diffMs      = Date.now() - new Date(isoDate).getTime();
  const diffMinutes = diffMs / 1000 / 60;
  return diffMinutes >= thresholdMinutes;
}
