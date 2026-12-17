import "server-only";
import { leerSeguimientoDx, type AlertaDx, type AnteriorDx } from "./revaloracion";
import { autorizacionDeConsulta } from "./autorizacion-consulta";
import { tieneTratamiento } from "@/lib/recipe";
import { cache } from "react";
import { supabaseConfigurado } from "@/lib/config";
import type { DatosConsulta, EstadoConsulta, Medicamento, MedicionSignos, Paraclinico, ReposoPrevio } from "@/lib/consultas-tipos";
import { contarResultados, listaParaclinicos } from "@/lib/paraclinicos";
import { completarHabitos } from "@/lib/habitos";
import { empresaActivaId } from "@/lib/empresa-activa";
import type { Aptitud } from "@/lib/pacientes";
import { crearClienteServidor } from "@/lib/supabase/server";
import { ahora, hoyCaracas, sumarDias } from "@/lib/fecha";
import { limpiarCondicion, resultadoLaboral, type ResultadoLaboral } from "@/lib/condicion";

export type ResumenConsulta = {
  id: string;
  fecha: string;
  hora: string;
  estado: EstadoConsulta;
  tipo: string;
  motivo: string | null;
  motivoGrupo?: string | null;
  trabajadorId: string;
  paciente: string;
  cedula: string;
  empresa: string;
  aptitud: Aptitud | null;
  resultadoLaboral: ResultadoLaboral | null;
  consultaRapida?: boolean;
  tieneReposo: boolean;
  tieneTratamiento: boolean;
  pendientes: number; // paraclínicos solicitados sin resultado (las consultas importadas del SAME no cuentan)
};

type FilaResumen = {
  id: string;
  fecha: string;
  hora_inicio: string;
  estado: EstadoConsulta;
  tipo: string;
  trabajador_id: string;
  motivo: { nombre: string; grupo: string | null } | null;
  trabajadores: { nombres: string; apellidos: string; cedula: string } | null;
  empresas: { razon_social: string } | null;
  aptitudes: AptitudResumen[] | AptitudResumen | null;
  condicion: unknown;
  reubicacion: { restricciones?: string } | null;
  consulta_rapida?: boolean;
  reposos: { id: string }[] | null;
  tratamiento: Medicamento[] | null;
  indicaciones: string | null;
  paraclinicos: Paraclinico[] | null;
  origen: string | null;
};
type AptitudResumen = { clasificacion: Aptitud; limitaciones?: string[] | null };

const hora = (iso: string) =>
  new Intl.DateTimeFormat("es-VE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(new Date(iso));

// todas: sin el filtro de la empresa activa (los «Últimos atendidos» de Inicio y del buscador)
export async function listarConsultas(opciones: { desde?: string; hasta?: string; trabajadorId?: string; limite?: number; todas?: boolean; estados?: string[]; sinImportadas?: boolean; medicoId?: string; rapidas?: boolean } = {}): Promise<ResumenConsulta[]> {
  if (!supabaseConfigurado) return [];
  const supabase = await crearClienteServidor();
  let q = supabase
    .from("consultas")
    .select("id, fecha, hora_inicio, estado, tipo, trabajador_id, motivo:lista_items(nombre, grupo), trabajadores(nombres, apellidos, cedula), empresas(razon_social), aptitudes(clasificacion,limitaciones), reposos(id), tratamiento, indicaciones, paraclinicos, origen, condicion, reubicacion, consulta_rapida")
    .order("fecha", { ascending: false })
    .order("hora_inicio", { ascending: false })
    .limit(opciones.limite ?? 200);
  if (opciones.desde) q = q.gte("fecha", opciones.desde);
  if (opciones.hasta) q = q.lte("fecha", opciones.hasta);
  if (opciones.rapidas) q = q.eq("consulta_rapida", true);
  // estados + sinImportadas + medicoId: la misma regla que cuentan las tarjetas del Inicio (inicio_conteos)
  if (opciones.estados) q = q.in("estado", opciones.estados);
  if (opciones.sinImportadas) q = q.is("origen", null);
  if (opciones.medicoId) q = q.eq("medico_id", opciones.medicoId);
  if (opciones.trabajadorId) q = q.eq("trabajador_id", opciones.trabajadorId);
  else if (!opciones.todas) {
    const empresa = await empresaActivaId();
    if (empresa) q = q.eq("empresa_id", empresa);
  }
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as unknown as FilaResumen[]).map((c) => {
    const apt = Array.isArray(c.aptitudes) ? c.aptitudes[0] : c.aptitudes;
    return {
      id: c.id,
      fecha: c.fecha,
      hora: hora(c.hora_inicio),
      estado: c.estado,
      tipo: c.tipo,
      motivo: c.motivo?.nombre ?? null,
      motivoGrupo: c.motivo?.grupo ?? null,
      trabajadorId: c.trabajador_id,
      paciente: c.trabajadores ? `${c.trabajadores.nombres} ${c.trabajadores.apellidos}` : "",
      cedula: c.trabajadores?.cedula ?? "",
      empresa: c.empresas?.razon_social ?? "",
      aptitud: apt?.clasificacion ?? null,
      resultadoLaboral: c.estado === "borrador" ? null : resultadoLaboral(c.condicion, apt?.limitaciones, c.reubicacion?.restricciones),
      consultaRapida: c.consulta_rapida === true,
      tieneReposo: (c.reposos ?? []).length > 0,
      tieneTratamiento: tieneTratamiento(c),
      pendientes: c.origen ? 0 : contarResultados(listaParaclinicos(c.paraclinicos)).pendientes,
    };
  });
}

