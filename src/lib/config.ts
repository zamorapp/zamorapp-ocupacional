export const APP_NOMBRE = "ZamorApp Ocupacional";
export const APP_NOMBRE_CORTO = "ZamorApp";

export const supabaseConfigurado = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
