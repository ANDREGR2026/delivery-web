// packages/db/src/database.types.ts
// =============================================================================
// TIPOS DE BASE DE DATOS — Generados automáticamente con Supabase CLI
//
// COMANDO DE REGENERACIÓN (ejecutar tras cada migración):
//   npx supabase gen types typescript \
//     --project-id "TU_PROJECT_ID" \
//     --schema public \
//     > packages/db/src/database.types.ts
//
// O con la CLI instalada globalmente:
//   supabase gen types typescript \
//     --project-id "TU_PROJECT_ID" \
//     > packages/db/src/database.types.ts
//
// O añadir al package.json de @delivery/db:
//   "db:types": "supabase gen types typescript --project-id $SUPABASE_PROJECT_ID > src/database.types.ts"
//
// NOTA: Este archivo es la versión inicial creada manualmente siguiendo
// el esquema de las migraciones SQL. Una vez conectado al proyecto de
// Supabase, regenerar con el comando de arriba para mantenerlo sincronizado.
// =============================================================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// =============================================================================
// TIPOS ENUM (mapean los ENUMs de PostgreSQL)
// =============================================================================

export type AppRole       = "ADMIN" | "STORE_OWNER" | "COURIER" | "CLIENT";
export type OrderStatus   = "PENDING" | "ACCEPTED" | "PREPARING" | "READY" | "ON_THE_WAY" | "DELIVERED" | "CANCELLED";
export type DocumentTypePe = "DNI" | "CE" | "PASSPORT" | "RUC";
export type PaymentMethod = "CASH" | "YAPE" | "PLIN" | "CARD_CREDIT" | "CARD_DEBIT";
export type CourierStatus = "AVAILABLE" | "BUSY" | "OFFLINE";

// =============================================================================
// INTERFAZ PRINCIPAL: Database
// Estructura que sigue el contrato de @supabase/supabase-js v2
// Uso: createClient<Database>(url, key)
// =============================================================================

