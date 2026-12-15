"use server";

import { revalidatePath } from "next/cache";
import { ultimaProgramacion } from "@/lib/alertas";
import type { AlertaClinica } from "@/lib/alertas-tipos";
import { hoyCaracas } from "@/lib/fecha";
import { diasHastaEvaluacion, idAlertaEvaluacion, leerEvaluacion, puedeProgramarEvaluacion, textoEvaluacion, tiposDeEvaluacion, type TipoEvaluacion } from "@/lib/proxima-evaluacion";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Fallo = { ok: false; mensaje: string };
export type DatosProgramacion = {
  base: string;
  tipos: TipoEvaluacion[];
  motivoId: string;
  fecha: string;
  version: string | null;
};

// Releer también al guardar. No confiar en la fecha, empresa, trabajador o etiquetas del navegador.
async function contexto(consultaId: string) {
  const sesion = await obtenerSesion();
  const org = sesion.orgId;
  if (!org || !puedeProgramarEvaluacion(sesion)) return null;
  const supabase = await crearClienteServidor();
  const { data: consulta } = await supabase.from("consultas")
    .select("trabajador_id, fecha, motivo_id").eq("org_id", org).eq("id", consultaId).maybeSingle();
  if (!consulta) return null;
  const trabajador = consulta.trabajador_id as string;
  const [alerta, catalogo] = await Promise.all([
    ultimaProgramacion(org, trabajador, consultaId),
    supabase.from("lista_items").select("id, nombre, codigo").eq("org_id", org)
      .eq("lista", "motivo_consulta").eq("activo", true).order("orden").order("nombre"),
  ]);
  if (alerta.error || catalogo.error) return null;
  return { supabase, org, trabajador, consulta, alerta: alerta.data, tipos: tiposDeEvaluacion(catalogo.data) };
}

const sinAcceso: Fallo = { ok: false, mensaje: "No se pudo abrir la consulta. Revisa la conexión y el acceso médico." };
const cambio: Fallo = { ok: false, mensaje: "Cambió la consulta o su alerta. Vuelve a abrir Próxima evaluación antes de guardar." };

export async function prepararProximaEvaluacion(consultaId: string): Promise<Fallo | { ok: true; datos: DatosProgramacion }> {
  const ctx = await contexto(consultaId);
  if (!ctx) return sinAcceso;
  const { consulta, alerta, tipos } = ctx;
  if (alerta?.estado === "revisada") return { ok: false, mensaje: "Esta evaluación ya fue revisada. Programa el siguiente control desde la nueva consulta." };
  const actual = alerta?.estado === "pendiente" ? leerEvaluacion(alerta.texto, alerta.revisar_antes) : null;
  if (alerta?.estado === "pendiente" && !actual) return { ok: false, mensaje: "La alerta existente necesita revisión antes de programar otra." };
  const pre = tipos.some(t => t.id === consulta.motivo_id && t.codigo === "PREV");
  const sugerido = pre ? tipos.find(t => t.codigo === "POSV")?.id : "";
  return { ok: true, datos: {
    base: consulta.fecha, tipos, fecha: actual?.fecha ?? "", version: alerta?.actualizado_en ?? null,
    motivoId: actual ? tipos.find(t => t.id === actual.motivoId)?.id ?? "" : sugerido ?? "",
  } };
}

type Solicitud = Pick<DatosProgramacion, "base" | "motivoId" | "fecha" | "version">;
export async function guardarProximaEvaluacion(consultaId: string, solicitud: Solicitud): Promise<Fallo | { ok: true; alerta: AlertaClinica }> {
  const ctx = await contexto(consultaId);
  if (!ctx) return sinAcceso;
  const { supabase, org, trabajador, consulta, alerta, tipos } = ctx;
  if (consulta.fecha !== solicitud.base || (alerta?.actualizado_en ?? null) !== solicitud.version || alerta?.estado === "revisada") return cambio;
  const tipo = tipos.find(t => t.id === solicitud.motivoId);
  if (!tipo) return { ok: false, mensaje: "Elige un tipo de evaluación vigente." };
  if (typeof solicitud.fecha !== "string" || !diasHastaEvaluacion(consulta.fecha, solicitud.fecha)) {
    return { ok: false, mensaje: "Elige una fecha posterior a la consulta." };
  }
  const datos = { texto: textoEvaluacion(tipo), revisar_antes: solicitud.fecha };
  const tabla = supabase.from("alertas_clinicas");
  const operacion = alerta?.estado === "pendiente"
    ? tabla.update(datos).eq("id", alerta.id).eq("org_id", org).eq("trabajador_id", trabajador)
      .eq("consulta_id", consultaId).eq("estado", "pendiente").eq("actualizado_en", alerta.actualizado_en)
    : tabla.insert({ ...datos, id: await idAlertaEvaluacion(consultaId, alerta?.id ?? null),
        org_id: org, trabajador_id: trabajador, consulta_id: consultaId });
  const { data, error } = await operacion.select("id, texto, revisar_antes, creada_en").maybeSingle();
  if (error && error.code !== "23505") return { ok: false, mensaje: "No se pudo guardar la próxima evaluación. Revisa la conexión y tus permisos." };
  if (!data || data.texto !== datos.texto || data.revisar_antes !== datos.revisar_antes) return cambio;
  revalidatePath("/pacientes/" + trabajador);
  revalidatePath("/atencion");
  revalidatePath("/atencion/" + consultaId);
  return { ok: true, alerta: {
    id: data.id, consultaId, texto: data.texto, revisarAntes: data.revisar_antes, estado: "pendiente",
    paraclinicos: [], respuesta: null, creadaEl: hoyCaracas(data.creada_en), autor: null,
    revisadaEnConsulta: null, automatica: false,
  } };
}
