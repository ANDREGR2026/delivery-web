// apps/web-admin/src/app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

const inter = Inter({
  subsets:  ["latin"],
  variable: "--font-sans",
  display:  "swap",
});

export const metadata: Metadata = {
  title: {
    default:  "Delivery Admin — Panel de Gestión",
    template: "%s | Delivery Admin",
  },
  description:
    "Panel de administración y cocina para la plataforma de delivery. " +
    "Gestiona pedidos, restaurantes y repartidores en tiempo real.",
  robots: { index: false, follow: false }, // Panel privado — no indexar
};

export const viewport: Viewport = {
  themeColor:  "#f97316",
  colorScheme: "dark",
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <body className="bg-[#0f0f13] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
