import type { crearClienteServidor } from "./supabase/server";

// La decisión para la empresa pertenece a una atención. Solo se descarta la
// marca heredada por un borrador recién clonado, nunca por un parámetro de URL.
export function autorizacionDeConsulta(fila: Record<string, unknown>) {
  if (fila.autoriza_paciente !== true) return false;
  const heredada = fila.estado === "borrador" && !!fila.duplicada_de && fila.revision === 1 &&
    fila.creado_en === fila.actualizado_en;
  return !heredada;
}

// Compatibilidad con las bases que todavía copian autoriza_paciente en su RPC.
// La segunda escritura compara la versión observada. Una edición concurrente
// impide que se sustituya la decisión de una persona por una limpieza tardía.
export async function verificarDuplicado(
  sb: Awaited<ReturnType<typeof crearClienteServidor>>, org: string, origen: string, copia: string,
) {
  if (!copia || origen === copia) return false;
  const { data: fila, error } = await sb.from("consultas")
    .select("id,estado,revision,duplicada_de,creado_en,actualizado_en,autoriza_paciente")
    .eq("org_id", org).eq("id", copia).eq("duplicada_de", origen).eq("estado", "borrador").eq("revision", 1).maybeSingle();
  if (error || !fila) return false;
  if (fila.autoriza_paciente === false) return true;
  if (!fila.creado_en || fila.autoriza_paciente !== true || autorizacionDeConsulta(fila)) return false;
  const { data, error: fallo } = await sb.from("consultas").update({ autoriza_paciente: false })
    .eq("org_id", org).eq("id", copia).eq("duplicada_de", origen).eq("estado", "borrador").eq("revision", 1)
    .eq("creado_en", fila.creado_en).eq("actualizado_en", fila.creado_en).eq("autoriza_paciente", true)
    .select("id,autoriza_paciente").maybeSingle();
  return !fallo && data?.id === copia && data.autoriza_paciente === false;
}