export interface Database {
  public: {
    Tables: {

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: users
      // ───────────────────────────────────────────────────────────────────────
      users: {
        Row: {
          id:               string;
          full_name:        string;
          avatar_url:       string | null;
          phone:            string | null;
          phone_verified:   boolean;
          document_type:    DocumentTypePe | null;
          document_number:  string | null;
          role:             AppRole;
          location:         unknown | null;  // geography(Point,4326) — usar PostGIS helpers
          courier_status:   CourierStatus;
          vehicle_type:     string | null;
          is_active:        boolean;
          created_at:       string;
          updated_at:       string;
        };
        Insert: {
          id:               string;         // Debe coincidir con auth.users.id
          full_name:        string;
          avatar_url?:      string | null;
          phone?:           string | null;
          phone_verified?:  boolean;
          document_type?:   DocumentTypePe | null;
          document_number?: string | null;
          role?:            AppRole;
          location?:        unknown | null;
          courier_status?:  CourierStatus;
          vehicle_type?:    string | null;
          is_active?:       boolean;
          created_at?:      string;
          updated_at?:      string;
        };
        Update: {
          id?:              string;
          full_name?:       string;
          avatar_url?:      string | null;
          phone?:           string | null;
          phone_verified?:  boolean;
          document_type?:   DocumentTypePe | null;
          document_number?: string | null;
          role?:            AppRole;
          location?:        unknown | null;
          courier_status?:  CourierStatus;
          vehicle_type?:    string | null;
          is_active?:       boolean;
          updated_at?:      string;
        };
        Relationships: [
          {
            foreignKeyName: "users_id_fkey";
            columns:        ["id"];
            isOneToOne:     true;
            referencedRelation: "users";
            referencedColumns:  ["id"];
          }
        ];
      };

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: stores
      // ───────────────────────────────────────────────────────────────────────
      stores: {
        Row: {
          id:                 string;
          owner_id:           string;
          ruc:                string;
          business_name:      string;
          trade_name:         string | null;
          category:           string;
          description:        string | null;
          logo_url:           string | null;
          banner_url:         string | null;
          tags:               string[];
          phone:              string | null;
          email:              string | null;
          address_line:       string;
          district:           string;
          province:           string;
          region:             string;
          ubigeo:             string;
          location:           unknown;       // geography(Point,4326)
          opens_at:           number;        // minutos desde medianoche
          closes_at:          number;        // minutos desde medianoche
          delivery_radius_m:  number;
          min_order_amount:   number;
          delivery_fee:       number;
          is_active:          boolean;
          is_verified:        boolean;
          rating_avg:         number;
          rating_count:       number;
          created_at:         string;
          updated_at:         string;
        };
        Insert: {
          id?:                string;
          owner_id:           string;
          ruc:                string;
          business_name:      string;
          trade_name?:        string | null;
          category?:          string;
          description?:       string | null;
          logo_url?:          string | null;
          banner_url?:        string | null;
          tags?:              string[];
          phone?:             string | null;
          email?:             string | null;
          address_line:       string;
          district:           string;
          province:           string;
          region:             string;
          ubigeo:             string;
          location:           unknown;
          opens_at?:          number;
          closes_at?:         number;
          delivery_radius_m?: number;
          min_order_amount?:  number;
          delivery_fee?:      number;
          is_active?:         boolean;
          is_verified?:       boolean;
          rating_avg?:        number;
          rating_count?:      number;
          created_at?:        string;
          updated_at?:        string;
        };
        Update: {
          id?:                string;
          owner_id?:          string;
          ruc?:               string;
          business_name?:     string;
          trade_name?:        string | null;
          category?:          string;
          description?:       string | null;
          logo_url?:          string | null;
          banner_url?:        string | null;
          tags?:              string[];
          phone?:             string | null;
          email?:             string | null;
          address_line?:      string;
          district?:          string;
          province?:          string;
          region?:            string;
          ubigeo?:            string;
          location?:          unknown;
          opens_at?:          number;
          closes_at?:         number;
          delivery_radius_m?: number;
          min_order_amount?:  number;
          delivery_fee?:      number;
          is_active?:         boolean;
          is_verified?:       boolean;
          rating_avg?:        number;
          rating_count?:      number;
          updated_at?:        string;
        };
        Relationships: [
          {
            foreignKeyName: "stores_owner_id_fkey";
            columns:        ["owner_id"];
            isOneToOne:     false;
            referencedRelation: "users";
            referencedColumns:  ["id"];
          }
        ];
      };

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: menu_items
      // ───────────────────────────────────────────────────────────────────────
      menu_items: {
        Row: {
          id:               string;
          store_id:         string;
          category:         string;
          name:             string;
          description:      string | null;
          image_url:        string | null;
          price:            number;
          discounted_price: number | null;
          sort_order:       number;
          is_available:     boolean;
          is_featured:      boolean;
          is_vegetarian:    boolean;
          is_vegan:         boolean;
          is_gluten_free:   boolean;
          prep_time_min:    number | null;
          created_at:       string;
          updated_at:       string;
        };
        Insert: {
          id?:              string;
          store_id:         string;
          category?:        string;
          name:             string;
          description?:     string | null;
          image_url?:       string | null;
          price:            number;
          discounted_price?: number | null;
          sort_order?:      number;
          is_available?:    boolean;
          is_featured?:     boolean;
          is_vegetarian?:   boolean;
          is_vegan?:        boolean;
          is_gluten_free?:  boolean;
          prep_time_min?:   number | null;
          created_at?:      string;
          updated_at?:      string;
        };
        Update: {
          id?:              string;
          store_id?:        string;
          category?:        string;
          name?:            string;
          description?:     string | null;
          image_url?:       string | null;
          price?:           number;
          discounted_price?: number | null;
          sort_order?:      number;
          is_available?:    boolean;
          is_featured?:     boolean;
          is_vegetarian?:   boolean;
          is_vegan?:        boolean;
          is_gluten_free?:  boolean;
          prep_time_min?:   number | null;
          updated_at?:      string;
        };
        Relationships: [
          {
            foreignKeyName: "menu_items_store_id_fkey";
            columns:        ["store_id"];
            isOneToOne:     false;
            referencedRelation: "stores";
            referencedColumns:  ["id"];
          }
        ];
      };

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: orders
      // ───────────────────────────────────────────────────────────────────────
      orders: {
        Row: {
          id:                     string;
          client_id:              string;
          store_id:               string;
          courier_id:             string | null;
          status:                 OrderStatus;
          delivery_address:       string;
          delivery_location:      unknown;  // geography(Point,4326)
          delivery_instructions:  string | null;
          subtotal:               number;
          delivery_fee:           number;
          discount_amount:        number;
          total_amount:           number;   // GENERATED ALWAYS AS — no se puede escribir
          payment_method:         PaymentMethod;
          is_paid:                boolean;
          paid_at:                string | null;
          accepted_at:            string | null;
          ready_at:               string | null;
          picked_up_at:           string | null;
          delivered_at:           string | null;
          rating:                 number | null;
          rating_comment:         string | null;
          created_at:             string;
          updated_at:             string;
        };
        Insert: {
          id?:                    string;
          client_id:              string;
          store_id:               string;
          courier_id?:            string | null;
          status?:                OrderStatus;
          delivery_address:       string;
          delivery_location:      unknown;
          delivery_instructions?: string | null;
          subtotal:               number;
          delivery_fee?:          number;
          discount_amount?:       number;
          // total_amount es GENERATED, no se incluye en Insert
          payment_method?:        PaymentMethod;
          is_paid?:               boolean;
          paid_at?:               string | null;
          accepted_at?:           string | null;
          ready_at?:              string | null;
          picked_up_at?:          string | null;
          delivered_at?:          string | null;
          rating?:                number | null;
          rating_comment?:        string | null;
          created_at?:            string;
          updated_at?:            string;
        };
        Update: {
          id?:                    string;
          client_id?:             string;
          store_id?:              string;
          courier_id?:            string | null;
          status?:                OrderStatus;
          delivery_address?:      string;
          delivery_location?:     unknown;
          delivery_instructions?: string | null;
          subtotal?:              number;
          delivery_fee?:          number;
          discount_amount?:       number;
          payment_method?:        PaymentMethod;
          is_paid?:               boolean;
          paid_at?:               string | null;
          accepted_at?:           string | null;
          ready_at?:              string | null;
          picked_up_at?:          string | null;
          delivered_at?:          string | null;
          rating?:                number | null;
          rating_comment?:        string | null;
          updated_at?:            string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey";
            columns:        ["client_id"];
            isOneToOne:     false;
            referencedRelation: "users";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "orders_store_id_fkey";
            columns:        ["store_id"];
            isOneToOne:     false;
            referencedRelation: "stores";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "orders_courier_id_fkey";
            columns:        ["courier_id"];
            isOneToOne:     false;
            referencedRelation: "users";
            referencedColumns:  ["id"];
          }
        ];
      };

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: order_items
      // ───────────────────────────────────────────────────────────────────────
      order_items: {
        Row: {
          id:              string;
          order_id:        string;
          menu_item_id:    string;
          name_snapshot:   string;
          price_snapshot:  number;
          quantity:        number;
          subtotal:        number;  // GENERATED ALWAYS AS
          notes:           string | null;
          created_at:      string;
        };
        Insert: {
          id?:             string;
          order_id:        string;
          menu_item_id:    string;
          name_snapshot:   string;
          price_snapshot:  number;
          quantity?:       number;
          // subtotal es GENERATED
          notes?:          string | null;
          created_at?:     string;
        };
        Update: {
          id?:             string;
          order_id?:       string;
          menu_item_id?:   string;
          name_snapshot?:  string;
          price_snapshot?: number;
          quantity?:       number;
          notes?:          string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns:        ["order_id"];
            isOneToOne:     false;
            referencedRelation: "orders";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "order_items_menu_item_id_fkey";
            columns:        ["menu_item_id"];
            isOneToOne:     false;
            referencedRelation: "menu_items";
            referencedColumns:  ["id"];
          }
        ];
      };

