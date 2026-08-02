// packages/db/src/index.ts
// =============================================================================
// @delivery/db — Punto de entrada principal
// Exporta el cliente de Supabase tipado y todos los tipos del schema.
// =============================================================================

// ─── Tipos del schema (generados por Supabase CLI) ───────────────────────────
export type { Database }              from "./database.types";
export type {
  // Enums
  AppRole,
  OrderStatus,
  DocumentTypePe,
  PaymentMethod,
  CourierStatus,
  // Row types
  User,
  Store,
  MenuItem,
  Order,
  OrderItem,
  DeliveryTracking,
  // Insert types
  UserInsert,
  StoreInsert,
  MenuItemInsert,
  OrderInsert,
  OrderItemInsert,
  TrackingInsert,
  // Update types
  UserUpdate,
  StoreUpdate,
  MenuItemUpdate,
  OrderUpdate,
  // Geospatial
  GeoPoint,
  LatLng,
  // Helper generics
  Tables,
  TablesInsert,
  TablesUpdate,
  Enums,
}                                     from "./database.types";

// ─── Cliente de Supabase tipado ──────────────────────────────────────────────
export { createServerClient }         from "./client/server";
export { createBrowserClient }        from "./client/browser";

// ─── Constantes de la base de datos ──────────────────────────────────────────
export { ORDER_STATUS_LABELS }        from "./constants/order-status";
export { UBIGEO_PROVINCES }           from "./constants/ubigeo";
