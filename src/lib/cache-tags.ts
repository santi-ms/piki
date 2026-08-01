// Tags del caché de datos del catálogo (ver queries.ts).
//
// Están en su propio archivo, sin imports, para que cualquier server action
// pueda invalidar sin arrastrar todo queries.ts.
export const CATALOG_TAGS = {
  businesses: "catalog:businesses",
  categories: "catalog:categories",
  cities: "catalog:cities",
  coupons: "catalog:coupons",
  settings: "catalog:settings",
} as const;
