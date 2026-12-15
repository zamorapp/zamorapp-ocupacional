"use server";

import { sinAdministracion } from "@/lib/sesion-roles";
import { revalidatePath } from "next/cache";
import { cedulaNomina, type FilaNomina } from "@/lib/nomina";
import { dma, type RevisionDepuracion } from "@/lib/depurar-nomina";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { hoyCaracas } from "@/lib/fecha";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { aplicarParteNomina, deshacerNomina, type Deshecho } from "../../pacientes/importar/acciones-nomina";

// Lado de Cesar del enlace de RR. HH. para depurar la nómina (12-nov-2026). Administrador o personal de salud; la base
// lo vuelve a exigir. Confirmar usa aplicar_nomina (la misma de «Actualizar nómina»): queda «Deshacer» ese día.

type R<T = object> = { ok: boolean; mensaje: string } & Partial<T>;
const UUID = /^[0-9a-f-]{36}$/i;

async function permiso() {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId) return "Conecta Supabase para usar el enlace de RR. HH.";
  if (sinAdministracion(sesion.rol, sesion.titularAdministrativo) || !(sesion.clinico || sesion.rol === "administrador")) return "Sin permiso para depurar la nómina.";
  return null;
}

const sinRed = (m: string) => /fetch|internet|503|network/i.test(m);

export async function revisionDepuracion(empresaId: string): Promise<RevisionDepuracion | null> {
  if (await permiso() || !UUID.test(empresaId)) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("revision_depuracion_nomina", { p_empresa: empresaId });
  return error ? null : (data as RevisionDepuracion | null);
}

/**
 * Crea el enlace para una persona de RR. HH. (su teléfono es la llave) o, si ya hay uno vigente y no se pide nuevo,
 * devuelve ese. nuevo=true: el anterior deja de servir; lo marcado se conserva. Arma el mensaje de WhatsApp.
 */
export async function crearEnlaceDepuracion(empresaId: string, empresa: string, nombre: string, telefono: string, nuevo = false): Promise<R<{ enlace: string; mensaje_wa: string }>> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  if (!UUID.test(empresaId)) return { ok: false, mensaje: "Elige la empresa." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("crear_depuracion_nomina", {
    p_empresa: empresaId, p_nombre: nombre.trim().slice(0, 120) || null, p_telefono: telefono.slice(0, 30), p_dias: 7, p_nuevo: nuevo,
  });
  if (error || typeof data !== "string") {
    return {
      ok: false,
      mensaje: error?.code === "23514" ? error.message
        : error && sinRed(error.message) ? "El enlace vive en la nube: hace falta internet para crearlo." : "No se pudo crear el enlace: " + (error?.message ?? ""),
    };
  }
  revalidatePath(`/empresas/${empresaId}`);
  const enlace = `${URL_PUBLICA}/nomina/${data}`;
  const saludo = nombre.trim() ? `Buenos días, ${nombre.trim().split(" ")[0]}.` : "Buenos días.";
  const mensaje_wa = [
    `${saludo} Para poner al día la nómina de ${empresa} en nuestro servicio de salud ocupacional, le agradezco revisar esta lista:`,
    enlace,
    "",
    "1. En cada trabajador toque «Sigue» o «Ya no está».",
    "2. Si falta alguien, agréguelo con su nombre y apellido.",
    "3. Al terminar, toque «Enviar».",
    "",
    "Por seguridad le pedirá su número de teléfono y solo se abre en el teléfono donde lo abra primero. No necesita crear cuenta y se guarda solo. Vale 7 días.",
  ].join("\n");
  return { ok: true, mensaje: "", enlace, mensaje_wa };
}

