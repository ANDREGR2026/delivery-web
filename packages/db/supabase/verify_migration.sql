-- =============================================================================
-- SCRIPT DE VERIFICACIÓN: Validar instalación de PostGIS y datos semilla
-- Ejecutar en Supabase SQL Editor después de correr todas las migraciones.
-- =============================================================================

-- 1. Verificar que PostGIS está instalado
SELECT
  extname     AS extension,
  extversion  AS version,
  nspname     AS schema
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
WHERE extname IN ('postgis', 'uuid-ossp', 'pg_trgm', 'unaccent')
ORDER BY extname;

-- Resultado esperado: 4 filas con postgis, uuid-ossp, pg_trgm, unaccent

-- 2. Verificar que los ENUMs existen
SELECT
  typname     AS enum_name,
  string_agg(enumlabel, ', ' ORDER BY enumsortorder) AS values
FROM pg_enum e
JOIN pg_type t ON t.oid = e.enumtypid
WHERE typname IN ('app_role', 'order_status', 'document_type_pe', 'payment_method', 'courier_status')
GROUP BY typname
ORDER BY typname;

-- 3. Verificar que las tablas existen con sus columnas geoespaciales
SELECT
  table_name,
  column_name,
  data_type,
  udt_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name IN ('location', 'current_location', 'delivery_location')
ORDER BY table_name, column_name;

-- Resultado esperado: filas en users, stores, orders, delivery_tracking

-- 4. Verificar índices GIST creados
SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexdef ILIKE '%USING gist%'
ORDER BY tablename;

-- 5. Verificar el dato semilla de Barranca
SELECT
  id,
  trade_name,
  ubigeo,
  district,
  province,
  -- Mostrar coordenadas del punto geoespacial
  ST_X(location::geometry)  AS longitud,   -- debería ser ~-77.7635
  ST_Y(location::geometry)  AS latitud,    -- debería ser ~-10.7522
  ST_AsText(location)       AS wkt_location
FROM public.stores
WHERE ubigeo = '150301';

-- 6. Test funcional: buscar tiendas cerca de Barranca centro
-- (simulando un cliente en el centro de Barranca)
SELECT * FROM public.find_nearby_stores(
  lat           => -10.7522,
  lng           => -77.7635,
  radius_meters => 5000
);

-- 7. Verificar RLS habilitado en todas las tablas
SELECT
  tablename,
  rowsecurity AS rls_enabled,
  forcerowsecurity AS rls_forced
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('users', 'stores', 'menu_items', 'orders', 'order_items', 'delivery_tracking')
ORDER BY tablename;

-- Todas deben mostrar rls_enabled = true, rls_forced = true

-- 8. Verificar políticas RLS creadas
SELECT
  tablename,
  policyname,
  cmd         AS operation,
  roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 9. Verificar funciones RPC disponibles
SELECT
  routine_name,
  routine_type,
  security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
  AND routine_name IN (
    'find_nearby_couriers',
    'find_nearby_stores',
    'get_order_eta',
    'update_courier_location',
    'refresh_latest_courier_positions',
    'get_my_role',
    'is_store_owner',
    'set_updated_at',
    'handle_new_user'
  )
ORDER BY routine_name;

-- ✅ Si todas las consultas retornan datos correctos, la Fase 2 está completa.
