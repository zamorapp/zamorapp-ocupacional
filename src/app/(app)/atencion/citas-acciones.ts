"use server";

import { admiteActividad } from "@/lib/candados";
import { revalidatePath } from "next/cache";
import type { EstadoCita } from "@/lib/citas";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { ahora, hoyCaracas, sumarDias } from "@/lib/fecha";
import { supabaseConfigurado } from "@/lib/config";
import type { ModoPropuesta } from "@/lib/propuesta";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { idCitaDeArchivo, vinculoCita } from "@/lib/cita-lote-id";

export type Resultado = { ok: boolean; mensaje: string };
export type ResultadoAlta = { ok: false; mensaje: string } | {
  ok: true; mensaje: string; fecha: string; hora: string | null;
  estado: "agendada" | "provisional" | "en_espera";
  citaId?: string;
  vinculo?: string;
};

const calendario = new Intl.DateTimeFormat("es-VE", {
  weekday: "long", day: "numeric", month: "long", timeZone: "America/Caracas",
});

function diaYHora(fecha: string, hora: string | null) {
  const dia = calendario.format(new Date(fecha + "T12:00:00Z")).replace(",", "");
  const anio = fecha.slice(0, 4) === hoyCaracas().slice(0, 4) ? "" : " de " + fecha.slice(0, 4);
  if (!hora) return `${dia}${anio}, sin hora asignada.`;
  const h = Number(hora.slice(0, 2));
  const reloj = h % 12 || 12;
  return `${dia}${anio} a ${reloj === 1 ? "la" : "las"} ${reloj}:${hora.slice(3, 5)} ${h < 12 ? "a. m." : "p. m."}`;
}

const texto = (d: FormData, k: string) => String(d.get(k) ?? "").trim() || null;

export async function crearCita(_: Resultado | null, datos: FormData): Promise<ResultadoAlta> {
  return guardarCita(datos);
}

export async function crearCitaEnEmpresa(empresaId: string, _: Resultado | null, datos: FormData): Promise<ResultadoAlta> {
  if (!empresaId) return { ok: false, mensaje: "No se indicó la empresa de la cita." };
  return guardarCita(datos, empresaId);
}