/** «Permitir otro teléfono»: suelta el aparato amarrado y desbloquea. */
export async function liberarEnlaceDepuracion(empresaId: string, id: string): Promise<R> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  if (!UUID.test(id)) return { ok: false, mensaje: "Datos no válidos." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("liberar_depuracion_nomina", { p_id: id });
  revalidatePath(`/empresas/${empresaId}`);
  return error ? { ok: false, mensaje: "No se pudo: " + error.message } : { ok: true, mensaje: "Listo: RR. HH. puede abrir el enlace en otro teléfono (con su número)." };
}

export async function anularEnlaceDepuracion(empresaId: string, id: string): Promise<R> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  if (!UUID.test(id)) return { ok: false, mensaje: "Datos no válidos." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("anular_depuracion_nomina", { p_id: id });
  revalidatePath(`/empresas/${empresaId}`);
  return error ? { ok: false, mensaje: "No se pudo anular: " + error.message } : { ok: true, mensaje: "Enlace anulado: RR. HH. ya no puede abrirlo." };
}

/**
 * Confirmar lo que propuso RR. HH.: inactiva a los elegidos (agrupados por motivo, todos en un solo «Deshacer») y
 * agrega a la nómina a los nuevos con cédula. Todo sale de la revisión que se lee AQUÍ de la base, nunca del navegador:
 * el navegador solo dice cuáles de esa lista se quitan.
 * Las inactivaciones van en UNA sola llamada a la base (18-nov-2026: el ciclo de una RPC por motivo se colgaba en el
 * celular con 76 personas y no se guardaba nada). Los agregados, que son pocos, van encadenados al mismo lote.
 */
export async function confirmarDepuracion(empresaId: string, id: string, inactivar: string[], agregar: string[]): Promise<R<{ lote: string; inactivados: number; nuevos: number }>> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  if (!UUID.test(empresaId) || !UUID.test(id)) return { ok: false, mensaje: "Datos no válidos." };
  const rev = await revisionDepuracion(empresaId);
  if (!rev || rev.id !== id) return { ok: false, mensaje: "La revisión cambió. Recarga la página." };
  if (rev.estado === "aplicado" || rev.estado === "anulado") return { ok: false, mensaje: "Esta revisión ya se cerró." };
  if (rev.desde_portal && !rev.enviado_en) return { ok: false, mensaje: "RR. HH. todavía no ha enviado la revisión." };

  const elegidos = new Set(inactivar);
  const salen = rev.no_estan.filter((n) => n.en_nomina && elegidos.has(n.id));
  const excluir = rev.no_estan.filter((n) => n.en_nomina && !elegidos.has(n.id)).map((n) => n.id);
  const quieren = new Set(agregar);
  const nuevos: FilaNomina[] = rev.agregados
    .filter((a) => quieren.has(a.id) && a.cedula && !a.registrado)
    .map((a, i) => ({
      fila: i + 1, cedula: cedulaNomina(a.cedula) ?? a.cedula!, valida: Boolean(cedulaNomina(a.cedula)), sigue: true, avisos: [],
      datos: { nombres: a.nombres, apellidos: a.apellidos, ...(a.cargo ? { cargo: a.cargo } : {}) },
    }));
  const supabase = await crearClienteServidor();
  if (!salen.length && !nuevos.length) {
    if (!rev.desde_portal) return { ok: false, mensaje: "No hay nada marcado para confirmar." };
    const { error } = await supabase.rpc("cerrar_depuracion_nomina", { p_id: id, p_lote: null });
    if (error) return { ok: false, mensaje: "No se pudo cerrar la revisión. Vuelve a cargar la página." };
    revalidatePath(`/empresas/${empresaId}`);
    return { ok: true, mensaje: "Revisión cerrada sin cambios en la nómina." };
  }
  let lote: string | null = null;
  let inactivados = 0;
  let agregados = 0;
  let cerrada = false;
  // Una sola ida y vuelta: la base agrupa por motivo, inactiva y cierra
  if (salen.length) {
    const { data, error } = await supabase.rpc("aplicar_depuracion_nomina", { p_id: id, p_excluir: excluir });
    if (error) {
      return { ok: false, mensaje: sinRed(error.message) ? "Se perdió la conexión. Recarga la página y revisa si ya quedó aplicado antes de repetir." : "No se pudo confirmar: " + error.message };
    }
    const r = data as { lote: string | null; inactivados: number; cerrada: boolean } | null;
    lote = r?.lote ?? null;
    inactivados = r?.inactivados ?? 0;
    cerrada = Boolean(r?.cerrada);
  }
  // Los nuevos con cédula (pocos) se agregan al mismo lote
  if (nuevos.length) {
    const r = await aplicarParteNomina(empresaId, lote, `Enlace RR. HH. ${dma(hoyCaracas())}`, nuevos, { identidad: false, excluir: [] }, [], "");
    if (!r.ok || !r.parte) {
      return { ok: false, mensaje: (r.mensaje || "No se pudo agregar.") + (lote ? " Lo anterior sí quedó: puedes deshacerlo hoy." : ""), lote: lote ?? undefined };
    }
    lote = r.parte.lote;
    agregados = r.parte.nuevos;
  }
  if (!cerrada) await supabase.rpc("cerrar_depuracion_nomina", { p_id: id, p_lote: lote });
  revalidatePath(`/empresas/${empresaId}`);
  return {
    ok: true, lote: lote ?? undefined, inactivados, nuevos: agregados,
    mensaje: `Listo: ${inactivados} ${inactivados === 1 ? "inactivado" : "inactivados"} y ${agregados} ${agregados === 1 ? "agregado" : "agregados"} a la nómina.`,
  };
}

