// packages/db/src/constants/order-status.ts
// Etiquetas en español para cada estado del pedido (para la UI)

import type { OrderStatus } from "../database.types";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING:    "Esperando confirmación",
  ACCEPTED:   "Confirmado por la tienda",
  PREPARING:  "En preparación",
  READY:      "Listo para recoger",
  ON_THE_WAY: "En camino",
  DELIVERED:  "Entregado",
  CANCELLED:  "Cancelado",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING:    "#f59e0b",
  ACCEPTED:   "#3b82f6",
  PREPARING:  "#8b5cf6",
  READY:      "#06b6d4",
  ON_THE_WAY: "#f97316",
  DELIVERED:  "#10b981",
  CANCELLED:  "#ef4444",
};

/** Transiciones válidas por actor */
export const VALID_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING:    ["ACCEPTED",   "CANCELLED"],
  ACCEPTED:   ["PREPARING",  "CANCELLED"],
  PREPARING:  ["READY"],
  READY:      ["ON_THE_WAY"],
  ON_THE_WAY: ["DELIVERED"],
};
