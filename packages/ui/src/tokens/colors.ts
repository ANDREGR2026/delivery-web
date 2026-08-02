// packages/ui/src/tokens/colors.ts
// ─────────────────────────────────────────────────────────────────────────────
// Paleta de colores centralizada — Delivery Platform
// Todos los colores del sistema deben referenciar estas constantes.
// ─────────────────────────────────────────────────────────────────────────────

export const colors = {
  // ─── Marca Principal ────────────────────────────────────────────────
  brand: {
    50:  "#fff7ed",
    100: "#ffedd5",
    200: "#fed7aa",
    300: "#fdba74",
    400: "#fb923c",
    500: "#f97316", // Primario — naranja delivery
    600: "#ea6c0a",
    700: "#c2540a",
    800: "#9a3c08",
    900: "#7c3007",
    950: "#431407",
  },

  // ─── Neutros ────────────────────────────────────────────────────────
  neutral: {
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

  // ─── Semánticos ─────────────────────────────────────────────────────
  success: {
    light: "#d1fae5",
    main:  "#10b981",
    dark:  "#065f46",
  },
  warning: {
    light: "#fef3c7",
    main:  "#f59e0b",
    dark:  "#92400e",
  },
  error: {
    light: "#fee2e2",
    main:  "#ef4444",
    dark:  "#991b1b",
  },
  info: {
    light: "#dbeafe",
    main:  "#3b82f6",
    dark:  "#1e3a8a",
  },

  // ─── Auxiliares específicos de delivery ─────────────────────────────
  status: {
    pending:    "#f59e0b", // Esperando confirmación
    confirmed:  "#3b82f6", // Confirmado por restaurante
    preparing:  "#8b5cf6", // En preparación
    onTheWay:   "#f97316", // En camino
    delivered:  "#10b981", // Entregado
    cancelled:  "#ef4444", // Cancelado
  },
} as const;

export type Colors = typeof colors;