export type ConsultaCompleta = {
  datos: DatosConsulta;
  // riesgos: los que salen en los impresos (los elegidos en la consulta o, si no se tocaron, los del cargo)
  trabajador: { id: string; nombre: string; nombres?: string; apellidos?: string; nacimiento?: string | null; cedula: string; edad: number | null; sexo: string | null; empresa: string; empresaId: string | null; cargo: string; riesgos: Record<string, string[]>; riesgosCargo?: Record<string, string[]> };
  medico: string | null;
  medicoId: string | null;
  profesionalExterno?: string | null;
  proyectoExternoId?: string | null;
  // Firmada y emitida en el SAME (importada): hora de esa firma. null = sin firma o firmada en zamorApp
  firmadaEnSame: string | null;
  registrada: string; // día (Caracas) en que se registró de verdad; la fecha de la evaluación puede ser otra
  // Recién creada y nunca guardada: la plantilla del motivo se aplica sola al abrirla
  nueva: boolean;
};

export const leerConsultaParaDocumento = cache(async (id: string, revision?: number) => {
  if (!supabaseConfigurado || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await crearClienteServidor();
  const { data: vigente } = await supabase.from("consultas").select("*").eq("id", id).maybeSingle();
  if (!vigente) return null;
  if (revision === undefined || (vigente.estado === "firmada" && vigente.revision === revision)) {
    return { fila: vigente, archivo: null, archivoId: null };
  }
  const { data: version } = await supabase.from("consultas_versiones").select("id, contenido, firmada_en")
    .eq("consulta_id", id).eq("org_id", vigente.org_id).eq("revision", revision).maybeSingle();
  const archivo = version?.contenido;
  const c = archivo?.consulta;
  if (!version?.firmada_en || c?.id !== id || c.org_id !== vigente.org_id || c.trabajador_id !== vigente.trabajador_id ||
      c.revision !== revision || c.estado !== "firmada" || !Array.isArray(archivo.diagnosticos)) return null;
  return { fila: c as typeof vigente, archivo, archivoId: version.id };
});

export async function obtenerConsulta(id: string, revision?: number): Promise<ConsultaCompleta | null> {
  const lectura = await leerConsultaParaDocumento(id, revision);
  if (!lectura) return null;
  const { fila: c, archivo } = lectura;
  const supabase = await crearClienteServidor();

  const partes = await Promise.all([
    supabase.from("trabajadores").select("id, nombres, apellidos, cedula, sexo, fecha_nacimiento, empresas(razon_social), puestos(nombre, riesgos)").eq("id", c.trabajador_id).maybeSingle(),
    archivo ? Promise.resolve({ data: archivo.diagnosticos as DatosConsulta["diagnosticos"], error: null })
      : supabase.from("diagnosticos").select("cie10, descripcion, sistema, origen, principal").eq("consulta_id", id).order("principal", { ascending: false }),
    archivo ? Promise.resolve({ data: archivo.aptitud, error: null })
      : supabase.from("aptitudes").select("clasificacion, observacion, limitaciones, vigente_hasta").eq("consulta_id", id).maybeSingle(),
    archivo ? Promise.resolve({ data: archivo.reposo, error: null })
      : supabase.from("reposos").select("causa, ente_emisor, desde, hasta, cie10, medico_externo, centro_ivss, validado_ivss, observacion, motivo_clinico").eq("consulta_id", id).maybeSingle(),
    c.origen && c.medico_historico_id ? supabase.from("medicos_historicos").select("nombre_completo").eq("id", c.medico_historico_id).maybeSingle()
      : c.medico_id ? supabase.from("firmantes_consultas").select("nombre_completo").eq("id", c.medico_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    // El cargo con que se atendió (la ficha puede cambiar después; los impresos de una consulta cerrada no)
    c.puesto_id ? supabase.from("puestos").select("nombre, riesgos").eq("id", c.puesto_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  // Si una lectura falla, NUNCA se muestra la consulta como si no tuviera diagnósticos, aptitud o reposo: el siguiente
  // Guardar los borraría (30-oct: la vista de reposos sin la columna «observacion» hacía «desaparecer» el reposo).
  const fallo = partes.find((p) => p.error);
  if (fallo?.error) throw new Error(`No se pudo leer la consulta completa (${fallo.error.message}). No guardes cambios y vuelve a intentar.`);
  const [{ data: t }, { data: diags }, { data: apt }, { data: rep }, { data: med }, { data: puestoConsulta }] = partes;

  const tr = t as unknown as {
    id: string; nombres: string; apellidos: string; cedula: string; sexo: string | null; fecha_nacimiento: string | null;
    empresas: { razon_social: string } | null; puestos: { nombre: string; riesgos: Record<string, string[]> } | null;
  } | null;
  const riesgosCargo = (puestoConsulta as { riesgos: Record<string, string[]> } | null)?.riesgos ?? tr?.puestos?.riesgos ?? {};
  const riesgosConsulta = c.riesgos && typeof c.riesgos === "object" ? (c.riesgos as Record<string, string[]>) : null;
  const nac = tr?.fecha_nacimiento ? new Date(tr.fecha_nacimiento) : null;
  const edad = nac ? Math.floor((ahora() - nac.getTime()) / (365.25 * 864e5)) : null;

  return {
    medico: (med as { nombre_completo: string } | null)?.nombre_completo ?? null,
    medicoId: c.medico_id ?? null,
    profesionalExterno: c.profesional_externo ?? null,
    proyectoExternoId: c.proyecto_externo_id ?? null,
    firmadaEnSame: c.estado === "firmada" && c.firma_origen === "same" ? (c.firmada_en ?? null) : null,
    registrada: hoyCaracas(c.creado_en),
    nueva: !c.profesional_externo && c.estado === "borrador" && c.actualizado_en === c.creado_en,
    trabajador: {
      id: c.trabajador_id,
      nombre: tr ? `${tr.nombres} ${tr.apellidos}` : "",
      nombres: tr?.nombres ?? "",
      apellidos: tr?.apellidos ?? "",
      nacimiento: tr?.fecha_nacimiento ?? null,
      cedula: tr?.cedula ?? "",
      edad,
      sexo: tr?.sexo ?? null,
      empresa: tr?.empresas?.razon_social ?? "",
      empresaId: c.empresa_id ?? null, // empresa de la consulta (la del trabajador al atenderlo)
      cargo: (puestoConsulta as { nombre: string } | null)?.nombre ?? tr?.puestos?.nombre ?? "",
      riesgos: riesgosConsulta ?? riesgosCargo,
      riesgosCargo,
    },
    datos: {
      id: c.id,
      estado: c.estado,
      revision: c.revision ?? 1,
      copiadaDe: c.copiada_de ?? null,
      fecha: c.fecha,
      tipo: c.tipo,
      motivoId: c.motivo_id,
      motivoTexto: c.motivo_texto ?? "",
      especialidad: c.especialidad ?? "",
      enfermedadActual: c.enfermedad_actual ?? "",
      antecedentes: c.antecedentes ?? [],
      habitos: completarHabitos(Array.isArray(c.habitos) ? c.habitos : []),
      signos: c.signos_vitales ?? {},
      examenFuncional: c.examen_funcional ?? [],
      examenFisico: c.examen_fisico ?? [],
      paraclinicos: listaParaclinicos(c.paraclinicos),
      ...leerSeguimientoDx<DatosConsulta["diagnosticos"][number]>((diags ?? []).map((d) => ({ ...d, sistema: d.sistema ?? "" })), c.seguimiento_dx),
      aptitud: {
        clasificacion: apt?.clasificacion ?? "",
        observacion: apt?.observacion ?? "",
        limitaciones: apt?.limitaciones ?? [],
        vigenteHasta: apt?.vigente_hasta ?? "",
      },
      tratamiento: c.tratamiento ?? [],
      indicaciones: c.indicaciones ?? "",
      interconsultas: c.interconsultas ?? [],
      reposo: rep
        ? { activo: true, causa: rep.causa, ente: rep.ente_emisor, desde: rep.desde, hasta: rep.hasta, cie10: rep.cie10 ?? "",
            medicoExterno: rep.medico_externo ?? "", centroIvss: rep.centro_ivss ?? "", validadoIvss: rep.validado_ivss ?? false, observacion: rep.observacion ?? "",
            motivoClinico: rep.motivo_clinico ?? "" }
        : { activo: false, causa: "enfermedad_comun", ente: "servicio_medico", desde: c.fecha, hasta: c.fecha, cie10: "", medicoExterno: "", centroIvss: "", validadoIvss: false },
      reubicacion: c.reubicacion
        ? {
            activa: true, tipo: c.reubicacion.tipo === "definitiva" ? "definitiva" : "temporal", puestoActual: c.reubicacion.puesto_actual ?? "", puestoPropuesto: c.reubicacion.puesto_propuesto ?? "",
            desde: c.reubicacion.desde ?? c.fecha, hasta: c.reubicacion.hasta ?? "", motivo: c.reubicacion.motivo ?? "", restricciones: c.reubicacion.restricciones ?? "", resultado: c.reubicacion.resultado ?? "",
          }
        : { activa: false, tipo: "temporal", puestoActual: "", puestoPropuesto: "", desde: c.fecha, hasta: "", motivo: "", restricciones: "", resultado: "" },
      informeLibre: { titulo: c.informe_libre?.titulo ?? "", dirigidoA: c.informe_libre?.dirigido_a ?? "", cuerpo: c.informe_libre?.cuerpo ?? "" },
      conclusiones: c.conclusiones ?? "",
      recomendacionesEmpresa: c.recomendaciones_empresa ?? "",
      recomendacionesTrabajador: c.recomendaciones_trabajador ?? "",
      observacionPrivada: c.observacion_privada ?? "",
      autorizaPaciente: autorizacionDeConsulta(c),
      sano: c.sano ?? false,
      potencialDiscapacidad: c.potencial_discapacidad ?? false,
      discapacidadNota: c.discapacidad_nota ?? "",
      riesgos: riesgosConsulta,
      condicion: limpiarCondicion(c.condicion),
      consultaRapida: c.consulta_rapida === true,
    },
  };
}

// Versiones firmadas anteriores de una consulta corregida (la más reciente primero). Solo personal clínico (RLS).
export type VersionConsulta = { revision: number; firmadaEn: string | null; motivo: string; reabiertaEn: string; por: string };

export async function listarVersiones(consultaId: string): Promise<VersionConsulta[]> {
  if (!supabaseConfigurado) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("consultas_versiones").select("revision, firmada_en, motivo, reabierta_en, reabierta_por")
    .eq("consulta_id", consultaId).order("revision", { ascending: false });
  const ids = [...new Set((data ?? []).map((v) => v.reabierta_por))];
  const { data: perfiles } = ids.length ? await supabase.from("firmantes_consultas").select("id, nombre_completo").in("id", ids) : { data: [] };
  const nombre = new Map((perfiles ?? []).map((p) => [p.id, p.nombre_completo as string]));
  return (data ?? []).map((v) => ({ revision: v.revision, firmadaEn: v.firmada_en, motivo: v.motivo, reabiertaEn: v.reabierta_en, por: nombre.get(v.reabierta_por) ?? "Usuario" }));
}

// Historial del trabajador para la consulta: signos de consultas anteriores (cerradas o firmadas, las más
// recientes) y reposos de los últimos dos años, sin los de esta consulta. Solo personal clínico (RLS).
// tratamientoAnterior: el de la última consulta con medicinas (para «Repetir tratamiento» en controles y crónicos)
export type TratamientoAnterior = { fecha: string; tratamiento: Medicamento[]; indicaciones: string };
// Evaluación anterior que se puede copiar (solo lo permitido: antecedentes, hábitos y examen; Analizar, 30-oct)
export type EvaluacionAnterior = {
  id: string; fecha: string; motivo: string; motivoNombre: string; clasificacion: string; diagnosticos: number; sano: boolean;
  antecedentes: DatosConsulta["antecedentes"]; habitos: DatosConsulta["habitos"]; examenFuncional: DatosConsulta["examenFuncional"]; examenFisico: DatosConsulta["examenFisico"];
};
export type HistorialConsulta = { mediciones: MedicionSignos[]; reposos: ReposoPrevio[]; discapacidadRegistrada: boolean; tratamientoAnterior?: TratamientoAnterior | null; evaluaciones?: EvaluacionAnterior[]; fuentesDx?: AnteriorDx[] | null; horaInicio?: string; planesDx?: AlertaDx[] };

export async function historialConsulta(trabajadorId: string, consultaId: string): Promise<HistorialConsulta> {
  const vacio = { mediciones: [], reposos: [], discapacidadRegistrada: false };
  if (!supabaseConfigurado) return vacio;
  const supabase = await crearClienteServidor();
  const hace2Anios = sumarDias(hoyCaracas(), -730);
  const [{ data: cs }, { data: rs }, { data: t }, { data: ev }] = await Promise.all([
    supabase.from("consultas").select("fecha, signos_vitales, tratamiento, indicaciones").eq("trabajador_id", trabajadorId).neq("estado", "borrador").neq("id", consultaId)
      .order("fecha", { ascending: false }).order("hora_inicio", { ascending: false }).limit(24),
    supabase.from("reposos").select("consulta_id, desde, hasta, causa, ente_emisor").eq("trabajador_id", trabajadorId).gte("hasta", hace2Anios)
      .order("desde", { ascending: false }).limit(60),
    supabase.from("trabajadores_salud").select("discapacidad").eq("id", trabajadorId).maybeSingle(),
    // Últimas evaluaciones preventivas cerradas o firmadas con aptitud: la consulta nueva ofrece copiar la que toca
    supabase.from("consultas").select("id, fecha, sano, antecedentes, habitos, examen_funcional, examen_fisico, motivo:lista_items(codigo, nombre, grupo), aptitudes(clasificacion), diagnosticos(id)")
      .eq("trabajador_id", trabajadorId).neq("estado", "borrador").neq("id", consultaId)
      .order("fecha", { ascending: false }).order("hora_inicio", { ascending: false }).limit(12),
  ]);
  return {
    mediciones: (cs ?? []).filter((c) => c.signos_vitales && Object.keys(c.signos_vitales).length).map((c) => ({ fecha: c.fecha, signos: c.signos_vitales })).reverse(),
    reposos: (rs ?? []).filter((r) => r.consulta_id !== consultaId)
      .map((r) => ({ consultaId: r.consulta_id, desde: r.desde, hasta: r.hasta, causa: r.causa, ente: r.ente_emisor })),
    discapacidadRegistrada: t?.discapacidad ?? false,
    tratamientoAnterior: ((c) => (c ? { fecha: c.fecha, tratamiento: c.tratamiento as Medicamento[], indicaciones: c.indicaciones ?? "" } : null))(
      (cs ?? []).find((c) => Array.isArray(c.tratamiento) && (c.tratamiento as Medicamento[]).some((m) => m?.medicina?.trim()))),
    evaluaciones: (ev ?? []).flatMap((c) => {
      const m = c.motivo as unknown as { codigo: string | null; nombre: string; grupo: string | null } | null;
      const a = (Array.isArray(c.aptitudes) ? c.aptitudes[0] : c.aptitudes) as { clasificacion: string } | null;
      if (m?.grupo !== "preventivo" || !a?.clasificacion) return [];
      return [{ id: c.id, fecha: c.fecha, motivo: m.codigo ?? "", motivoNombre: m.nombre, clasificacion: a.clasificacion,
        diagnosticos: (c.diagnosticos as unknown[] | null)?.length ?? 0, sano: !!c.sano,
        antecedentes: c.antecedentes ?? [], habitos: Array.isArray(c.habitos) ? c.habitos : [],
        examenFuncional: c.examen_funcional ?? [], examenFisico: c.examen_fisico ?? [] }];
    }).slice(0, 4),
  };
}
