import type { SupabaseClient } from "@supabase/supabase-js";
import { filtroPersona, inicioPaginaPersonas, TAMANO_PAGINA_PERSONAS } from "./busqueda-persona";

export type PacienteEncontrado = { id: string; nombre: string; cedula: string; empresa: string; inactiva?: boolean; inactivo?: boolean };
export type PaginaPacientes = { resultados: PacienteEncontrado[]; hayMas: boolean };

// La empresa, RLS y todas las palabras se aplican antes del límite. Una fila
// adicional permite ofrecer la página siguiente sin contar ni enviar la nómina.
export async function consultarTrabajadores(supabase: SupabaseClient, texto: string, empresaId?: string, pagina = 0): Promise<PaginaPacientes> {
  const filtro = filtroPersona(texto);
  if (!filtro) return { resultados: [], hayMas: false };
  const inicio = inicioPaginaPersonas(pagina);
  let consulta = supabase.from("trabajadores").select("id, nombres, apellidos, cedula, estado, empresas(razon_social, activa)");
  if (empresaId) consulta = consulta.eq("empresa_id", empresaId);
  consulta = filtro.cedula
    ? consulta.filter("cedula", "imatch", filtro.cedula)
    : consulta.or(filtro.nombres!);
  const { data, error } = await consulta.order("apellidos").order("nombres").order("id").range(inicio, inicio + TAMANO_PAGINA_PERSONAS);
  // La última página puede quedar vacía si se actualizó la nómina entre dos peticiones.
  if (pagina > 0 && error?.code === "PGRST103") return { resultados: [], hayMas: false };
  if (error) throw new Error("No se pudo completar la búsqueda de trabajadores.");
  const resultados = data.slice(0, TAMANO_PAGINA_PERSONAS).map((t) => {
    const e = t.empresas as unknown as { razon_social: string; activa: boolean } | null;
    return { id: t.id, nombre: `${t.nombres} ${t.apellidos}`, cedula: t.cedula, empresa: e?.razon_social ?? "", inactiva: e?.activa === false, inactivo: t.estado === "inactivo" };
  });
  return { resultados, hayMas: data.length > TAMANO_PAGINA_PERSONAS };
}
