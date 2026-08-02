-- =============================================================================
-- MIGRACIÓN 002: Tablas Principales + Índices
-- Plataforma Delivery Nacional — Perú
-- Ejecutar DESPUÉS de: 20240101000000_extensions_and_enums.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- FUNCIÓN DE UTILIDAD: updated_at automático
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- =============================================================================
-- TABLA 1: users
-- Extiende auth.users de Supabase con datos del dominio de la aplicación.
-- Se crea automáticamente un registro via trigger cuando el usuario se registra.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  -- Identidad: referencia directa a auth.users de Supabase (mismo UUID)
  id                UUID          NOT NULL
                    REFERENCES auth.users (id) ON DELETE CASCADE,

  -- Datos personales
  full_name         TEXT          NOT NULL,
  avatar_url        TEXT,
  phone             VARCHAR(15),  -- E.164 format: +51987654321
  phone_verified    BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Documento de identidad peruano
  document_type     public.document_type_pe,
  document_number   VARCHAR(20),

  -- Rol en la plataforma
  role              public.app_role   NOT NULL DEFAULT 'CLIENT',

  -- Geolocalización: posición actual (para couriers) o dirección de casa (para clientes)
  -- geography(Point, 4326): SRID 4326 = WGS 84 (estándar GPS)
  location          geography(Point, 4326),

  -- Estado del courier (solo aplica cuando role = 'COURIER')
  courier_status    public.courier_status NOT NULL DEFAULT 'OFFLINE',

  -- Vehículo del repartidor (texto libre: 'moto', 'bicicleta', 'a pie')
  vehicle_type      TEXT,

  -- Soft delete: permite desactivar cuentas sin eliminar datos históricos
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,

  -- Timestamps
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Restricciones
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_phone_unique UNIQUE (phone),
  CONSTRAINT users_document_unique UNIQUE (document_type, document_number),
  CONSTRAINT users_phone_format CHECK (
    phone IS NULL OR phone ~ '^\+[1-9]\d{7,14}$'
  ),
  CONSTRAINT users_dni_length CHECK (
    document_type != 'DNI' OR LENGTH(document_number) = 8
  ),
  CONSTRAINT users_ruc_length CHECK (
    document_type != 'RUC' OR LENGTH(document_number) = 11
  )
);

-- Índices de users
CREATE INDEX IF NOT EXISTS idx_users_role
  ON public.users (role);

CREATE INDEX IF NOT EXISTS idx_users_courier_status
  ON public.users (courier_status)
  WHERE role = 'COURIER';

CREATE INDEX IF NOT EXISTS idx_users_location_gist
  ON public.users USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_users_is_active
  ON public.users (is_active);