async function guardarCita(datos: FormData, empresaId?: string): Promise<ResultadoAlta> {
  const sesion = await obtenerSesion();
  if (!admiteActividad(sesion, "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (sesion.demo || !sesion.orgId) return { ok: false, mensaje: "Conecta Supabase para registrar citas." };
  const trabajadorId = texto(datos, "trabajador_id");
  const fecha = texto(datos, "fecha");
  if (!trabajadorId) return { ok: false, mensaje: "Elige el paciente." };
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(Date.parse(fecha + "T12:00:00Z")) || sumarDias(fecha, 0) !== fecha) {
    return { ok: false, mensaje: "Indica una fecha válida." };
  }
  const hora = texto(datos, "hora");
  if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { ok: false, mensaje: "Indica una hora válida." };

  const supabase = await crearClienteServidor();
  const { data: t } = await supabase.from("trabajadores").select("empresa_id").eq("org_id", sesion.orgId).eq("id", trabajadorId).single();
  if (!t) return { ok: false, mensaje: "Paciente no encontrado." };
  if (empresaId && t.empresa_id !== empresaId) return { ok: false, mensaje: "El paciente ya no pertenece a esta empresa. Vuelve a buscarlo." };
  // "Llegó ahora": entra directo a la cola de espera
  const llegoYa = datos.get("en_espera") === "on";
  // Provisional (espera el sí de la empresa): sale en «Citas por confirmar» hasta confirmarla o eliminarla
  const porConfirmar = !llegoYa && datos.get("por_confirmar") === "on";
  const estado = llegoYa ? "en_espera" : porConfirmar ? "provisional" : "agendada";
  const motivo = texto(datos, "motivo_id");
  // Un formulario conserva su clave al reintentar. El identificador se calcula aquí
  // con la cuenta y el ámbito efectivos, nunca se acepta el de una cita ajena.
  const intento = texto(datos, "intento");
  if (intento && !/^[a-f0-9]{32}$/.test(intento)) return { ok: false, mensaje: "Vuelve a abrir el formulario de cita." };
  const clave = ["individual", sesion.usuarioId, t.empresa_id, estado, intento ?? crypto.randomUUID()].join(":");
  const id = idCitaDeArchivo(sesion.orgId, clave, 1, trabajadorId, fecha, hora, motivo);
  const { error } = await supabase.from("citas").insert({
    id,
    org_id: sesion.orgId,
    empresa_id: t.empresa_id,
    trabajador_id: trabajadorId,
    fecha, hora,
    motivo_id: motivo,
    observacion: texto(datos, "observacion"),
    ...(porConfirmar ? { por_confirmar: true } : {}),
    ...(llegoYa ? { estado: "en_espera", llegada: new Date(ahora()).toISOString() } : {}),
  });
  if (error?.code === "23505") {
    // Repetición tras un corte. Comprobar la fila con la sesión actual, sin
    // modificarla ni dar por buena otra reserva que haya cambiado de horario.
    const anterior = supabase.from("citas").select("id")
      .eq("id", id).eq("org_id", sesion.orgId).eq("empresa_id", t.empresa_id)
      .eq("creado_por", sesion.usuarioId).eq("trabajador_id", trabajadorId)
      .eq("fecha", fecha).eq("estado", llegoYa ? "en_espera" : "citado").eq("por_confirmar", porConfirmar);
    const { data } = await (hora ? anterior.eq("hora", hora) : anterior.is("hora", null)).maybeSingle();
    if (data?.id !== id) return { ok: false, mensaje: "Revisa la agenda antes de volver a guardar esta cita." };
  } else if (error) {
    return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite agendar citas." : "No se pudo confirmar la cita. Revisa la agenda antes de reintentar." };
  }
  revalidatePath("/", "layout");
  const mensaje = llegoYa ? "Paciente en la cola de espera."
    : `${porConfirmar ? "Cita provisional" : "Cita agendada"} para el ${diaYHora(fecha, hora)}`;
  return {
    ok: true, estado, fecha, hora, mensaje,
    ...(sesion.titularAdministrativo && sesion.rol === "administrador" ? { citaId: id, vinculo: vinculoCita(id, trabajadorId, t.empresa_id, false) } : {}),
  };
}

export async function cambiarEstadoCita(id: string, estado: "en_espera" | "no_asistio" | "cancelada", fecha: string, hora: string | null): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!["en_espera", "no_asistio", "cancelada"].includes(estado)) return { ok: false, mensaje: "Elige una acción de la cola." };
  const supabase = await crearClienteServidor();
  const cambio = supabase
    .from("citas")
    .update({ estado, ...(estado === "en_espera" ? { llegada: new Date(ahora()).toISOString() } : {}) })
    .eq("id", id).eq("estado", "citado").eq("fecha", fecha);
  const { data, error } = await (hora === null ? cambio.is("hora", null) : cambio.eq("hora", hora)).select("id");
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  if (!data?.length) return { ok: false, mensaje: "La cita cambió o ya no está disponible. Revisa la cola actualizada." };
  return { ok: true, mensaje: "" };
}

export type FilaCitaLote = { fila: number; trabajadorId: string; fecha: string; hora: string | null; motivoId: string | null };
export type ResultadoCitasLote = Resultado & { porFila?: Record<number, "Agendada" | "Ya registrada" | "Por verificar" | "Sin procesar"> };

