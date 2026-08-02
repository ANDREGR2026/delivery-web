// apps/web-admin/src/app/(dashboard)/layout.tsx
import type { ReactNode } from "react";

/**
 * Layout compartido para todas las rutas del dashboard.
 * En una fase futura incluirá: Sidebar de navegación, notificaciones, etc.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#0f0f13]">
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