      // ───────────────────────────────────────────────────────────────────────
      // TABLE: delivery_tracking
      // ───────────────────────────────────────────────────────────────────────
      delivery_tracking: {
        Row: {
          id:               string;
          order_id:         string;
          courier_id:       string;
          current_location: unknown;  // geography(Point,4326)
          speed_kmh:        number | null;
          heading_deg:      number | null;
          accuracy_m:       number | null;
          captured_at:      string;
        };
        Insert: {
          id?:              string;
          order_id:         string;
          courier_id:       string;
          current_location: unknown;
          speed_kmh?:       number | null;
          heading_deg?:     number | null;
          accuracy_m?:      number | null;
          captured_at?:     string;
        };
        Update: {
          // delivery_tracking es inmutable (append-only), no se actualiza
          id?:              string;
          captured_at?:     string;
        };
        Relationships: [
          {
            foreignKeyName: "delivery_tracking_order_id_fkey";
            columns:        ["order_id"];
            isOneToOne:     false;
            referencedRelation: "orders";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "delivery_tracking_courier_id_fkey";
            columns:        ["courier_id"];
            isOneToOne:     false;
            referencedRelation: "users";
            referencedColumns:  ["id"];
          }
        ];
      };
    };

    // =========================================================================
    // VIEWS
    // =========================================================================
    Views: {
      latest_courier_positions: {
        Row: {
          courier_id:       string;
          order_id:         string;
          current_location: unknown;
          speed_kmh:        number | null;
          heading_deg:      number | null;
          captured_at:      string;
          courier_name:     string;
          courier_phone:    string | null;
          vehicle_type:     string | null;
        };
        Relationships: [];
      };
    };

    // =========================================================================
    // FUNCIONES RPC
    // Uso: supabase.rpc('nombre_funcion', { ...args })
    // =========================================================================
    Functions: {
      find_nearby_couriers: {
        Args: {
          store_id:      string;
          radius_meters?: number;
        };
        Returns: Array<{
          courier_id:       string;
          full_name:        string;
          phone:            string | null;
          vehicle_type:     string | null;
          distance_meters:  number;
          current_location: unknown;
        }>;
      };
      find_nearby_stores: {
        Args: {
          lat:           number;
          lng:           number;
          radius_meters?: number;
          p_category?:   string | null;
        };
        Returns: Array<{
          store_id:         string;
          trade_name:       string;
          category:         string;
          address_line:     string;
          district:         string;
          logo_url:         string | null;
          delivery_fee:     number;
          min_order_amount: number;
          rating_avg:       number;
          rating_count:     number;
          distance_meters:  number;
          is_open_now:      boolean;
        }>;
      };
      get_order_eta: {
        Args: {
          p_order_id:     string;
          avg_speed_kmh?: number;
        };
        Returns: Array<{
          distance_km:  number;
          eta_minutes:  number;
          estimated_at: string;
        }>;
      };
      update_courier_location: {
        Args: {
          p_order_id:     string;
          p_lat:          number;
          p_lng:          number;
          p_speed_kmh?:   number | null;
          p_heading_deg?: number | null;
          p_accuracy_m?:  number | null;
        };
        Returns: undefined;
      };
    };

    // =========================================================================
    // TIPOS ENUMERADOS (para autocompletado en Supabase client)
    // =========================================================================
    Enums: {
      app_role:        AppRole;
      order_status:    OrderStatus;
      document_type_pe: DocumentTypePe;
      payment_method:  PaymentMethod;
      courier_status:  CourierStatus;
    };

    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

