// apps/app-client/src/theme/colors.ts
// =============================================================================
// Design tokens de color para la app del cliente.
// Espejo del sistema de tokens de @delivery/ui, adaptado para React Native
// (StyleSheet no soporta variables CSS).
// =============================================================================

export const COLORS = {
  brand: {
    50:  "#fff7ed",
    100: "#ffedd5",
    200: "#fed7aa",
    300: "#fdba74",
    400: "#fb923c",
    500: "#f97316",  // Naranja principal — delivery
    600: "#ea6c0a",
    700: "#c2540a",
    800: "#9a3c08",
    900: "#7c3007",
  },

  surface: {
    900: "#0f0f13",
    800: "#16161d",
    700: "#1e1e28",
    600: "#27273a",
    500: "#32324a",
  },

  zinc: {
    50:  "#fafafa",
    100: "#f4f4f5",
    200: "#e4e4e7",
    300: "#d4d4d8",
    400: "#a1a1aa",
    500: "#71717a",
    600: "#52525b",
    700: "#3f3f46",
    800: "#27272a",
    900: "#18181b",
    950: "#09090b",
  },

  status: {
    pending:   "#f59e0b",
    preparing: "#8b5cf6",
    ready:     "#10b981",
    onTheWay:  "#f97316",
    delivered: "#10b981",
    cancelled: "#ef4444",
  },

  semantic: {
    success: "#10b981",
    warning: "#f59e0b",
    error:   "#ef4444",
    info:    "#3b82f6",
  },

  white: "#ffffff",
  black: "#000000",
  transparent: "transparent",
} as const;

/** Gradiente de marca: naranja Delivery */
export const BRAND_GRADIENT = ["#f97316", "#ea6c0a"] as const;

/** Formatea un número como S/ XX.XX (Soles peruanos) */
export function formatPEN(amount: number): string {
  return `S/ ${amount.toFixed(2)}`;
}
