// apps/app-client/src/store/useCartStore.ts
// =============================================================================
// Zustand store global para el carrito de compras.
// Incluye validación de tienda única para evitar mezclar pedidos.
// =============================================================================

import { create } from "zustand";

import type { MenuItem } from "@delivery/db";

// ─── Tipos ────────────────────────────────────────────────────────────────────

/** Un ítem dentro del carrito: snapshot del producto + cantidad + notas */
export interface CartItem {
  /** ID del menu_item en Supabase */
  menuItemId:    string;
  /** Nombre del producto (snapshot al agregar) */
  name:          string;
  /** Precio unitario en Soles (PEN) */
  price:         number;
  /** URL de imagen del producto */
  imageUrl:      string | null;
  /** Cantidad de unidades */
  quantity:      number;
  /** Instrucciones especiales del cliente ("sin cebolla", "extra salsa") */
  notes:         string;
}

/** Estado completo del store */
interface CartState {
  /** Ítems actualmente en el carrito */
  items:    CartItem[];
  /**
   * ID de la tienda a la que pertenece el carrito actual.
   * NULL = carrito vacío. Si el usuario intenta agregar un ítem
   * de otra tienda, se muestra un prompt de confirmación.
   */
  storeId:  string | null;
  /** Nombre de la tienda actual (para mostrar en la UI) */
  storeName: string | null;
}

/** Acciones del store */
interface CartActions {
  /**
   * Agrega un ítem al carrito.
   * Si el carrito tiene ítems de otra tienda, lanza un error
   * para que la UI muestre un Alert de confirmación.
   *
   * @throws `STORE_MISMATCH` si el item es de otra tienda
   */
  addItem: (
    item:      Pick<MenuItem, "id" | "name" | "price" | "image_url">,
    storeId:   string,
    storeName: string,
    notes?:    string,
  ) => void;

  /** Decrementa la cantidad de un ítem. Si llega a 0, lo elimina. */
  removeItem: (menuItemId: string) => void;

  /** Incrementa la cantidad de un ítem existente */
  incrementItem: (menuItemId: string) => void;

  /** Actualiza las notas de un ítem */
  updateNotes: (menuItemId: string, notes: string) => void;

  /** Vacía el carrito completamente */
  clearCart: () => void;

  /** Retorna el total en Soles (suma de price × quantity de todos los ítems) */
  getTotal: () => number;

  /** Retorna el número total de unidades en el carrito */
  getItemCount: () => number;

  /** Retorna la cantidad de un ítem específico (0 si no está en el carrito) */
  getItemQuantity: (menuItemId: string) => number;
}

type CartStore = CartState & CartActions;

// ─── Error personalizado para mezcla de tiendas ──────────────────────────────

export class StoreMismatchError extends Error {
  constructor(
    public readonly currentStoreName: string,
    public readonly newStoreName:     string,
  ) {
    super("STORE_MISMATCH");
    this.name = "StoreMismatchError";
  }
}

// ─── Store de Zustand ─────────────────────────────────────────────────────────

export const useCartStore = create<CartStore>((set, get) => ({
  // ── Estado inicial ──────────────────────────────────────────────────────────
  items:     [],
  storeId:   null,
  storeName: null,

  // ── addItem ─────────────────────────────────────────────────────────────────
  addItem: (item, storeId, storeName, notes = "") => {
    const { storeId: currentStoreId, storeName: currentStoreName, items } = get();

    // Validar que no se mezclen tiendas
    if (currentStoreId !== null && currentStoreId !== storeId) {
      throw new StoreMismatchError(currentStoreName ?? "otra tienda", storeName);
    }

    const existingIndex = items.findIndex((i) => i.menuItemId === item.id);

    if (existingIndex >= 0) {
      // El ítem ya existe: incrementar cantidad
      const updatedItems = items.map((cartItem, idx) =>
        idx === existingIndex
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem,
      );
      set({ items: updatedItems });
    } else {
      // Nuevo ítem: agregar al carrito
      const newCartItem: CartItem = {
        menuItemId: item.id,
        name:       item.name,
        price:      Number(item.price),
        imageUrl:   item.image_url,
        quantity:   1,
        notes,
      };
      set({
        items:     [...items, newCartItem],
        storeId,
        storeName,
      });
    }
  },

  // ── removeItem ──────────────────────────────────────────────────────────────
  removeItem: (menuItemId) => {
    const { items } = get();
    const updated = items
      .map((item) =>
        item.menuItemId === menuItemId
          ? { ...item, quantity: item.quantity - 1 }
          : item,
      )
      .filter((item) => item.quantity > 0);

    set({
      items:     updated,
      storeId:   updated.length === 0 ? null : get().storeId,
      storeName: updated.length === 0 ? null : get().storeName,
    });
  },

  // ── incrementItem ───────────────────────────────────────────────────────────
  incrementItem: (menuItemId) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.menuItemId === menuItemId
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
    }));
  },

  // ── updateNotes ─────────────────────────────────────────────────────────────
  updateNotes: (menuItemId, notes) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.menuItemId === menuItemId ? { ...item, notes } : item,
      ),
    }));
  },

  // ── clearCart ───────────────────────────────────────────────────────────────
  clearCart: () => set({ items: [], storeId: null, storeName: null }),

  // ── getTotal ────────────────────────────────────────────────────────────────
  getTotal: () =>
    get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),

  // ── getItemCount ────────────────────────────────────────────────────────────
  getItemCount: () =>
    get().items.reduce((sum, item) => sum + item.quantity, 0),

  // ── getItemQuantity ─────────────────────────────────────────────────────────
  getItemQuantity: (menuItemId) =>
    get().items.find((item) => item.menuItemId === menuItemId)?.quantity ?? 0,
}));

// ─── Selectores memoizados (para uso en componentes) ─────────────────────────

/** Hook: retorna solo los ítems del carrito */
export const useCartItems     = () => useCartStore((s) => s.items);
/** Hook: retorna el total formateado en PEN */
export const useCartTotal     = () => useCartStore((s) => s.getTotal());
/** Hook: retorna el número de unidades en el carrito */
export const useCartItemCount = () => useCartStore((s) => s.getItemCount());
/** Hook: retorna si el carrito está vacío */
export const useIsCartEmpty   = () => useCartStore((s) => s.items.length === 0);
