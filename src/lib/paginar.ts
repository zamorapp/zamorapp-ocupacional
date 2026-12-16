// Supabase entrega como máximo 1.000 filas por pedido: se piden las páginas en paralelo
export const PAGINA = 1000;
type Pagina = { data: unknown; count?: number | null; error: unknown };
type Pedir = (desde: number, hasta: number) => PromiseLike<Pagina>;
export async function todas<T>(pedir: Pedir): Promise<T[]> {
  const primera = await pedir(0, PAGINA - 1);
  if (primera.error) throw primera.error;
  const filas = (primera.data ?? []) as T[];
  const total = primera.count ?? filas.length;
  const resto = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(total / PAGINA) - 1) }, (_, i) => pedir((i + 1) * PAGINA, (i + 2) * PAGINA - 1)),
  );
  for (const r of resto) { if (r.error) throw r.error; filas.push(...((r.data ?? []) as T[])); }
  return filas;
}

// Para catálogos clínicos solicitados con count: "exact". Solo se entrega
// el conjunto si cada página está completa y corresponde al mismo total.
export async function catalogoCompleto<T extends { id: string }>(pedir: Pedir): Promise<T[]> {
  const mensaje = "No se pudo cargar el catálogo completo. Vuelve a intentarlo.";
  let total: number | undefined;
  try {
    const filas = await todas<T>(async (desde, hasta) => {
      const pagina = await pedir(desde, hasta);
      const n = pagina.count;
      if (pagina.error || n == null || !Number.isSafeInteger(n) || n < 0 || !Array.isArray(pagina.data) ||
          pagina.data.length !== Math.min(n - desde, hasta - desde + 1) ||
          (total !== undefined && n !== total)) throw new Error(mensaje);
      total = n;
      return pagina;
    });
    if (new Set(filas.map(f => f.id)).size !== total) throw new Error(mensaje);
    return filas;
  } catch {
    // Evitar detalles de PostgREST o de la consulta en el mensaje al usuario.
    throw new Error(mensaje);
  }
}
