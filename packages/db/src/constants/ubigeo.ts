// packages/db/src/constants/ubigeo.ts
// Ubigeos principales de provincias operativas en Perú
// Fuente: INEI — Sistema de Consulta de Centros Poblados (CCPP)
// Formato: [región 2][provincia 2][distrito 2]

export const UBIGEO_PROVINCES: Record<string, { region: string; province: string; district: string }> = {
  // ─── Lima Metropolitana ─────────────────────────────────────────────
  "150101": { region: "Lima", province: "Lima", district: "Lima" },
  "150108": { region: "Lima", province: "Lima", district: "Barranco" },
  "150115": { region: "Lima", province: "Lima", district: "La Victoria" },
  "150120": { region: "Lima", province: "Lima", district: "Miraflores" },
  "150130": { region: "Lima", province: "Lima", district: "San Isidro" },
  "150134": { region: "Lima", province: "Lima", district: "San Miguel" },
  "150140": { region: "Lima", province: "Lima", district: "Surco" },

  // ─── Barranca (zona operativa principal — ver datos semilla) ────────
  "150301": { region: "Lima", province: "Barranca", district: "Barranca" },
  "150302": { region: "Lima", province: "Barranca", district: "Barranca" },

  // ─── Callao ─────────────────────────────────────────────────────────
  "070101": { region: "Callao", province: "Callao", district: "Callao" },

  // ─── Arequipa ───────────────────────────────────────────────────────
  "040101": { region: "Arequipa", province: "Arequipa", district: "Arequipa" },
  "040108": { region: "Arequipa", province: "Arequipa", district: "Miraflores" },
  "040109": { region: "Arequipa", province: "Arequipa", district: "Paucarpata" },

  // ─── Trujillo ───────────────────────────────────────────────────────
  "130101": { region: "La Libertad", province: "Trujillo", district: "Trujillo" },
  "130106": { region: "La Libertad", province: "Trujillo", district: "Victor Larco" },

  // ─── Piura ──────────────────────────────────────────────────────────
  "200101": { region: "Piura", province: "Piura", district: "Piura" },

  // ─── Chiclayo ───────────────────────────────────────────────────────
  "140101": { region: "Lambayeque", province: "Chiclayo", district: "Chiclayo" },
};
