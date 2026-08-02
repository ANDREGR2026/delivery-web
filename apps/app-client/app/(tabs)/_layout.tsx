// apps/app-client/app/(tabs)/_layout.tsx
import { Tabs } from "expo-router";
import { Platform, View, Text, StyleSheet } from "react-native";

import { COLORS } from "@/theme/colors";
import { useCartItemCount } from "@/store/useCartStore";

// Iconos SVG simples (emoji) para no añadir dependencias innecesarias
function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>
      {emoji}
    </Text>
  );
}

function CartTabIcon({ focused }: { focused: boolean }) {
  const count = useCartItemCount();
  return (
    <View style={styles.cartIconContainer}>
      <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>🛒</Text>
      {count > 0 && (
        <View style={styles.cartBadge}>
          <Text style={styles.cartBadgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      )}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor:  COLORS.surface[800],
          borderTopColor:   COLORS.surface[600],
          borderTopWidth:   1,
          paddingBottom:    Platform.OS === "ios" ? 20 : 8,
          paddingTop:       8,
          height:           Platform.OS === "ios" ? 82 : 60,
        },
        tabBarActiveTintColor:   COLORS.brand[500],
        tabBarInactiveTintColor: COLORS.zinc[500],
        tabBarLabelStyle: {
          fontSize:   11,
          fontWeight: "600",
          marginTop:  2,
        },
        headerStyle:      { backgroundColor: COLORS.surface[800] },
        headerTintColor:  COLORS.white,
        headerTitleStyle: { fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title:   "Inicio",
          tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" focused={focused} />,
          headerTitle: "🛵 Delivery Perú",
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title:   "Buscar",
          tabBarIcon: ({ focused }) => <TabIcon emoji="🔍" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title:   "Carrito",
          tabBarIcon: ({ focused }) => <CartTabIcon focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title:   "Mi cuenta",
          tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon:          { fontSize: 20 },
  tabIconFocused:   { transform: [{ scale: 1.1 }] },
  cartIconContainer: { position: "relative" },
  cartBadge: {
    position:        "absolute",
    top:             -4,
    right:           -8,
    backgroundColor: COLORS.brand[500],
    borderRadius:    10,
    minWidth:        18,
    height:          18,
    alignItems:      "center",
    justifyContent:  "center",
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color:      COLORS.white,
    fontSize:   10,
    fontWeight: "800",
  },
});
