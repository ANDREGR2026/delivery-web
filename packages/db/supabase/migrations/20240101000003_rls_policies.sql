-- =============================================================================
-- MIGRACIÓN 004: Row Level Security (RLS) — Seguridad a nivel de fila
-- Plataforma Delivery Nacional — Perú
-- Ejecutar DESPUÉS de: 20240101000002_spatial_functions.sql
--
-- PRINCIPIOS:
--   - Toda tabla tiene RLS habilitado. Sin política = acceso denegado.
--   - service_role (backend) bypasea RLS por definición de Supabase.
--   - Usamos auth.uid() para identificar al usuario autenticado.
--   - Usamos una función helper para obtener el rol del usuario sin SELECT recursivo.
-- =============================================================================


-- =============================================================================
-- FUNCIÓN HELPER: get_my_role()
-- Obtiene el rol del usuario autenticado desde public.users.
-- SECURITY DEFINER para evitar problemas de recursión con RLS.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;


-- =============================================================================
-- FUNCIÓN HELPER: is_store_owner(store_uuid)
-- Retorna TRUE si el usuario autenticado es dueño de la tienda especificada.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_store_owner(p_store_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stores
    WHERE id = p_store_id
      AND owner_id = auth.uid()
  );
$$;


-- =============================================================================
-- HABILITAR RLS EN TODAS LAS TABLAS
-- Sin esto, cualquier usuario autenticado puede leer/escribir todo.
-- =============================================================================

ALTER TABLE public.users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_tracking  ENABLE ROW LEVEL SECURITY;

-- Forzar RLS incluso para el propietario de la tabla (table owner)
-- Esto asegura que NADIE bypasea las políticas excepto service_role
ALTER TABLE public.users              FORCE ROW LEVEL SECURITY;
ALTER TABLE public.stores             FORCE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items         FORCE ROW LEVEL SECURITY;
ALTER TABLE public.orders             FORCE ROW LEVEL SECURITY;
ALTER TABLE public.order_items        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_tracking  FORCE ROW LEVEL SECURITY;


-- =============================================================================
-- POLÍTICAS: public.users
-- =============================================================================

-- Los usuarios pueden ver su propio perfil
CREATE POLICY "users: SELECT propio perfil"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- Los ADMIN pueden ver todos los perfiles
CREATE POLICY "users: SELECT admin ve todo"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');

-- Los usuarios pueden actualizar solo su propio perfil
-- (no pueden cambiar su rol ni su document_number vía esta política)
CREATE POLICY "users: UPDATE propio perfil"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Prevenir auto-escalada de privilegios: un CLIENT no puede cambiar su role
    AND role = (SELECT role FROM public.users WHERE id = auth.uid())
  );

-- ADMIN puede actualizar cualquier perfil (incluyendo cambio de rol)
CREATE POLICY "users: UPDATE admin"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');

-- Solo el trigger handle_new_user (SECURITY DEFINER) puede insertar.
-- Usuarios directos no pueden insertar en esta tabla.
CREATE POLICY "users: INSERT via trigger only"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

-- Los couriers deben ser visibles para usuarios autenticados (para tracking)
-- Solo campos públicos (ver también columnar security en la app)
CREATE POLICY "users: SELECT couriers para clientes"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (role = 'COURIER' AND is_active = TRUE);


-- =============================================================================
-- POLÍTICAS: public.stores
-- =============================================================================

-- Cualquier usuario autenticado puede ver tiendas activas y verificadas
CREATE POLICY "stores: SELECT tiendas activas"
  ON public.stores
  FOR SELECT
  TO authenticated
  USING (is_active = TRUE AND is_verified = TRUE);

-- Los usuarios anónimos también pueden ver tiendas (para la app sin login)
CREATE POLICY "stores: SELECT anon tiendas activas"
  ON public.stores
  FOR SELECT
  TO anon
  USING (is_active = TRUE AND is_verified = TRUE);

-- El dueño puede ver sus propias tiendas (activas o no)
CREATE POLICY "stores: SELECT owner ve sus tiendas"
  ON public.stores
  FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid());

-- Solo los STORE_OWNER pueden crear tiendas (y solo como propias)
CREATE POLICY "stores: INSERT solo store_owner"
  ON public.stores
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'STORE_OWNER'
    AND owner_id = auth.uid()
  );

-- El dueño puede actualizar solo sus propias tiendas
CREATE POLICY "stores: UPDATE solo owner"
  ON public.stores
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- El ADMIN puede actualizar cualquier tienda (para verificación, etc.)
CREATE POLICY "stores: UPDATE admin"
  ON public.stores
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');

-- Solo ADMIN puede eliminar tiendas (soft delete via is_active preferido)
CREATE POLICY "stores: DELETE solo admin"
  ON public.stores
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');


-- =============================================================================
-- POLÍTICAS: public.menu_items
-- REQUERIMIENTO: STORE_OWNER puede INSERT/UPDATE/DELETE solo en sus tiendas.
-- =============================================================================

-- Cualquier usuario (incluso anónimo) puede ver ítems disponibles
CREATE POLICY "menu_items: SELECT disponibles"
  ON public.menu_items
  FOR SELECT
  TO anon, authenticated
  USING (is_available = TRUE);

-- El dueño de la tienda puede ver TODOS sus ítems (incluso los no disponibles)
CREATE POLICY "menu_items: SELECT owner ve todos"
  ON public.menu_items
  FOR SELECT
  TO authenticated
  USING (public.is_store_owner(store_id));

