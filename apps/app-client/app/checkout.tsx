// apps/app-client/app/checkout.tsx
// =============================================================================
// Pantalla de confirmación de pedido y pago.
// Muestra el resumen del carrito, llama a la Edge Function de pago
// e inserta el pedido en la tabla `orders` de Supabase.
// =============================================================================

import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { router } from "expo-router";

import type { OrderInsert } from "@delivery/db";

import { supabase }        from "@/utils/supabase";
import { COLORS, formatPEN } from "@/theme/colors";
import {
  useCartStore,
  useCartItems,
  useCartTotal,
  type CartItem,
} from "@/store/useCartStore";

// ─── Métodos de pago disponibles ─────────────────────────────────────────────

const PAYMENT_METHODS = [
  { id: "YAPE",  label: "Yape",     emoji: "💜" },
  { id: "PLIN",  label: "Plin",     emoji: "💚" },
  { id: "CASH",  label: "Efectivo", emoji: "💵" },
  { id: "CARD_DEBIT", label: "Tarjeta", emoji: "💳" },
] as const;

type PaymentMethodId = typeof PAYMENT_METHODS[number]["id"];

// ─── Sub-componente: Fila de ítem del carrito ─────────────────────────────────

function CartItemRow({ item }: { item: CartItem }) {
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemQuantityBadge}>
        <Text style={styles.itemQuantityText}>{item.quantity}</Text>
      </View>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
        {item.notes ? (
          <Text style={styles.itemNotes} numberOfLines={1}>
            {item.notes}
          </Text>
        ) : null}
      </View>
      <Text style={styles.itemSubtotal}>
        {formatPEN(item.price * item.quantity)}
      </Text>
    </View>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function CheckoutScreen() {
  const items                = useCartItems();
  const total                = useCartTotal();
  const { storeId, storeName, clearCart } = useCartStore();

  const DELIVERY_FEE         = 3.50;  // TODO Fase 5: obtener desde stores.delivery_fee
  const grandTotal           = total + DELIVERY_FEE;

  const [selectedPayment, setSelectedPayment] = useState<PaymentMethodId>("YAPE");
  const [deliveryAddress,  setDeliveryAddress] = useState("");
  const [deliveryNote,     setDeliveryNote]    = useState("");
  const [isProcessing,     setIsProcessing]    = useState(false);

  // ─── Validaciones previas al pago ──────────────────────────────────────────

  function validate(): boolean {
    if (items.length === 0) {
      Alert.alert("Carrito vacío", "Agrega productos antes de continuar.");
      return false;
    }
    if (!deliveryAddress.trim()) {
      Alert.alert("Dirección requerida", "Por favor ingresa tu dirección de entrega.");
      return false;
    }
    if (!storeId) {
      Alert.alert("Error", "No hay tienda seleccionada.");
      return false;
    }
    return true;
  }

  // ─── Flujo de pago y creación de pedido ────────────────────────────────────

  async function handleConfirmOrder() {
    if (!validate()) return;
    setIsProcessing(true);

    try {
      // 1. Obtener usuario autenticado
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Usuario no autenticado");

      // 2. Llamar a la Edge Function de pago de Supabase
      //    La Edge Function valida el monto y procesa el pago con el proveedor
      //    (Yape API, Culqi para tarjetas, etc.)
      const { data: paymentResult, error: paymentError } =
        await supabase.functions.invoke<{ success: boolean; transactionId: string }>(
          "process-payment",
          {
            body: {
              amount:        grandTotal,
              currency:      "PEN",
              paymentMethod: selectedPayment,
              userId:        user.id,
              // Para Yape/Plin: se pasaría el token de pago del SDK nativo
              // token:       paymentToken,
            },
          },
        );

      if (paymentError) throw paymentError;
      if (!paymentResult?.success) {
        throw new Error("El pago no pudo procesarse. Intenta con otro método.");
      }

      // 3. Insertar el pedido en la tabla `orders`
      //    Coordenadas de entrega: en producción, usar geocoder sobre la dirección
      const DELIVERY_LAT = -10.7522;
      const DELIVERY_LNG = -77.7635;

      const orderInsert: Omit<OrderInsert, "total_amount"> = {
        client_id:             user.id,
        store_id:              storeId!,
        status:                "PENDING",
        delivery_address:      deliveryAddress.trim(),
        // Pasar el punto como string WKT — Supabase lo convierte a geography
        delivery_location:     `POINT(${DELIVERY_LNG} ${DELIVERY_LAT})` as unknown,
        delivery_instructions: deliveryNote.trim() || null,
        subtotal:              total,
        delivery_fee:          DELIVERY_FEE,
        discount_amount:       0,
        payment_method:        selectedPayment,
        is_paid:               true,
        paid_at:               new Date().toISOString(),
      };

      const { data: newOrder, error: orderError } = await supabase
        .from("orders")
        .insert(orderInsert)
        .select("id")
        .single();

      if (orderError) throw orderError;

      // 4. Insertar los order_items (batch insert)
      const orderItems = items.map((item) => ({
        order_id:       newOrder.id,
        menu_item_id:   item.menuItemId,
        name_snapshot:  item.name,
        price_snapshot: item.price,
        quantity:       item.quantity,
        notes:          item.notes || null,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(orderItems);

      if (itemsError) throw itemsError;

      // 5. Limpiar carrito y navegar al tracking
      clearCart();

      router.replace({
        pathname: "/tracking/[orderId]",
        params:   { orderId: newOrder.id },
      });

    } catch (err) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      Alert.alert("Error al procesar el pedido", message, [
        { text: "Entendido" },
      ]);
    } finally {
      setIsProcessing(false);
    }
  }

  // ── Renderizado ─────────────────────────────────────────────────────────────

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🛒</Text>
        <Text style={styles.emptyTitle}>Tu carrito está vacío</Text>
        <Pressable
          style={styles.goBackButton}
          onPress={() => router.back()}
        >
          <Text style={styles.goBackText}>Volver a la tienda</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Nombre de tienda */}
        <View style={styles.section}>
          <Text style={styles.storeLabel}>Pedido en</Text>
          <Text style={styles.storeName}>{storeName ?? "Restaurante"}</Text>
        </View>

        {/* Lista de ítems */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tu pedido</Text>
          <View style={styles.card}>
            {items.map((item) => (
              <CartItemRow key={item.menuItemId} item={item} />
            ))}
          </View>
        </View>

        {/* Dirección de entrega */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dirección de entrega</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Ej: Jr. Lima 123, Barranca"
            placeholderTextColor={COLORS.zinc[600]}
            value={deliveryAddress}
            onChangeText={setDeliveryAddress}
            multiline
            numberOfLines={2}
            accessibilityLabel="Dirección de entrega"
          />
          <TextInput
            style={[styles.textInput, styles.textInputSmall, { marginTop: 8 }]}
            placeholder="Nota para el repartidor (opcional)"
            placeholderTextColor={COLORS.zinc[600]}
            value={deliveryNote}
            onChangeText={setDeliveryNote}
            accessibilityLabel="Nota para el repartidor"
          />
        </View>

        {/* Método de pago */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Método de pago</Text>
          <View style={styles.paymentGrid}>
            {PAYMENT_METHODS.map((method) => (
              <Pressable
                key={method.id}
                style={[
                  styles.paymentOption,
                  selectedPayment === method.id && styles.paymentOptionSelected,
                ]}
                onPress={() => setSelectedPayment(method.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selectedPayment === method.id }}
                accessibilityLabel={`Pagar con ${method.label}`}
              >
                <Text style={styles.paymentEmoji}>{method.emoji}</Text>
                <Text
                  style={[
                    styles.paymentLabel,
                    selectedPayment === method.id && styles.paymentLabelSelected,
                  ]}
                >
                  {method.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Desglose de costos */}
        <View style={styles.section}>
          <View style={styles.card}>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Subtotal</Text>
              <Text style={styles.costValue}>{formatPEN(total)}</Text>
            </View>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Delivery</Text>
              <Text style={styles.costValue}>{formatPEN(DELIVERY_FEE)}</Text>
            </View>
            <View style={[styles.costRow, styles.costRowTotal]}>
              <Text style={styles.costTotalLabel}>Total a pagar</Text>
              <Text style={styles.costTotalValue}>{formatPEN(grandTotal)}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Botón de confirmación (sticky bottom) */}
      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [
            styles.confirmButton,
            pressed && styles.confirmButtonPressed,
            isProcessing && styles.confirmButtonDisabled,
          ]}
          onPress={() => void handleConfirmOrder()}
          disabled={isProcessing}
          accessibilityRole="button"
          accessibilityLabel={`Confirmar pedido por ${formatPEN(grandTotal)}`}
        >
          {isProcessing ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <>
              <Text style={styles.confirmButtonText}>
                Confirmar pedido
              </Text>
              <Text style={styles.confirmButtonAmount}>
                {formatPEN(grandTotal)}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: COLORS.surface[900] },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 120 },

  section:      { marginTop: 24 },
  sectionTitle: {
    fontSize:    15,
    fontWeight:  "700",
    color:       COLORS.zinc[300],
    marginBottom: 10,
    letterSpacing: 0.2,
  },
  storeLabel: { fontSize: 13, color: COLORS.zinc[500] },
  storeName: {
    fontSize:   22,
    fontWeight: "800",
    color:      COLORS.white,
    marginTop:  2,
  },

  card: {
    backgroundColor: COLORS.surface[800],
    borderRadius:    14,
    borderWidth:     1,
    borderColor:     COLORS.surface[600],
    overflow:        "hidden",
  },

  // Ítem del carrito
  itemRow: {
    flexDirection:  "row",
    alignItems:     "center",
    gap:            12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface[700],
  },
  itemQuantityBadge: {
    width:           28,
    height:          28,
    borderRadius:    8,
    backgroundColor: COLORS.brand[500],
    alignItems:      "center",
    justifyContent:  "center",
  },
  itemQuantityText: { color: COLORS.white, fontSize: 13, fontWeight: "800" },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: "600", color: COLORS.white },
  itemNotes: { fontSize: 12, color: COLORS.brand[300], marginTop: 2 },
  itemSubtotal: { fontSize: 14, fontWeight: "700", color: COLORS.zinc[200] },

  // Dirección
  textInput: {
    backgroundColor:   COLORS.surface[700],
    borderRadius:      12,
    borderWidth:       1,
    borderColor:       COLORS.surface[500],
    paddingHorizontal: 14,
    paddingVertical:   12,
    fontSize:          14,
    color:             COLORS.white,
    textAlignVertical: "top",
  },
  textInputSmall: { minHeight: 44 },

  // Métodos de pago
  paymentGrid: {
    flexDirection: "row",
    flexWrap:      "wrap",
    gap:           10,
  },
  paymentOption: {
    flex:            1,
    minWidth:        "45%",
    alignItems:      "center",
    gap:             6,
    paddingVertical: 14,
    borderRadius:    12,
    backgroundColor: COLORS.surface[800],
    borderWidth:     2,
    borderColor:     COLORS.surface[600],
  },
  paymentOptionSelected: {
    borderColor:     COLORS.brand[500],
    backgroundColor: `${COLORS.brand[500]}15`,
  },
  paymentEmoji:          { fontSize: 24 },
  paymentLabel:          { fontSize: 13, fontWeight: "600", color: COLORS.zinc[400] },
  paymentLabelSelected:  { color: COLORS.brand[400] },

  // Desglose de costos
  costRow: {
    flexDirection:  "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface[700],
  },
  costRowTotal: {
    borderBottomWidth: 0,
    paddingTop:        14,
  },
  costLabel:      { fontSize: 14, color: COLORS.zinc[400] },
  costValue:      { fontSize: 14, color: COLORS.zinc[200], fontWeight: "600" },
  costTotalLabel: { fontSize: 16, fontWeight: "800", color: COLORS.white },
  costTotalValue: { fontSize: 18, fontWeight: "800", color: COLORS.brand[400] },

  // Footer con botón de confirmar
  footer: {
    position:          "absolute",
    bottom:            0,
    left:              0,
    right:             0,
    paddingHorizontal: 16,
    paddingVertical:   16,
    paddingBottom:     32,
    backgroundColor:   COLORS.surface[900],
    borderTopWidth:    1,
    borderTopColor:    COLORS.surface[600],
  },
  confirmButton: {
    backgroundColor: COLORS.brand[500],
    borderRadius:    16,
    paddingVertical: 16,
    flexDirection:   "row",
    alignItems:      "center",
    justifyContent:  "space-between",
    paddingHorizontal: 20,
    shadowColor:     COLORS.brand[500],
    shadowOpacity:   0.5,
    shadowRadius:    16,
    shadowOffset:    { width: 0, height: 6 },
    elevation:       10,
  },
  confirmButtonPressed:  { opacity: 0.88, transform: [{ scale: 0.98 }] },
  confirmButtonDisabled: { opacity: 0.6 },
  confirmButtonText: {
    color:      COLORS.white,
    fontSize:   16,
    fontWeight: "700",
  },
  confirmButtonAmount: {
    color:      COLORS.white,
    fontSize:   18,
    fontWeight: "800",
  },

  // Carrito vacío
  emptyContainer: {
    flex:            1,
    alignItems:      "center",
    justifyContent:  "center",
    backgroundColor: COLORS.surface[900],
    gap:             16,
  },
  emptyEmoji: { fontSize: 56 },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: COLORS.zinc[300] },
  goBackButton: {
    backgroundColor:   COLORS.surface[700],
    paddingHorizontal: 24,
    paddingVertical:   12,
    borderRadius:      12,
    borderWidth:       1,
    borderColor:       COLORS.surface[500],
  },
  goBackText: { color: COLORS.white, fontWeight: "600" },
});
