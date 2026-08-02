-- =============================================================================
-- MIGRACIÓN 003: Funciones Espaciales (RPCs para Supabase)
-- Plataforma Delivery Nacional — Perú
-- Ejecutar DESPUÉS de: 20240101000001_tables_and_indexes.sql
-- =============================================================================


-- =============================================================================
-- FUNCIÓN 1: find_nearby_couriers
-- Encuentra repartidores disponibles dentro de un radio desde una tienda.
-- Uso desde el cliente: supabase.rpc('find_nearby_couriers', { store_id, radius_meters })
-- =============================================================================

CREATE OR REPLACE FUNCTION public.find_nearby_couriers(
  store_id      UUID,
  radius_meters FLOAT DEFAULT 3000.0  -- Radio en metros (default: 3 km)
)
RETURNS TABLE (
  courier_id      UUID,
  full_name       TEXT,
  phone           VARCHAR(15),
  vehicle_type    TEXT,
  distance_meters FLOAT,
  current_location geography
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_location geography;
BEGIN
  -- 1. Obtener la ubicación de la tienda
  SELECT s.location
  INTO   v_store_location
  FROM   public.stores s
  WHERE  s.id = store_id
    AND  s.is_active = TRUE;

  -- Si la tienda no existe o está inactiva, retornar vacío
  IF v_store_location IS NULL THEN
    RETURN;
  END IF;

  -- 2. Buscar couriers activos dentro del radio usando ST_DWithin
  --    ST_DWithin con geography usa distancia en metros directamente (no grados).
  --    Esto es más preciso para zonas urbanas peruanas (zona UTM 17S/18S).
  RETURN QUERY
  SELECT
    u.id                                          AS courier_id,
    u.full_name,
    u.phone,
    u.vehicle_type,
    ST_Distance(u.location, v_store_location)     AS distance_meters,
    u.location                                    AS current_location
  FROM public.users u
  WHERE
    u.role            = 'COURIER'
    AND u.courier_status  = 'AVAILABLE'
    AND u.is_active    = TRUE
    AND u.location    IS NOT NULL
    -- ST_DWithin es SARGABLE: usa el índice GIST de users.location
    AND ST_DWithin(u.location, v_store_location, radius_meters)
  ORDER BY
    distance_meters ASC;   -- Los más cercanos primero
END;
$$;

-- Permisos: solo service_role puede llamar (los clientes no deben ver posiciones de couriers)
REVOKE ALL ON FUNCTION public.find_nearby_couriers(UUID, FLOAT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.find_nearby_couriers(UUID, FLOAT) TO service_role;
GRANT  EXECUTE ON FUNCTION public.find_nearby_couriers(UUID, FLOAT) TO authenticated;


-- =============================================================================
-- FUNCIÓN 2: find_nearby_stores
-- Encuentra tiendas abiertas dentro de un radio desde la posición del cliente.
-- Uso: supabase.rpc('find_nearby_stores', { lat, lng, radius_meters, category })
-- =============================================================================

CREATE OR REPLACE FUNCTION public.find_nearby_stores(
  lat           FLOAT,               -- Latitud del cliente (ej: -10.7522)
  lng           FLOAT,               -- Longitud del cliente (ej: -77.7635)
  radius_meters FLOAT  DEFAULT 5000, -- Radio en metros (default: 5 km)
  p_category    TEXT   DEFAULT NULL  -- Filtro opcional por categoría
)
RETURNS TABLE (
  store_id        UUID,
  trade_name      TEXT,
  category        TEXT,
  address_line    TEXT,
  district        TEXT,
  logo_url        TEXT,
  delivery_fee    NUMERIC,
  min_order_amount NUMERIC,
  rating_avg      NUMERIC,
  rating_count    INTEGER,
  distance_meters FLOAT,
  is_open_now     BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_location geography;
  v_current_minute  INTEGER;
BEGIN
  -- Construir punto geográfico del cliente
  v_client_location := ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;

  -- Minuto actual en zona horaria de Lima (UTC-5)
  v_current_minute := EXTRACT(HOUR FROM NOW() AT TIME ZONE 'America/Lima') * 60
                    + EXTRACT(MINUTE FROM NOW() AT TIME ZONE 'America/Lima');

  RETURN QUERY
  SELECT
    s.id                                              AS store_id,
    COALESCE(s.trade_name, s.business_name)           AS trade_name,
    s.category,
    s.address_line,
    s.district,
    s.logo_url,
    s.delivery_fee,
    s.min_order_amount,
    s.rating_avg,
    s.rating_count,
    ST_Distance(s.location, v_client_location)        AS distance_meters,
    (v_current_minute BETWEEN s.opens_at AND s.closes_at) AS is_open_now
  FROM public.stores s
  WHERE
    s.is_active  = TRUE
    AND s.is_verified = TRUE
    AND ST_DWithin(s.location, v_client_location, radius_meters)
    -- La distancia del cliente debe estar dentro del radio de delivery de la tienda
    AND ST_Distance(s.location, v_client_location) <= s.delivery_radius_m
    AND (p_category IS NULL OR s.category = p_category)
  ORDER BY
    distance_meters ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.find_nearby_stores(FLOAT, FLOAT, FLOAT, TEXT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.find_nearby_stores(FLOAT, FLOAT, FLOAT, TEXT) TO anon;
GRANT  EXECUTE ON FUNCTION public.find_nearby_stores(FLOAT, FLOAT, FLOAT, TEXT) TO authenticated;


-- =============================================================================
-- FUNCIÓN 3: get_order_eta
-- Calcula el ETA estimado de entrega basándose en la distancia real tienda→cliente.
-- Usa la velocidad promedio configurada (moto: 30 km/h en zonas peruanas).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_order_eta(
  p_order_id    UUID,
  avg_speed_kmh FLOAT DEFAULT 30.0  -- Velocidad promedio del courier en km/h
)
RETURNS TABLE (
  distance_km     FLOAT,
  eta_minutes     INTEGER,
  estimated_at    TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_loc     geography;
  v_delivery_loc  geography;
  v_distance_km   FLOAT;
  v_eta_min       INTEGER;
BEGIN
  SELECT s.location, o.delivery_location
  INTO   v_store_loc, v_delivery_loc
  FROM   public.orders o
  INNER JOIN public.stores s ON s.id = o.store_id
  WHERE  o.id = p_order_id;

  IF v_store_loc IS NULL THEN
    RETURN;
  END IF;

  -- Distancia en km entre tienda y punto de entrega
  v_distance_km := ST_Distance(v_store_loc, v_delivery_loc) / 1000.0;

  -- ETA: distancia / velocidad * 60 minutos + 5 min buffer de entrega
  v_eta_min := CEIL((v_distance_km / avg_speed_kmh) * 60) + 5;

  RETURN QUERY
  SELECT
    v_distance_km                    AS distance_km,
    v_eta_min                        AS eta_minutes,
    NOW() + (v_eta_min || ' minutes')::INTERVAL AS estimated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.get_order_eta(UUID, FLOAT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_order_eta(UUID, FLOAT) TO authenticated;


-- =============================================================================
-- FUNCIÓN 4: refresh_latest_courier_positions (para pg_cron)
-- Refresca la vista materializada de posiciones de couriers.
-- Programar en Supabase Dashboard > Database > Cron Jobs:
--   Cron: "*/10 * * * * *"  (cada 10 segundos)
--   Command: SELECT public.refresh_latest_courier_positions();
-- =============================================================================

CREATE OR REPLACE FUNCTION public.refresh_latest_courier_positions()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.latest_courier_positions;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_latest_courier_positions() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.refresh_latest_courier_positions() TO service_role;


-- =============================================================================
-- FUNCIÓN 5: update_courier_location (RPC principal del app-courier)
-- Actualiza la posición del courier en users y registra en delivery_tracking.
-- Atómica: ambas operaciones en una sola transacción.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.update_courier_location(
  p_order_id    UUID,
  p_lat         FLOAT,
  p_lng         FLOAT,
  p_speed_kmh   FLOAT DEFAULT NULL,
  p_heading_deg FLOAT DEFAULT NULL,
  p_accuracy_m  FLOAT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_courier_id  UUID;
  v_new_location geography;
BEGIN
  -- El courier autenticado es auth.uid()
  v_courier_id  := auth.uid();
  v_new_location := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;

  -- Verificar que el pedido le pertenece al courier
  IF NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE id = p_order_id
      AND courier_id = v_courier_id
      AND status = 'ON_THE_WAY'
  ) THEN
    RAISE EXCEPTION 'Pedido no válido o no asignado al courier actual'
      USING ERRCODE = 'P0001';
  END IF;

  -- 1. Actualizar posición en perfil del courier
  UPDATE public.users
  SET
    location       = v_new_location,
    courier_status = 'BUSY'
  WHERE id = v_courier_id;

  -- 2. Insertar registro en delivery_tracking (historial completo)
  INSERT INTO public.delivery_tracking (
    order_id, courier_id, current_location,
    speed_kmh, heading_deg, accuracy_m, captured_at
  ) VALUES (
    p_order_id, v_courier_id, v_new_location,
    p_speed_kmh, p_heading_deg, p_accuracy_m, NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_courier_location(UUID, FLOAT, FLOAT, FLOAT, FLOAT, FLOAT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.update_courier_location(UUID, FLOAT, FLOAT, FLOAT, FLOAT, FLOAT) TO authenticated;