export async function importarCitas(filas: FilaCitaLote[], archivo: string): Promise<ResultadoCitasLote> {
  const sesion = await obtenerSesion();
  if (!admiteActividad(sesion, "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (sesion.demo || !sesion.orgId) return { ok: false, mensaje: "Conecta Supabase para registrar citas." };
  if (!filas.length) return { ok: false, mensaje: "No hay filas válidas." };
  if (!/^[0-9a-f]{64}$/.test(archivo) || filas.some(f => !Number.isSafeInteger(f.fila) || f.fila < 2) || new Set(filas.map(f => f.fila)).size !== filas.length)
    return { ok: false, mensaje: "Vuelve a seleccionar el archivo para verificar las filas." };
  const supabase = await crearClienteServidor();
  const ids = [...new Set(filas.map((f) => f.trabajadorId))];
  const empresaDe = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase.from("trabajadores").select("id, empresa_id").eq("org_id", sesion.orgId).in("id", ids.slice(i, i + 100));
    if (error) return { ok: false, mensaje: "Falló la verificación de pacientes. Reintenta el lote." };
    for (const t of data ?? []) empresaDe.set(t.id, t.empresa_id);
  }
  const faltan = filas.filter(f => !empresaDe.has(f.trabajadorId));
  if (faltan.length) return { ok: false, mensaje: `No se agendó el lote. Revisa el acceso a los pacientes de las filas ${faltan.map(f => f.fila).join(", ")}.` };
  const orgId = sesion.orgId;
  const registros = filas.map(f => ({
    id: idCitaDeArchivo(orgId, archivo, f.fila, f.trabajadorId, f.fecha, f.hora, f.motivoId),
    org_id: orgId,
    empresa_id: empresaDe.get(f.trabajadorId)!,
    trabajador_id: f.trabajadorId,
    fecha: f.fecha,
    hora: f.hora,
    motivo_id: f.motivoId,
    origen: "lote" as const,
  }));
  const porFila: NonNullable<ResultadoCitasLote["porFila"]> = {};
  let creadas = 0;
  for (let i = 0; i < registros.length; i += 100) {
    const bloque = registros.slice(i, i + 100);
    const { data, error } = await supabase.from("citas").upsert(bloque, { onConflict: "id", ignoreDuplicates: true }).select("id");
    if (error || !data) {
      for (let j = i; j < filas.length; j++) porFila[filas[j].fila] = j < i + bloque.length ? "Por verificar" : "Sin procesar";
      revalidatePath("/", "layout");
      return { ok: false, porFila, mensaje: `No se confirmó el bloque desde la fila ${filas[i].fila}. Revisa el detalle y reintenta el mismo archivo.` };
    }
    const nuevas = new Set(data.map(c => c.id));
    creadas += nuevas.size;
    bloque.forEach((c, j) => { porFila[filas[i + j].fila] = nuevas.has(c.id) ? "Agendada" : "Ya registrada"; });
  }
  revalidatePath("/", "layout");
  return { ok: true, porFila, mensaje: `${creadas} citas agendadas. ${registros.length - creadas} filas ya estaban registradas.` };
}

// Busca trabajadores por cédula para validar la carga por lote
export async function trabajadoresPorCedula(cedulas: string[]): Promise<{ pacientes: Record<string, { id: string; nombre: string }>; error?: string }> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { pacientes: {}, error: "Sin permiso para citas." };
  if (!cedulas.length) return { pacientes: {} };
  const sesion = await obtenerSesion();
  if (!sesion.orgId || sesion.demo) return { pacientes: {}, error: "Conecta la organización para verificar los pacientes." };
  const supabase = await crearClienteServidor();
  const salida: Record<string, { id: string; nombre: string }> = {};
  for (let i = 0; i < cedulas.length; i += 100) {
    const { data, error } = await supabase.from("trabajadores").select("id, cedula, nombres, apellidos").eq("org_id", sesion.orgId).in("cedula", cedulas.slice(i, i + 100));
    if (error) return { pacientes: {}, error: "No se pudo verificar la lista de pacientes. Vuelve a seleccionar el archivo." };
    for (const t of data ?? []) salida[t.cedula] = { id: t.id, nombre: `${t.nombres} ${t.apellidos}` };
  }
  return { pacientes: salida };
}

// ─── Disponibilidad (20261030790000) ───────────────────────

export type PropuestaNueva = { fecha: string; modo: ModoPropuesta; desde: string; hasta: string | null; nota: string | null };

// «Proponer otra hora»: queda en la misma solicitud; RR. HH. recibe el aviso en la campana, su celular y su correo.
// Se escribe por la tabla: en el escritorio funciona sin internet y sube con la sincronía.
export async function proponerHora(ids: string[], p: PropuestaNueva): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!ids.length) return { ok: false, mensaje: "Nada que proponer." };
  if (!p.fecha || !p.desde) return { ok: false, mensaje: "Indica el día y la hora." };
  if (p.fecha < hoyCaracas()) return { ok: false, mensaje: "Ese día ya pasó." };
  if (p.modo === "rango" && (!p.hasta || p.hasta <= p.desde)) return { ok: false, mensaje: "La hora final debe ser después de la inicial." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({
    propuesta_fecha: p.fecha,
    propuesta_desde: p.desde,
    propuesta_hasta: p.modo === "rango" ? p.hasta : null,
    propuesta_modo: p.modo,
    propuesta_nota: p.nota?.trim().slice(0, 300) || null,
  }).in("id", ids).eq("estado", "solicitada");
  if (error) return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite proponer horas." : error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "Propuesta enviada a RR. HH." };
}