// =============================================================================
// TIPOS DE AYUDA (Helper Types)
// Útiles para extraer tipos de Row/Insert/Update sin importar Database completa
// =============================================================================

type PublicSchema = Database[Extract<keyof Database, "public">];

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    ? (PublicSchema["Tables"] & PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never;

// =============================================================================
// TIPOS DERIVADOS CONVENIENTES
// Para usar directamente en los componentes sin el path completo
// =============================================================================

// Row types (lo que devuelve SELECT)
export type User            = Tables<"users">;
export type Store           = Tables<"stores">;
export type MenuItem        = Tables<"menu_items">;
export type Order           = Tables<"orders">;
export type OrderItem       = Tables<"order_items">;
export type DeliveryTracking = Tables<"delivery_tracking">;

// Insert types (lo que enviamos al crear)
export type UserInsert       = TablesInsert<"users">;
export type StoreInsert      = TablesInsert<"stores">;
export type MenuItemInsert   = TablesInsert<"menu_items">;
export type OrderInsert      = TablesInsert<"orders">;
export type OrderItemInsert  = TablesInsert<"order_items">;
export type TrackingInsert   = TablesInsert<"delivery_tracking">;

// Update types (lo que enviamos al actualizar — todos los campos opcionales)
export type UserUpdate       = TablesUpdate<"users">;
export type StoreUpdate      = TablesUpdate<"stores">;
export type MenuItemUpdate   = TablesUpdate<"menu_items">;
export type OrderUpdate      = TablesUpdate<"orders">;

// =============================================================================
// TIPOS GEOESPACIALES
// PostGIS retorna geography como string GeoJSON en algunas funciones.
// Definimos interfaces para manejarlos tipadamente.
// =============================================================================

export interface GeoPoint {
  type:        "Point";
  coordinates: [longitude: number, latitude: number];
}

// Helper para convertir coordenadas a formato que acepta PostGIS via RPC
export interface LatLng {
  lat: number;
  lng: number;
}
