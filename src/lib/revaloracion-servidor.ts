import "server-only";
import { leerConsultaParaDocumento, type ConsultaCompleta, type HistorialConsulta } from "./consultas";
import { anterioresDx } from "./revaloracion";
import { crearClienteServidor } from "./supabase/server";
import { puedeFirmarRegistro } from "./registro-documentos-servidor";
import { PREFIJO_EVALUACION, leerEvaluacion } from "./proxima-evaluacion";
import type { Sesion } from "./sesion";

// Se trae el último tramo de la historia y también los orígenes de controles
// pendientes, aunque sean más antiguos. No enviar historias al portal ni a enfermería.
export async function fuentesDeRevaloracion(s: Sesion, c: ConsultaCompleta): Promise<Partial<HistorialConsulta>> {
  const { id, estado, fecha, revision } = c.datos;
  const { id: trabajador, empresaId: empresa } = c.trabajador;
  const org = s.orgId;
  if (!org || !empresa || !s.usuarioId || s.demo || !puedeFirmarRegistro(s) || estado !== "borrador" || revision !== 1 ||
    (c.medicoId && c.medicoId !== s.usuarioId && s.rol === "medico")) return {};
  const lectura = await leerConsultaParaDocumento(id);
  if (!lectura || lectura.fila.org_id !== org || lectura.fila.trabajador_id !== trabajador ||
      lectura.fila.empresa_id !== empresa || lectura.fila.duplicada_de || c.profesionalExterno) return {};
  const hora = lectura.fila.hora_inicio ?? "";
  const db = await crearClienteServidor();
  const previas = () => db.from("consultas")
    .select("id,org_id,empresa_id,trabajador_id,revision,fecha,hora_inicio,estado,sano,motivo:lista_items(nombre),diagnosticos(cie10,descripcion,sistema,origen,principal)")
    .eq("org_id", org).eq("trabajador_id", trabajador).eq("empresa_id", empresa)
    .in("estado", ["cerrada", "firmada"]).neq("id", id).lte("fecha", fecha);
  const [historia, programadas] = await Promise.all([
    previas().order("fecha", { ascending: false }).order("hora_inicio", { ascending: false, nullsFirst: false }).limit(24),
    db.from("alertas_clinicas").select("consulta_id,texto,estado,revisar_antes,revisada_en_consulta", { count: "exact" })
      .eq("org_id", org).eq("trabajador_id", trabajador).like("texto", PREFIJO_EVALUACION + "%")
      .or("estado.eq.pendiente,revisada_en_consulta.eq." + id).limit(100),
  ]);
  if (historia.error || programadas.error || programadas.count !== programadas.data?.length) return { fuentesDx: null };
  const planes = programadas.data.flatMap(a => a.consulta_id && leerEvaluacion(a.texto, a.revisar_antes) ?
    [{ consultaId: a.consulta_id as string, estado: a.estado, texto: a.texto as string,
      revisarAntes: a.revisar_antes, revisadaEnConsulta: a.revisada_en_consulta }] : []);
  const extra = [...new Set(planes.map(a => a.consultaId).filter(x => !historia.data.some(c => c.id === x)))];
  const otras = extra.length ? await previas().in("id", extra) : { data: [], error: null };
  if (otras.error || !otras.data) return { fuentesDx: null };
  const fuentesDx = anterioresDx([...historia.data, ...otras.data], { id, org, trabajador, empresa, fecha, hora });
  return { fuentesDx, horaInicio: hora, planesDx: planes };
}
