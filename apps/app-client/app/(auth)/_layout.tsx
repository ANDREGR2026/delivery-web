// apps/app-client/app/(auth)/_layout.tsx
import { Stack } from "expo-router";
import { COLORS } from "@/theme/colors";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown:  false,
        contentStyle: { backgroundColor: COLORS.surface[900] },
        animation:    "fade",
      }}
    />
  );
}