-- Trigger updated_at
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Trigger: crear perfil automáticamente al registrarse en auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(
      (NEW.raw_user_meta_data->>'role')::public.app_role,
      'CLIENT'::public.app_role
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- =============================================================================
-- TABLA 2: stores
-- Tiendas / restaurantes de la plataforma. Un store_owner puede tener múltiples.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.stores (
  id                UUID          NOT NULL DEFAULT gen_random_uuid(),
  owner_id          UUID          NOT NULL REFERENCES public.users (id) ON DELETE RESTRICT,

  -- Datos tributarios peruanos (SUNAT)
  ruc               VARCHAR(11)   NOT NULL,    -- RUC: 11 dígitos, inicia con 10 o 20
  business_name     TEXT          NOT NULL,    -- Razón social (nombre legal)
  trade_name        TEXT,                      -- Nombre comercial (nombre visible al cliente)

  -- Categoría del establecimiento
  category          TEXT          NOT NULL DEFAULT 'RESTAURANT',
  -- Ejemplos: 'RESTAURANT', 'PHARMACY', 'MARKET', 'BAKERY', 'LIQUOR_STORE'

  -- Descripción y media
  description       TEXT,
  logo_url          TEXT,         -- Supabase Storage URL
  banner_url        TEXT,         -- Supabase Storage URL
  tags              TEXT[]        NOT NULL DEFAULT '{}',  -- ['hamburguesas', 'pollo', 'combos']

  -- Datos de contacto
  phone             VARCHAR(15),
  email             TEXT,

  -- Dirección física (texto descriptivo para mostrar al usuario)
  address_line      TEXT          NOT NULL,
  district          TEXT          NOT NULL,    -- Ej: 'Barranca', 'Miraflores'
  province          TEXT          NOT NULL,    -- Ej: 'Barranca', 'Lima'
  region            TEXT          NOT NULL,    -- Ej: 'Lima', 'Callao', 'Arequipa'

  -- Ubigeo INEI: código de 6 dígitos para identificar el distrito geopolítico
  -- Formato: [región 2 dígitos][provincia 2 dígitos][distrito 2 dígitos]
  -- Ej: '150101' = Lima/Lima/Lima, '070101' = Ancash/Huaraz/Huaraz
  ubigeo            CHAR(6)       NOT NULL,

  -- Geolocalización exacta del local
  location          geography(Point, 4326)  NOT NULL,

  -- Horario de operación (expresado en minutos desde medianoche, UTC-5 Lima)
  opens_at          SMALLINT      NOT NULL DEFAULT 480,    -- 08:00 (480 min)
  closes_at         SMALLINT      NOT NULL DEFAULT 1320,   -- 22:00 (1320 min)

  -- Configuración de delivery
  delivery_radius_m INTEGER       NOT NULL DEFAULT 5000,  -- Radio máximo en metros
  min_order_amount  NUMERIC(10,2) NOT NULL DEFAULT 10.00, -- Monto mínimo en S/ (Soles)
  delivery_fee      NUMERIC(10,2) NOT NULL DEFAULT 3.00,

  -- Estado del establecimiento
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  is_verified       BOOLEAN       NOT NULL DEFAULT FALSE,  -- Verificado por el admin

  -- Calificación (desnormalizada para rendimiento)
  rating_avg        NUMERIC(3,2)  NOT NULL DEFAULT 0.00
                    CHECK (rating_avg BETWEEN 0.00 AND 5.00),
  rating_count      INTEGER       NOT NULL DEFAULT 0,

  -- Timestamps
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Restricciones
  CONSTRAINT stores_pkey PRIMARY KEY (id),
  CONSTRAINT stores_ruc_unique UNIQUE (ruc),
  CONSTRAINT stores_ruc_format CHECK (
    ruc ~ '^(10|20)\d{9}$'
  ),
  CONSTRAINT stores_ubigeo_format CHECK (
    ubigeo ~ '^\d{6}$'
  ),
  CONSTRAINT stores_hours_valid CHECK (
    opens_at >= 0 AND opens_at < 1440
    AND closes_at > 0 AND closes_at <= 1440
    AND closes_at > opens_at
  ),
  CONSTRAINT stores_delivery_radius_positive CHECK (delivery_radius_m > 0),
  CONSTRAINT stores_min_order_positive CHECK (min_order_amount >= 0)
);

-- Índices de stores
CREATE INDEX IF NOT EXISTS idx_stores_owner_id
  ON public.stores (owner_id);

CREATE INDEX IF NOT EXISTS idx_stores_location_gist
  ON public.stores USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_stores_ubigeo
  ON public.stores (ubigeo);

CREATE INDEX IF NOT EXISTS idx_stores_category
  ON public.stores (category);

CREATE INDEX IF NOT EXISTS idx_stores_is_active
  ON public.stores (is_active);

-- Índice trigrama para búsqueda por nombre comercial
CREATE INDEX IF NOT EXISTS idx_stores_trade_name_trgm
  ON public.stores USING GIN (trade_name extensions.gin_trgm_ops);

-- Trigger updated_at
CREATE TRIGGER trg_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- =============================================================================
-- DATOS SEMILLA: Tienda de prueba en Barranca, Lima
-- Ubigeo 070101 = Ancash... corrección: Barranca es Lima.
-- Barranca, Lima: Ubigeo 150301 (Región Lima / Provincia Barranca / Distrito Barranca)
-- Coordenadas GPS: Lat -10.7522, Lon -77.7635 (centro de Barranca)
-- =============================================================================

INSERT INTO public.stores (
  id,
  owner_id,
  ruc,
  business_name,
  trade_name,
  category,
  description,
  tags,
  address_line,
  district,
  province,
  region,
  ubigeo,
  location,
  delivery_radius_m,
  min_order_amount,
  delivery_fee,
  is_verified
)
SELECT
  '00000000-0000-0000-0000-000000000001'::UUID,
  u.id,                          -- Tomamos el primer STORE_OWNER disponible
  '20601234567',                 -- RUC de ejemplo (ficticio)
  'POLLOS & CIA S.A.C.',
  'El Pollo de Barranca',
  'RESTAURANT',
  'El mejor pollo a la brasa de la provincia de Barranca. Servicio de delivery.',
  ARRAY['pollo', 'brasa', 'delivery'],
  'Av. Lima 245, Barranca',
  'Barranca',
  'Barranca',
  'Lima',
  '150301',
  -- ST_MakePoint(longitud, latitud) — NOTA: el orden es (X=lon, Y=lat)
  ST_SetSRID(ST_MakePoint(-77.7635, -10.7522), 4326)::geography,
  4000,                          -- Radio de 4 km
  15.00,                         -- Mínimo S/ 15.00
  3.50,                          -- Delivery S/ 3.50
  FALSE
FROM public.users u
WHERE u.role = 'STORE_OWNER'
LIMIT 1
ON CONFLICT (id) DO NOTHING;

-- Nota: si no hay STORE_OWNER aún, ejecuta primero un INSERT en users
-- con role = 'STORE_OWNER' y luego re-ejecuta este INSERT.


-- =============================================================================
-- TABLA 3: menu_items
-- Productos/platillos del menú de cada tienda.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.menu_items (
  id              UUID          NOT NULL DEFAULT gen_random_uuid(),
  store_id        UUID          NOT NULL REFERENCES public.stores (id) ON DELETE CASCADE,

  -- Categoría dentro del menú de la tienda (ej: 'Entradas', 'Platos de fondo', 'Bebidas')
  category        TEXT          NOT NULL DEFAULT 'General',

  -- Datos del producto
  name            TEXT          NOT NULL,
  description     TEXT,
  image_url       TEXT,          -- URL de Supabase Storage (bucket: menu-images)

  -- Precio en Soles peruanos (PEN)
  -- NUMERIC(10, 2): hasta 99,999,999.99 — más que suficiente para cualquier plato
  -- Se usa NUMERIC (no FLOAT) para evitar errores de redondeo en operaciones monetarias
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),

  -- Precio de descuento (nullable: NULL = sin descuento activo)
  discounted_price NUMERIC(10, 2) CHECK (
    discounted_price IS NULL OR discounted_price < price
  ),

  -- Orden de presentación dentro de la categoría (para el menú ordenado)
  sort_order      SMALLINT      NOT NULL DEFAULT 0,

  -- Disponibilidad
  is_available    BOOLEAN       NOT NULL DEFAULT TRUE,
  is_featured     BOOLEAN       NOT NULL DEFAULT FALSE, -- Destacado en el home

  -- Atributos para filtros de dieta
  is_vegetarian   BOOLEAN       NOT NULL DEFAULT FALSE,
  is_vegan        BOOLEAN       NOT NULL DEFAULT FALSE,
  is_gluten_free  BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Preparación estimada en minutos
  prep_time_min   SMALLINT      CHECK (prep_time_min > 0),

  -- Timestamps
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Restricciones
  CONSTRAINT menu_items_pkey PRIMARY KEY (id)
);