/** «Citar egreso» desde la revisión: cita con motivo Egreso para el día elegido (por defecto hoy), sin salir de la ficha. */
export async function citarEgreso(empresaId: string, trabajadorId: string, fecha: string): Promise<R> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  if (!UUID.test(empresaId) || !UUID.test(trabajadorId) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { ok: false, mensaje: "Datos no válidos." };
  if (fecha < hoyCaracas()) return { ok: false, mensaje: "Elige hoy o un día próximo." };
  const sesion = await obtenerSesion();
  const supabase = await crearClienteServidor();
  const [{ data: t }, { data: motivo }] = await Promise.all([
    supabase.from("trabajadores").select("empresa_id").eq("id", trabajadorId).maybeSingle(),
    // El motivo puede ser de la organización o de la lista base (org_id vacío): primero el propio
    supabase.from("lista_items").select("id").eq("lista", "motivo_consulta").eq("codigo", "EGR").eq("activo", true)
      .or(`org_id.eq.${sesion.orgId},org_id.is.null`).order("org_id", { ascending: true, nullsFirst: false }).limit(1).maybeSingle(),
  ]);
  if (!t || t.empresa_id !== empresaId) return { ok: false, mensaje: "Ese trabajador ya no es de esta empresa." };
  if (!motivo) return { ok: false, mensaje: "Falta el motivo «Egreso» en Configuración › Listas." };
  const { error } = await supabase.from("citas").insert({
    org_id: sesion.orgId, empresa_id: empresaId, trabajador_id: trabajadorId, fecha, motivo_id: motivo.id, observacion: "Egreso indicado por RR. HH.",
  });
  if (error) return { ok: false, mensaje: error.code === "42501" ? "Tu rol no permite agendar citas." : "No se pudo citar: " + error.message };
  revalidatePath(`/empresas/${empresaId}`);
  revalidatePath("/atencion");
  return { ok: true, mensaje: `Egreso citado para el ${dma(fecha)}.` };
}

export async function deshacerDepuracion(empresaId: string, lote: string): Promise<R<{ deshecho: Deshecho }>> {
  const p = await permiso();
  if (p) return { ok: false, mensaje: p };
  const r = await deshacerNomina(lote);
  revalidatePath(`/empresas/${empresaId}`);
  return r;
}