export async function anularPropuesta(id: string): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({ propuesta_fecha: null }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// «Reintentar ahora» el correo de una propuesta que no salió: vuelve a quedar pendiente (3 intentos nuevos) y se
// despierta la ruta de avisos para que salga ya, sin esperar el latido de 15 minutos.
export async function reintentarCorreoPropuesta(ids: string[]): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!supabaseConfigurado) return { ok: true, mensaje: "" };
  if (!ids.length || ids.length > 200) return { ok: false, mensaje: "Nada que reintentar" };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas")
    .update({ propuesta_correo_estado: null, propuesta_correo_intentos: 0, propuesta_correo_error: null })
    .in("id", ids).eq("propuesta_correo_estado", "fallido");
  if (error) return { ok: false, mensaje: error.message };
  if (process.env.NEXT_PUBLIC_ESCRITORIO !== "1") {
    await fetch(`${URL_PUBLICA}/api/avisos/campana`, { cache: "no-store" }).catch(() => {});
  }
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// Aviso de choque: solo informa (otras citas a esa hora, bloqueos, fuera del horario). Nunca impide confirmar.
export async function choquesAgenda(fecha: string, hora: string | null, excluir: string | null): Promise<string[]> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return [];
  if (!fecha) return [];
  if (!supabaseConfigurado) return hora === "08:00" ? ["2 citas de Empresa demo a esa hora"] : [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("choques_agenda", { p_fecha: fecha, p_hora: hora || null, p_excluir: excluir });
  return (data as string[] | null) ?? [];
}

export type Agenda = { configurado: boolean; horas?: { hora: string; libres: number }[]; dias?: { fecha: string; libres: number }[] };

// Horas libres de un día y próximos días con cupo (solo cifras): para RR. HH. al pedir y para el servicio al proponer
export async function agendaDelDia(empresaId: string, fecha: string): Promise<Agenda> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { configurado: false };
  if (!supabaseConfigurado) return { configurado: true, horas: ["08:00", "08:30", "09:00", "09:30", "10:00"].map((hora, i) => ({ hora, libres: [0, 1, 2, 2, 1][i] })) };
  if (!empresaId || !fecha) return { configurado: false };
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("agenda_portal", { p_empresa: empresaId, p_fecha: fecha });
  return (data as Agenda | null) ?? { configurado: false };
}