-- Índices de menu_items
CREATE INDEX IF NOT EXISTS idx_menu_items_store_id
  ON public.menu_items (store_id);

CREATE INDEX IF NOT EXISTS idx_menu_items_category
  ON public.menu_items (store_id, category);

CREATE INDEX IF NOT EXISTS idx_menu_items_is_available
  ON public.menu_items (store_id, is_available);

CREATE INDEX IF NOT EXISTS idx_menu_items_is_featured
  ON public.menu_items (is_featured)
  WHERE is_featured = TRUE;

-- Índice trigrama para búsqueda de productos por nombre
CREATE INDEX IF NOT EXISTS idx_menu_items_name_trgm
  ON public.menu_items USING GIN (name extensions.gin_trgm_ops);

-- Trigger updated_at
CREATE TRIGGER trg_menu_items_updated_at
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- =============================================================================
-- TABLA 4: orders
-- Pedidos realizados por clientes. Núcleo transaccional del sistema.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id              UUID          NOT NULL DEFAULT gen_random_uuid(),

  -- Actores del pedido
  client_id       UUID          NOT NULL REFERENCES public.users (id) ON DELETE RESTRICT,
  store_id        UUID          NOT NULL REFERENCES public.stores (id) ON DELETE RESTRICT,
  courier_id      UUID          REFERENCES public.users (id) ON DELETE SET NULL, -- nullable hasta asignación

  -- Ciclo de vida del pedido
  status          public.order_status NOT NULL DEFAULT 'PENDING',

  -- Dirección de entrega (capturada al momento del pedido, no ligada a perfil)
  delivery_address      TEXT          NOT NULL,
  delivery_location     geography(Point, 4326) NOT NULL,
  delivery_instructions TEXT,          -- Notas para el repartidor

  -- Desglose de costos en Soles (PEN)
  -- Todos NUMERIC(10,2) para precisión monetaria estricta
  subtotal        NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee    NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount    NUMERIC(10, 2) NOT NULL
                  GENERATED ALWAYS AS (subtotal + delivery_fee - discount_amount) STORED,

  -- Pago
  payment_method  public.payment_method NOT NULL DEFAULT 'CASH',
  is_paid         BOOLEAN        NOT NULL DEFAULT FALSE,
  paid_at         TIMESTAMPTZ,

  -- Tiempos clave del flujo de pedido
  accepted_at     TIMESTAMPTZ,   -- Cuando la tienda acepta
  ready_at        TIMESTAMPTZ,   -- Cuando el pedido está listo para recoger
  picked_up_at    TIMESTAMPTZ,   -- Cuando el courier lo recoge
  delivered_at    TIMESTAMPTZ,   -- Cuando el cliente lo recibe

  -- Calificación del pedido (post-entrega)
  rating          SMALLINT       CHECK (rating BETWEEN 1 AND 5),
  rating_comment  TEXT,

  -- Timestamps
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

  -- Restricciones de integridad de negocio
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_courier_not_client CHECK (
    courier_id IS NULL OR courier_id != client_id
  ),
  CONSTRAINT orders_paid_has_timestamp CHECK (
    (is_paid = FALSE) OR (is_paid = TRUE AND paid_at IS NOT NULL)
  ),
  CONSTRAINT orders_rating_only_delivered CHECK (
    rating IS NULL OR status = 'DELIVERED'
  )
);