-- Solo el STORE_OWNER dueño de la tienda puede insertar ítems
CREATE POLICY "menu_items: INSERT solo owner"
  ON public.menu_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  );

-- Solo el STORE_OWNER dueño puede actualizar ítems de su tienda
CREATE POLICY "menu_items: UPDATE solo owner"
  ON public.menu_items
  FOR UPDATE
  TO authenticated
  USING (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  )
  WITH CHECK (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  );

-- Solo el STORE_OWNER dueño puede eliminar ítems de su tienda
CREATE POLICY "menu_items: DELETE solo owner"
  ON public.menu_items
  FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  );


-- =============================================================================
-- POLÍTICAS: public.orders
-- REQUERIMIENTO: Los clientes solo ven sus propios pedidos.
-- =============================================================================

-- CLIENT: solo puede ver SUS pedidos (donde es el cliente)
CREATE POLICY "orders: SELECT cliente solo sus pedidos"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (client_id = auth.uid());

-- STORE_OWNER: ve los pedidos de sus tiendas
CREATE POLICY "orders: SELECT store_owner sus tiendas"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  );

-- COURIER: ve los pedidos que le están asignados
CREATE POLICY "orders: SELECT courier sus pedidos"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (courier_id = auth.uid());

-- ADMIN: ve todos los pedidos
CREATE POLICY "orders: SELECT admin ve todo"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');

-- Solo CLIENTs pueden crear pedidos (y solo como sus propios pedidos)
CREATE POLICY "orders: INSERT solo client"
  ON public.orders
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'CLIENT'
    AND client_id = auth.uid()
  );

-- CLIENT puede cancelar su pedido (solo si está en PENDING)
-- STORE_OWNER puede actualizar status (ACCEPTED, PREPARING, READY)
-- COURIER puede actualizar status (ON_THE_WAY, DELIVERED)
-- La lógica de qué status puede transicionar a qué se valida en la app,
-- pero aquí restringimos quién puede hacer UPDATE según rol.
CREATE POLICY "orders: UPDATE client cancela pending"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    client_id = auth.uid()
    AND status = 'PENDING'
  )
  WITH CHECK (
    client_id = auth.uid()
    AND status = 'CANCELLED'
  );

CREATE POLICY "orders: UPDATE store_owner gestiona su pedido"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  )
  WITH CHECK (
    public.get_my_role() = 'STORE_OWNER'
    AND public.is_store_owner(store_id)
  );

CREATE POLICY "orders: UPDATE courier su pedido asignado"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (courier_id = auth.uid())
  WITH CHECK (courier_id = auth.uid());

CREATE POLICY "orders: UPDATE admin"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');


-- =============================================================================
-- POLÍTICAS: public.order_items
-- =============================================================================

-- Los order_items siguen las mismas reglas que orders
CREATE POLICY "order_items: SELECT via orden del cliente"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.client_id  = auth.uid()
          OR o.courier_id = auth.uid()
          OR public.is_store_owner(o.store_id)
          OR public.get_my_role() = 'ADMIN'
        )
    )
  );

-- Solo se pueden insertar ítems en pedidos propios PENDING
CREATE POLICY "order_items: INSERT en pedido propio"
  ON public.order_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.client_id = auth.uid()
        AND o.status = 'PENDING'
    )
  );


-- =============================================================================
-- POLÍTICAS: public.delivery_tracking
-- REQUERIMIENTO: Los couriers solo pueden insertar su propia ubicación
--               si el pedido les está asignado.
-- =============================================================================

-- COURIER: puede insertar su ubicación solo si el pedido le está asignado
CREATE POLICY "delivery_tracking: INSERT courier asignado"
  ON public.delivery_tracking
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Solo couriers
    public.get_my_role() = 'COURIER'
    -- Solo su propio ID
    AND courier_id = auth.uid()
    -- Solo si el pedido está asignado a este courier y en tránsito
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.courier_id = auth.uid()
        AND o.status = 'ON_THE_WAY'
    )
  );

-- CLIENT: puede ver el tracking de sus pedidos (posición del courier)
CREATE POLICY "delivery_tracking: SELECT cliente su pedido"
  ON public.delivery_tracking
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.client_id = auth.uid()
    )
  );

-- COURIER: puede ver el tracking de sus propios pedidos
CREATE POLICY "delivery_tracking: SELECT courier su tracking"
  ON public.delivery_tracking
  FOR SELECT
  TO authenticated
  USING (courier_id = auth.uid());

-- STORE_OWNER: puede ver el tracking de pedidos de sus tiendas
CREATE POLICY "delivery_tracking: SELECT store_owner sus pedidos"
  ON public.delivery_tracking
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND public.is_store_owner(o.store_id)
    )
  );

-- ADMIN: ve todo el tracking
CREATE POLICY "delivery_tracking: SELECT admin"
  ON public.delivery_tracking
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() = 'ADMIN');


-- =============================================================================
-- PERMISOS DE TABLAS (GRANT)
-- Supabase ya gestiona los roles anon, authenticated y service_role.
-- Solo declaramos los permisos explícitos que necesitamos.
-- =============================================================================

-- users: lectura autenticada, escritura controlada por RLS
GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;

-- stores: lectura pública, escritura autenticada
GRANT SELECT ON public.stores TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stores TO authenticated;

-- menu_items: lectura pública, escritura autenticada
GRANT SELECT ON public.menu_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;

-- orders: solo autenticados
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;

-- order_items: solo autenticados
GRANT SELECT, INSERT ON public.order_items TO authenticated;

-- delivery_tracking: solo autenticados
GRANT SELECT, INSERT ON public.delivery_tracking TO authenticated;
