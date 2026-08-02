-- =============================================================================
-- MIGRACIÓN 001: Extensiones y Tipos Base (ENUMs)
-- Plataforma Delivery Nacional — Perú
-- Ejecutar en: Supabase SQL Editor
-- PostgreSQL 15+ compatible
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONES
-- -----------------------------------------------------------------------------

-- PostGIS: soporte para tipos y funciones geoespaciales (geography, ST_DWithin, etc.)
CREATE EXTENSION IF NOT EXISTS postgis
  WITH SCHEMA extensions;

-- uuid-ossp: generación de UUIDs v4 (ya viene habilitado en Supabase por defecto,
--             pero lo declaramos explícitamente para entornos locales)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp"
  WITH SCHEMA extensions;

-- pg_trgm: índices trigrama para búsquedas de texto parcial en nombres de tiendas/productos
CREATE EXTENSION IF NOT EXISTS pg_trgm
  WITH SCHEMA extensions;

-- unaccent: normalización de texto para búsquedas sin tildes (útil para nombres peruanos)
CREATE EXTENSION IF NOT EXISTS unaccent
  WITH SCHEMA extensions;


-- -----------------------------------------------------------------------------
-- 2. TIPOS ENUMERADOS (ENUMs)
-- Los ENUMs se crean en el esquema público para ser accesibles por RLS y funciones.
-- -----------------------------------------------------------------------------

-- Roles de usuario en la plataforma
CREATE TYPE public.app_role AS ENUM (
  'ADMIN',        -- Administrador de la plataforma (acceso total)
  'STORE_OWNER',  -- Dueño/operador de tienda o restaurante
  'COURIER',      -- Repartidor
  'CLIENT'        -- Usuario/cliente final
);

-- Estados del ciclo de vida de un pedido
CREATE TYPE public.order_status AS ENUM (
  'PENDING',     -- Creado, esperando aceptación de la tienda
  'ACCEPTED',    -- Aceptado por la tienda
  'PREPARING',   -- En preparación en la cocina/tienda
  'READY',       -- Listo para ser recogido por el repartidor
  'ON_THE_WAY',  -- Repartidor ha recogido el pedido y va en camino
  'DELIVERED',   -- Entregado exitosamente al cliente
  'CANCELLED'    -- Cancelado (por cliente, tienda o sistema)
);

-- Tipos de documento de identidad válidos en Perú
-- Fuente: SUNAT / RENIEC
CREATE TYPE public.document_type_pe AS ENUM (
  'DNI',       -- Documento Nacional de Identidad (8 dígitos)
  'CE',        -- Carnet de Extranjería
  'PASSPORT',  -- Pasaporte
  'RUC'        -- Registro Único de Contribuyentes (11 dígitos, SUNAT)
);

-- Métodos de pago aceptados
CREATE TYPE public.payment_method AS ENUM (
  'CASH',          -- Efectivo
  'YAPE',          -- Yape (Perú - BCP)
  'PLIN',          -- Plin (Perú - Interbank/BBVA/Scotiabank)
  'CARD_CREDIT',   -- Tarjeta de crédito
  'CARD_DEBIT'     -- Tarjeta de débito
);

-- Estado de disponibilidad del repartidor
CREATE TYPE public.courier_status AS ENUM (
  'AVAILABLE',    -- Disponible para recibir pedidos
  'BUSY',         -- Con pedido activo en curso
  'OFFLINE'       -- Desconectado / no activo
);
