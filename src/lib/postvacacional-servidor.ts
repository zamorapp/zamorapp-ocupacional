import "server-only";
import { empresaActivaId } from "./empresa-activa";
import { obtenerSesion, type Sesion } from "./sesion";
import { crearClienteServidor } from "./supabase/server";
import { todas } from "./paginar";
import { armarSeguimientos, sePuedeSeguir, type Previa, type Preferencia, type Seguimiento, type Vinculo } from "./postvacacional-panel";

// Las atenciones anteriores alimentan el promedio. No convertir en alertas las
// consultas históricas importadas ni ciclos cerrados antes de esta solicitud.
const INICIO = "2026-12-14";
export const puedeVerPost = (s: Sesion) => !s.demo && !!s.orgId && s.clinico &&
  ["administrador", "gerente_medico", "medico"].includes(s.rol ?? "");

export async function seguimientosPost(trabajador?: string): Promise<Seguimiento[]> {
  const s = await obtenerSesion();
  if (!puedeVerPost(s) || !s.orgId) return [];
  const org = s.orgId;
  const db = await crearClienteServidor();
  const empresa = await empresaActivaId();
  const { data: motivos, error } = await db.from("lista_items").select("id,codigo")
    .or("org_id.eq." + org + ",org_id.is.null").eq("lista", "motivo_consulta").in("codigo", ["PREV", "POSV"]);
  if (error) throw error;
  const prev = (motivos ?? []).filter(m => m.codigo === "PREV").map(m => m.id as string);
  if (!prev.length) return [];
  const todasLasVisitas = (motivos ?? []).map(m => m.id as string);
  const previas = await todas<Previa>((desde, hasta) => {
    let q = db.from("consultas").select(
      "id,empresa_id,trabajador_id,trabajadores(nombres,apellidos,estado,empresa_id),empresas(razon_social,activa,avisos_apagados)",
      { count: "exact" }).eq("org_id", org).eq("estado", "firmada").in("motivo_id", prev)
      .not("empresa_id", "is", null).is("origen", null)
      .or("fecha.gte." + INICIO + ",firmada_en.gte." + INICIO + "T04:00:00Z");
    if (empresa) q = q.eq("empresa_id", empresa);
    if (trabajador) q = q.eq("trabajador_id", trabajador);
    return q.order("id").range(desde, hasta);
  });
  const activas = previas.filter(sePuedeSeguir);
  const personas = [...new Set(activas.map(p => p.trabajador_id))];
  const salida: Seguimiento[] = [];
  for (let inicio = 0; inicio < personas.length; inicio += 60) {
    const ids = personas.slice(inicio, inicio + 60);
    const [historial, vacaciones, avisos] = await Promise.all([
      todas<Vinculo & { id: string; fecha: string; motivo_id: string }>((d, h) => {
        let q = db.from("consultas").select("id,fecha,trabajador_id,empresa_id,motivo_id", { count: "exact" })
          .eq("org_id", org).eq("estado", "firmada").in("motivo_id", todasLasVisitas).in("trabajador_id", ids);
        if (empresa) q = q.eq("empresa_id", empresa);
        return q.order("id").range(d, h);
      }),
      todas<Vinculo & { desde: string; regreso: string }>((d, h) => {
        let q = db.from("vacaciones").select("desde,regreso,empresa_id,trabajador_id", { count: "exact" })
          .eq("org_id", org).in("trabajador_id", ids);
        if (empresa) q = q.eq("empresa_id", empresa);
        return q.order("id").range(d, h);
      }),
      todas<Preferencia>((d, h) => {
        let q = db.from("seguimientos_postvacacionales")
          .select("usuario_id,trabajador_id,empresa_id,consulta_id,fecha_manual,apagada", { count: "exact" })
          .eq("org_id", org).eq("usuario_id", s.usuarioId).in("trabajador_id", ids);
        if (empresa) q = q.eq("empresa_id", empresa);
        return q.order("id").range(d, h);
      }),
    ]);
    salida.push(...armarSeguimientos(s.usuarioId, activas.filter(p => ids.includes(p.trabajador_id)),
      historial.map(c => ({ ...c, codigo: prev.includes(c.motivo_id) ? "PREV" : "POSV" })), vacaciones, avisos));
  }
  return salida.filter(c => !c.post || c.post >= INICIO || c.manual).sort((a, b) => Number(!!a.post) - Number(!!b.post)
    || (a.fecha ?? "").localeCompare(b.fecha ?? "") || b.pre.localeCompare(a.pre) || a.id.localeCompare(b.id));
}
