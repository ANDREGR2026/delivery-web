// apps/web-admin/src/app/actions/orders.ts
"use server";

import { revalidatePath } from "next/cache";

import type { OrderStatus } from "@delivery/db";

import { createServerClient } from "@/utils/supabase/server";

// ─── Tipos de retorno ────────────────────────────────────────────────────────

interface ActionResult {
  success: boolean;
  error?:  string;
}

// ─── Mapa de transiciones válidas por rol (validación server-side) ────────────
// El front tampoco permite botones inválidos, pero el servidor es la fuente de verdad.

const VALID_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING:    ["ACCEPTED", "CANCELLED"],
  ACCEPTED:   ["PREPARING", "CANCELLED"],
  PREPARING:  ["READY"],
  READY:      ["ON_THE_WAY", "CANCELLED"],
  ON_THE_WAY: ["DELIVERED"],
};

/**
 * Server Action: Actualiza el estado de un pedido de forma segura desde el servidor.
 *
 * Valida:
 *  1. Que la transición de estado sea válida para el flujo de negocio.
 *  2. Que el usuario autenticado sea STORE_OWNER o ADMIN (vía RLS).
 *  3. Que el pedido le pertenezca al usuario (RLS en Supabase).
 *
 * @param orderId   UUID del pedido a actualizar
 * @param newStatus Nuevo estado destino
 */
export async function updateOrderStatus(
  orderId:   string,
  newStatus: OrderStatus,
): Promise<ActionResult> {
  try {
    const supabase = await createServerClient();

    // ── 1. Obtener el estado actual del pedido ──────────────────────────────
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("id, status, store_id")
      .eq("id", orderId)
      .single();

    if (fetchError ?? !order) {
      return {
        success: false,
        error:   "Pedido no encontrado o sin permisos de acceso.",
      };
    }

    const currentStatus = order.status as OrderStatus;

    // ── 2. Validar transición de estado ─────────────────────────────────────
    const allowedNext = VALID_TRANSITIONS[currentStatus];
    if (!allowedNext?.includes(newStatus)) {
      return {
        success: false,
        error:   `Transición inválida: ${currentStatus} → ${newStatus}. ` +
                 `Estados permitidos: ${allowedNext?.join(", ") ?? "ninguno"}.`,
      };
    }

    // ── 3. Preparar campos de timestamp según el nuevo estado ───────────────
    const timestampFields: Partial<{
      accepted_at:  string;
      ready_at:     string;
      picked_up_at: string;
      delivered_at: string;
    }> = {};

    const now = new Date().toISOString();

    if (newStatus === "ACCEPTED")   timestampFields.accepted_at  = now;
    if (newStatus === "READY")      timestampFields.ready_at     = now;
    if (newStatus === "ON_THE_WAY") timestampFields.picked_up_at = now;
    if (newStatus === "DELIVERED")  timestampFields.delivered_at = now;

    // ── 4. Ejecutar el UPDATE (RLS en Supabase valida permisos) ─────────────
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        status: newStatus,
        ...timestampFields,
      })
      .eq("id", orderId);

    if (updateError) {
      // RLS violation → código 42501 en PostgreSQL
      if (updateError.code === "42501") {
        return {
          success: false,
          error:   "Sin permisos para actualizar este pedido.",
        };
      }
      return {
        success: false,
        error:   `Error al actualizar: ${updateError.message}`,
      };
    }

    // ── 5. Invalidar caché de Next.js para el dashboard ─────────────────────
    revalidatePath("/kds");
    revalidatePath(`/orders/${orderId}`);

    return { success: true };

  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido del servidor.";
    console.error("[updateOrderStatus] Error:", message);
    return { success: false, error: message };
  }
}

/**
 * Server Action: Asigna un repartidor a un pedido.
 * Usada cuando el STORE_OWNER selecciona manualmente un courier.
 */
export async function assignCourier(
  orderId:   string,
  courierId: string,
): Promise<ActionResult> {
  try {
    const supabase = await createServerClient();

    const { error } = await supabase
      .from("orders")
      .update({ courier_id: courierId })
      .eq("id", orderId)
      .eq("status", "READY"); // Solo asignar cuando está listo para recoger

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/kds");
    return { success: true };

  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return { success: false, error: message };
  }
}