// Confirmar o reprogramar de una vez todos los trabajadores de una misma solicitud
export async function confirmarSolicitudes(ids: string[], fecha: string, hora: string | null): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!ids.length || !fecha) return { ok: false, mensaje: "Indica el día." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({ estado: "citado", fecha, hora: hora || null, propuesta_fecha: null }).in("id", ids).eq("estado", "solicitada");
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

export async function rechazarSolicitudes(ids: string[]): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!ids.length) return { ok: false, mensaje: "Nada que rechazar." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({ estado: "cancelada", propuesta_fecha: null }).in("id", ids).eq("estado", "solicitada");
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// ─── Citas por confirmar (Inicio › «Citas por confirmar», 20261030940000) ───
// Confirmar: la provisional pasa a la agenda normal; la pedida por la empresa queda citada en su día y hora.
export async function confirmarCitaPendiente(id: string): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("citas").select("estado").eq("id", id).maybeSingle();
  if (error || !data) return { ok: false, mensaje: error?.message ?? "La cita ya no existe." };
  const cambio = data.estado === "solicitada" ? { estado: "citado", propuesta_fecha: null, por_confirmar: false } : { por_confirmar: false };
  const { error: e } = await supabase.from("citas").update(cambio).eq("id", id).in("estado", ["citado", "solicitada"]);
  if (e) return { ok: false, mensaje: e.code === "42501" ? "Tu rol no permite confirmar citas." : e.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// Eliminar = cancelar (queda en el historial de la agenda; «Deshacer» la devuelve tal como estaba)
export async function eliminarCitaPendiente(id: string): Promise<Resultado & { antes?: "citado" | "solicitada" }> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("citas").select("estado").eq("id", id).maybeSingle();
  if (!data || !["citado", "solicitada"].includes(data.estado)) return { ok: false, mensaje: "La cita ya cambió: recarga la página." };
  const { error } = await supabase.from("citas").update({ estado: "cancelada", propuesta_fecha: null }).eq("id", id).eq("estado", data.estado);
  if (error) return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite eliminar citas." : error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "", antes: data.estado };
}

export async function deshacerEliminarCita(id: string, antes: "citado" | "solicitada"): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({ estado: antes }).eq("id", id).eq("estado", "cancelada");
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// Cambiar fecha (sobre todo de las vencidas): sigue por confirmar hasta que la confirmes
export async function cambiarFechaCitaPendiente(id: string, fecha: string, hora: string | null): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { ok: false, mensaje: "Indica el día." };
  if (fecha < hoyCaracas()) return { ok: false, mensaje: "Elige hoy o un día que venga." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").update({ fecha, hora: hora || null }).eq("id", id).in("estado", ["citado", "solicitada"]);
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// ─── Posponer (pedido de Cesar, 16-nov-2026) ───
// Una consulta que no se dio (en espera, en consulta o sin cerrar) vuelve a «Citados» en el día y la hora que elijas.
// Los recordatorios se mueven solos (salen de la fecha de la cita) y RR. HH. recibe «Cita reprogramada» (969).
// El borrador de la consulta NO se borra: queda enlazado a la cita y ese día «Atender» lo retoma.
type EstadoPospuesto = "citado" | "en_espera" | "en_consulta" | "no_asistio";
export type Pospuesta = {
  citaId: string;
  creada: boolean;
  antes: { fecha: string; hora: string | null; estado: EstadoPospuesto; llegada: string | null; consultaId: string | null } | null;
  texto: string;
};
const SE_POSPONE: EstadoPospuesto[] = ["citado", "en_espera", "en_consulta", "no_asistio"];

export async function posponerConsulta(p: { citaId?: string; consultaId?: string; fecha: string; hora: string | null }): Promise<Resultado & { pospuesta?: Pospuesta }> {
  const sesion = await obtenerSesion();
  if (!admiteActividad(sesion, "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  if (sesion.demo || !sesion.orgId) return { ok: false, mensaje: "Conecta Supabase para posponer consultas." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.fecha)) return { ok: false, mensaje: "Indica el día." };
  if (p.fecha < hoyCaracas()) return { ok: false, mensaje: "Elige hoy o un día que venga." };
  const hora = p.hora && /^\d{2}:\d{2}/.test(p.hora) ? p.hora.slice(0, 5) : null;
  const supabase = await crearClienteServidor();
  type FilaCita = { id: string; fecha: string; hora: string | null; estado: EstadoCita; llegada: string | null; consulta_id: string | null; trabajador_id: string };
  const CAMPOS = "id, fecha, hora, estado, llegada, consulta_id, trabajador_id";

  let cita: FilaCita | null = null;
  let consulta: { id: string; estado: string; trabajador_id: string; empresa_id: string; motivo_id: string | null; fecha: string } | null = null;
  const leerConsulta = async (id: string) =>
    (await supabase.from("consultas").select("id, estado, trabajador_id, empresa_id, motivo_id, fecha").eq("id", id).maybeSingle()).data;

  if (p.citaId) {
    cita = (await supabase.from("citas").select(CAMPOS).eq("id", p.citaId).maybeSingle()).data as FilaCita | null;
    if (!cita) return { ok: false, mensaje: "La cita ya no existe: recarga la página." };
    if (cita.consulta_id && sesion.clinico) consulta = await leerConsulta(cita.consulta_id);
    // Cita «en consulta» que perdió el enlace con su consulta (16-nov): se busca el borrador de ese día del paciente
    if (!cita.consulta_id && cita.estado === "en_consulta" && sesion.clinico) {
      consulta = (await supabase.from("consultas").select("id, estado, trabajador_id, empresa_id, motivo_id, fecha")
        .eq("trabajador_id", cita.trabajador_id).eq("fecha", cita.fecha).eq("estado", "borrador").is("origen", null)
        .order("creado_en", { ascending: false }).limit(1).maybeSingle()).data;
    }
  } else if (p.consultaId) {
    consulta = await leerConsulta(p.consultaId);
    if (!consulta) return { ok: false, mensaje: "La consulta ya no existe: recarga la página." };
    // Su cita: la enlazada; si no, la de ese día que quedó en espera o en consulta sin enlace; si no hay, se crea una
    cita = (await supabase.from("citas").select(CAMPOS).eq("consulta_id", consulta.id).in("estado", SE_POSPONE)
      .order("fecha", { ascending: false }).limit(1).maybeSingle()).data as FilaCita | null
      ?? (await supabase.from("citas").select(CAMPOS).eq("trabajador_id", consulta.trabajador_id).eq("fecha", consulta.fecha)
        .in("estado", ["en_espera", "en_consulta"]).is("consulta_id", null).limit(1).maybeSingle()).data as FilaCita | null;
  } else return { ok: false, mensaje: "Nada que posponer." };

  if (cita && !SE_POSPONE.includes(cita.estado as EstadoPospuesto)) return { ok: false, mensaje: "Esa cita ya terminó: no se pospone." };
  if (consulta && consulta.estado !== "borrador") return { ok: false, mensaje: "Esa consulta ya se cerró: no se pospone." };

  const cuando = `${p.fecha.split("-").reverse().join("/")}${hora ? ` a las ${hora}` : ""}`;
  if (cita) {
    const cambio = supabase.from("citas")
      .update({ fecha: p.fecha, hora, estado: "citado", llegada: null, consulta_id: consulta?.id ?? cita.consulta_id })
      .eq("id", cita.id).eq("estado", cita.estado).eq("fecha", cita.fecha);
    const { data, error } = await (cita.hora === null ? cambio.is("hora", null) : cambio.eq("hora", cita.hora)).select("id");
    if (error) return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite mover citas." : error.message };
    if (!data?.length) return { ok: false, mensaje: "La cita cambió mientras tanto: recarga la página." };
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "", pospuesta: {
      citaId: cita.id, creada: false, texto: cuando,
      antes: { fecha: cita.fecha, hora: cita.hora?.slice(0, 5) ?? null, estado: cita.estado as EstadoPospuesto, llegada: cita.llegada, consultaId: cita.consulta_id },
    } };
  }
  // Consulta abierta sin cita (la abrieron desde el buscador): se le crea su cita, ya enlazada al borrador
  const { data, error } = await supabase.from("citas").insert({
    org_id: sesion.orgId, empresa_id: consulta!.empresa_id, trabajador_id: consulta!.trabajador_id, motivo_id: consulta!.motivo_id,
    fecha: p.fecha, hora, consulta_id: consulta!.id,
  }).select("id").single();
  if (error) return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite agendar citas." : error.message };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "", pospuesta: { citaId: data.id, creada: true, antes: null, texto: cuando } };
}

// «Deshacer» (10 s): la cita vuelve tal como estaba; la que se creó al posponer se cancela
export async function deshacerPosponer(p: Pospuesta): Promise<Resultado> {
  if (!admiteActividad(await obtenerSesion(), "citas")) return { ok: false, mensaje: "Esta actividad está bloqueada. Solicita autorización al titular." };
  // Lo que llega del navegador no se cree a ciegas: solo se vuelve a un estado que se puede posponer
  if (!p.creada && (!p.antes || !SE_POSPONE.includes(p.antes.estado) || !/^\d{4}-\d{2}-\d{2}$/.test(p.antes.fecha))) {
    return { ok: false, mensaje: "No se pudo deshacer: recarga la página." };
  }
  const supabase = await crearClienteServidor();
  const cambio = p.creada || !p.antes
    ? { estado: "cancelada", consulta_id: null }
    : { fecha: p.antes.fecha, hora: p.antes.hora, estado: p.antes.estado, llegada: p.antes.llegada, consulta_id: p.antes.consultaId };
  const { data, error } = await supabase.from("citas").update(cambio).eq("id", p.citaId).eq("estado", "citado").select("id");
  if (error) return { ok: false, mensaje: error.message };
  if (!data?.length) return { ok: false, mensaje: "La cita ya cambió: no se pudo deshacer." };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}
