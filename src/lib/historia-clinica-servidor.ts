import "server-only";
import { empresaActivaId } from "@/lib/empresa-activa";
import { crearClienteServidor } from "@/lib/supabase/server";
import { catalogoCompleto } from "./paginar";
import { puedeFirmarRegistro } from "./registro-documentos-servidor";
import { esActaPrivada } from "./material-informe";
import { rutaDelPaciente } from "./reimpresion";
import { idValido, leerOriginalPeriodo, type ConsultaPeriodo } from "./historia-clinica";
import { COLUMNAS_ADJUNTO, type Adjunto } from "./adjuntos-tipos";
import type { Sesion } from "./sesion";

const resumen = "id,org_id,empresa_id,trabajador_id,medico_id,firma_origen,estado,revision,fecha,hora_inicio,tipo,motivo:lista_items(nombre),sano,diagnosticos(cie10,descripcion,principal),aptitudes(clasificacion),reposos(desde,hasta),tratamiento,indicaciones,observacion_privada";
const detalle = resumen + ",seguimiento_dx,motivo_texto,enfermedad_actual,examen_fisico,examen_funcional,signos_vitales,paraclinicos,conclusiones";

// Solo uso médico. Mismo trabajador y empresa de la ficha, aun al cambiar
// el filtro o corregir la URL. Ninguna reducción silenciosa al primer bloque.
export async function consultasDelServicio(s: Sesion, trabajador: string, empresa: string, completo: boolean) {
  if (!s.orgId || !s.usuarioId || !idValido(empresa) || !idValido(trabajador) || s.demo || !puedeFirmarRegistro(s)) return null;
  const activa = await empresaActivaId();
  if (activa && activa !== empresa) return null;
  const db = await crearClienteServidor();
  const persona = await db.from("trabajadores").select("id").eq("org_id", s.orgId).eq("empresa_id", empresa)
    .eq("id", trabajador).maybeSingle();
  if (!persona.data || persona.error) return null;
  const filas = await catalogoCompleto<ConsultaPeriodo>((desde, hasta) => {
    const q = db.from("consultas").select(completo ? detalle : resumen, { count: "exact" })
      .eq("org_id", s.orgId!).eq("trabajador_id", trabajador).eq("empresa_id", empresa)
      .order("fecha", { ascending: false }).order("hora_inicio", { ascending: false }).order("id");
    return (completo ? q.in("estado", ["cerrada", "firmada"]) : q).range(desde, hasta);
  });
  if (filas.some(f => f.org_id !== s.orgId || f.trabajador_id !== trabajador || f.empresa_id !== empresa)) return null;
  return filas;
}

export async function documentosDelServicio(s: Sesion, trabajador: string, empresa: string, filas: ConsultaPeriodo[]) {
  if (!s.orgId || !s.usuarioId || s.demo || !puedeFirmarRegistro(s)) return null;
  const db = await crearClienteServidor();
  const audit = await db.rpc("registrar_acceso", { p_trabajador: trabajador });
  if (audit.error) return null;
  const archivos = await catalogoCompleto<Adjunto>((desde, hasta) => db.from("adjuntos")
    .select(COLUMNAS_ADJUNTO, { count: "exact" }).eq("org_id", s.orgId!).eq("trabajador_id", trabajador)
    .order("creado_en").order("id").range(desde, hasta));
  const mapa = new Map(filas.filter(c => c.trabajador_id === trabajador && c.empresa_id === empresa && c.org_id === s.orgId &&
    (c.estado === "cerrada" || c.estado === "firmada")).map(f => [f.id, f.fecha]));
  const permitidos = archivos.filter(a => rutaDelPaciente(a, s.orgId!, trabajador));
  const adjuntos = permitidos.flatMap(a => a.consulta_id && mapa.has(a.consulta_id) && !esActaPrivada(a.nombre) &&
    ["image/jpeg", "image/png", "application/pdf"].includes(a.tipo_mime) ? [{ ...a, dia: mapa.get(a.consulta_id)! }] : []);
  const originales = permitidos.flatMap(a => {
    const alcance = leerOriginalPeriodo(a, empresa);
    return alcance && a.ruta.endsWith("-" + a.nombre) ? [{ ...a, alcance }] : [];
  }).reverse();
  return { adjuntos, originales };
}