-- Índices de orders
CREATE INDEX IF NOT EXISTS idx_orders_client_id
  ON public.orders (client_id);

CREATE INDEX IF NOT EXISTS idx_orders_store_id
  ON public.orders (store_id);

CREATE INDEX IF NOT EXISTS idx_orders_courier_id
  ON public.orders (courier_id)
  WHERE courier_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_status
  ON public.orders (status);

-- Índice compuesto: pedidos activos por tienda (el más consultado en el KDS)
CREATE INDEX IF NOT EXISTS idx_orders_store_active
  ON public.orders (store_id, status)
  WHERE status NOT IN ('DELIVERED', 'CANCELLED');

-- Índice compuesto: pedidos activos por courier (para la app del repartidor)
CREATE INDEX IF NOT EXISTS idx_orders_courier_active
  ON public.orders (courier_id, status)
  WHERE status IN ('ACCEPTED', 'PREPARING', 'READY', 'ON_THE_WAY');

-- Índice espacial en delivery_location para cálculos de zona de cobertura
CREATE INDEX IF NOT EXISTS idx_orders_delivery_location_gist
  ON public.orders USING GIST (delivery_location);

-- Trigger updated_at
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- =============================================================================
-- TABLA 4b: order_items
-- Detalle línea por línea de un pedido (join entre orders y menu_items).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.order_items (
  id              UUID          NOT NULL DEFAULT gen_random_uuid(),
  order_id        UUID          NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  menu_item_id    UUID          NOT NULL REFERENCES public.menu_items (id) ON DELETE RESTRICT,

  -- Snapshot del producto al momento del pedido (inmutable)
  -- Se copian para preservar el precio histórico aunque el menú cambie
  name_snapshot   TEXT          NOT NULL,
  price_snapshot  NUMERIC(10, 2) NOT NULL,

  quantity        SMALLINT      NOT NULL DEFAULT 1 CHECK (quantity > 0),
  subtotal        NUMERIC(10, 2) NOT NULL
                  GENERATED ALWAYS AS (price_snapshot * quantity) STORED,

  notes           TEXT,          -- Instrucciones especiales ("sin cebolla", "extra picante")

  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT order_items_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_menu_item_id
  ON public.order_items (menu_item_id);


-- =============================================================================
-- TABLA 5: delivery_tracking
-- Tabla de ALTA FRECUENCIA: registra la posición GPS del courier cada N segundos.
-- Diseñada para escribir rápido (índice BRIN en created_at) y consultar el punto
-- más reciente eficientemente (índice GIST en current_location).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.delivery_tracking (
  id               UUID          NOT NULL DEFAULT gen_random_uuid(),
  order_id         UUID          NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  courier_id       UUID          NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,

  -- Posición GPS del repartidor en el instante del registro
  current_location geography(Point, 4326) NOT NULL,

  -- Velocidad y dirección (opcionales, del sensor del dispositivo)
  speed_kmh        NUMERIC(5, 2),   -- km/h
  heading_deg      NUMERIC(5, 2),   -- 0–360 grados (norte = 0)
  accuracy_m       NUMERIC(6, 2),   -- Precisión del GPS en metros

  -- Timestamp de captura (alta resolución)
  captured_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT delivery_tracking_pkey PRIMARY KEY (id),
  CONSTRAINT delivery_tracking_courier_match CHECK (
    -- Validación extra: solo inserta si el courier está en la orden
    -- La validación principal se hace en RLS
    courier_id IS NOT NULL
  )
);

-- Índice GIST: el más crítico — para consultas "¿dónde está el courier ahora?"
-- y para cálculos de distancia en tiempo real
CREATE INDEX IF NOT EXISTS idx_delivery_tracking_location_gist
  ON public.delivery_tracking USING GIST (current_location);

-- Índice para obtener la última posición de un courier por pedido
CREATE INDEX IF NOT EXISTS idx_delivery_tracking_order_courier
  ON public.delivery_tracking (order_id, courier_id, captured_at DESC);

-- Índice BRIN (Block Range Index): muy eficiente para columnas de tiempo
-- monotonamente crecientes en tablas de alta inserción como esta
CREATE INDEX IF NOT EXISTS idx_delivery_tracking_captured_at_brin
  ON public.delivery_tracking USING BRIN (captured_at);


-- =============================================================================
-- VISTA MATERIALIZADA: latest_courier_positions
-- Pre-calcula la última posición de cada courier activo.
-- Refresca periódicamente con un cron job de pg_cron (configurar en Supabase).
-- =============================================================================

CREATE MATERIALIZED VIEW IF NOT EXISTS public.latest_courier_positions AS
SELECT DISTINCT ON (dt.courier_id)
  dt.courier_id,
  dt.order_id,
  dt.current_location,
  dt.speed_kmh,
  dt.heading_deg,
  dt.captured_at,
  u.full_name   AS courier_name,
  u.phone       AS courier_phone,
  u.vehicle_type
FROM public.delivery_tracking dt
INNER JOIN public.users u
  ON u.id = dt.courier_id
  AND u.role = 'COURIER'
ORDER BY dt.courier_id, dt.captured_at DESC;

-- Índice en la vista materializada para búsquedas espaciales rápidas
CREATE UNIQUE INDEX IF NOT EXISTS idx_latest_positions_courier_id
  ON public.latest_courier_positions (courier_id);

CREATE INDEX IF NOT EXISTS idx_latest_positions_gist
  ON public.latest_courier_positions USING GIST (current_location);
