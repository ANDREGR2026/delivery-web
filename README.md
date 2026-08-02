# Delivery Platform — Monorepo

> Plataforma de delivery de nivel empresarial para operación nacional en Perú.
> Stack: **Turborepo** · **pnpm Workspaces** · **TypeScript Estricto** · **Next.js 15** · **Expo 52**

---

## Estructura del Monorepo

```
delivery-platform/
├── apps/
│   ├── web-admin/          # Panel web para restaurantes y administración (Next.js 15)
│   ├── app-client/         # App móvil para usuarios/clientes (Expo 52 / RN 0.76)
│   └── app-courier/        # App móvil para repartidores (Expo 52 / RN 0.76)
│
├── packages/
│   ├── db/                 # Capa de base de datos — Prisma + Supabase (Fase 2)
│   ├── ui/                 # Design system y componentes compartidos
│   ├── typescript-config/  # Configs base de tsconfig.json
│   └── eslint-config/      # Reglas ESLint compartidas
│
├── turbo.json              # Pipeline de Turborepo
├── package.json            # Root package con scripts globales
├── pnpm-workspace.yaml     # Definición de workspaces
├── .prettierrc             # Formato de código
├── .npmrc                  # Config de pnpm (hoist para RN/Expo)
└── .nvmrc                  # Node.js 20 LTS
```

---

## Comandos de Desarrollo

| Comando | Descripción |
|---|---|
| `pnpm dev` | Levanta todos los devservers en paralelo |
| `pnpm dev:web` | Solo `web-admin` en puerto 3000 |
| `pnpm dev:client` | Solo `app-client` con Expo |
| `pnpm dev:courier` | Solo `app-courier` con Expo |
| `pnpm build` | Build completo (respeta dependencias con `^build`) |
| `pnpm lint` | Lint en todos los workspaces |
| `pnpm type-check` | Verificación de tipos en todos los workspaces |
| `pnpm format` | Formatea todos los archivos con Prettier |
| `pnpm clean` | Limpia `node_modules` y artefactos de build |

## Filtrado de Turbo (Ejemplos)

```bash
# Build solo de un paquete
pnpm turbo run build --filter=@delivery/web-admin

# Lint solo de paquetes que cambiaron vs main
pnpm turbo run lint --filter=[main]

# Build de una app y todas sus dependencias internas
pnpm turbo run build --filter=@delivery/app-client...
```

---

## Convención de Nombres de Paquetes

Todos los paquetes usan el scope `@delivery/`:

| Paquete | Nombre npm |
|---|---|
| `apps/web-admin` | `@delivery/web-admin` |
| `apps/app-client` | `@delivery/app-client` |
| `apps/app-courier` | `@delivery/app-courier` |
| `packages/db` | `@delivery/db` |
| `packages/ui` | `@delivery/ui` |
| `packages/typescript-config` | `@delivery/typescript-config` |
| `packages/eslint-config` | `@delivery/eslint-config` |

---

## Roadmap de Fases

- [x] **Fase 1** — Arquitectura del Monorepo y configuraciones base
- [ ] **Fase 2** — Modelado de Base de Datos (Prisma schema + Supabase + PostGIS)
- [ ] **Fase 3** — API Layer (tRPC o API Routes de Next.js + WebSockets para tiempo real)
- [ ] **Fase 4** — Autenticación y Autorización (Supabase Auth + RLS)
- [ ] **Fase 5** — Geolocalización en tiempo real (courier tracking)
- [ ] **Fase 6** — Pagos (Stripe / Culqi para Perú)
- [ ] **Fase 7** — Notificaciones Push (Expo Notifications + FCM)
- [ ] **Fase 8** — CI/CD y Despliegue (GitHub Actions + Vercel + EAS)
