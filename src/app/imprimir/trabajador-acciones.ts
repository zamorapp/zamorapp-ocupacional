"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { BOTONES_BIENESTAR } from "@/lib/bienestar";
import { DIETAS, dietaDe } from "@/lib/dietas";
import { copiaDeUrl, faltantesRecipe, obtenerDocumento, opcionesDeUrl, type DatosDocumento } from "@/lib/documentos";
import { REQUIERE_INTERNET_WHATSAPP, subirAhora } from "@/lib/envios";
import { ESCRITORIO } from "@/lib/escritorio-actualizar";
import { ahora } from "@/lib/fecha";
import { ETIQUETA_ESTADO_CONSULTA, type EstadoConsulta } from "@/lib/consultas-tipos";
import { todas } from "@/lib/paginar";
import { pdfDeRutas } from "@/lib/pdf-servidor";
import { tieneTratamiento } from "@/lib/recipe";
import { obtenerSesion } from "@/lib/sesion";
import { esRolEmpresa } from "@/lib/sesion-roles";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  consultaSegura,
  chatTrabajador,
  destinoConfirmado,
  DOCS_TRABAJADOR,
  esDocTrabajador,
  FRASES_POR_TANDA,
  inicioFrases,
  LISTA_FRASES,
  mensajeTrabajador,
  mostrarTelefono,
  opcionesPorDocumento,
  recomendacionesLaborales,
  telefonoTrabajador,
  textoWhatsApp,
  type DocTrabajador,
  type DocumentoSeleccionable,
  type TipoSeleccion,
  type Frase,
  type EnlaceEnviado,
  type EnvioTrabajador,
} from "@/lib/whatsapp-trabajador";

// «WhatsApp al trabajador» en la barra de impresión: el médico marca qué documentos de esta consulta van; cada uno se
// arma en PDF (con las opciones que dejó en su hoja) y todos quedan tras UN enlace de 7 días; sale un wa.me listo.
// Todo con la sesión del médico: la RLS y el trigger de enlaces_trabajador validan personal de salud, consulta, ruta y firma.

const URL_PUBLICA = (process.env.ZAMORAPP_URL_PUBLICA || "https://zamorapp-ocupacional.vercel.app").replace(/\/$/, "");
const hex = (b: Buffer) => "\\x" + b.toString("hex");
const MAX_PDF = 5 * 1024 * 1024;

type Trabajador = { cedula: string | null; id: string; nombres: string; apellidos: string; telefono: string | null };
type Consulta = { id: string; org_id: string; estado: string; revision: number; trabajador_id: string; trabajadores: Trabajador | null };

export type ConsultaParaEnvio = { id: string; fecha: string; hora: string; motivo: string; estado: string };

export async function consultasWhatsAppTrabajador(trabajadorId: string): Promise<ConsultaParaEnvio[]> {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.clinico || sesion.rol === "enfermeria" || esRolEmpresa(sesion.rol) || !/^[0-9a-f-]{36}$/i.test(trabajadorId)) return [];
  const supabase = await crearClienteServidor();
  const filas = await todas<{ id: string; fecha: string; hora_inicio: string; estado: EstadoConsulta; motivo: { nombre: string } | null }>((desde, hasta) =>
    supabase.from("consultas").select("id, fecha, hora_inicio, estado, motivo:lista_items(nombre)", { count: "exact" })
      .eq("trabajador_id", trabajadorId).order("fecha", { ascending: false }).order("hora_inicio", { ascending: false }).order("id").range(desde, hasta));
  const hora = new Intl.DateTimeFormat("es-VE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" });
  return filas.map((c) => ({ id: c.id, fecha: c.fecha, hora: hora.format(new Date(c.hora_inicio)), motivo: c.motivo?.nombre ?? "Sin motivo", estado: ETIQUETA_ESTADO_CONSULTA[c.estado] }));
}

async function cargar(consultaId: string) {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId) return { error: "No disponible en modo demo." } as const;
  if (!sesion.clinico || sesion.rol === "enfermeria" || esRolEmpresa(sesion.rol)) return { error: "Solo el personal médico envía documentos al trabajador." } as const;
  if (!/^[0-9a-f-]{36}$/i.test(consultaId)) return { error: "Consulta no válida." } as const;
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("consultas")
    .select("id, org_id, estado, revision, trabajador_id, trabajadores(id, nombres, apellidos, telefono, cedula)")
    .eq("id", consultaId).eq("org_id", sesion.orgId)
    .maybeSingle();
  const consulta = data as unknown as Consulta | null;
  if (!consulta?.trabajadores) return { error: "Consulta no encontrada." } as const;
  return { sesion, supabase, consulta, trabajador: consulta.trabajadores } as const;
}

// Qué documentos tienen contenido en esta consulta (los que no, se muestran desactivados con el motivo)
function disponibles(base: DatosDocumento): Partial<Record<DocTrabajador, string>> {
  const d = base.datos;
  const faltan: Partial<Record<DocTrabajador, string>> = {};
  if (!tieneTratamiento(d)) faltan.recipe = "sin tratamiento";
  else if (faltantesRecipe({ ...base, sin: opcionesDeUrl(undefined), copia: copiaDeUrl(undefined, base.org.ajustes) }).length) faltan.recipe = "faltan datos del récipe";
  if (!d.aptitud.clasificacion) faltan.constancia = "sin elegibilidad";
  if (!d.reposo.activo) faltan.reposo = "sin reposo";
  if (!d.paraclinicos.length) faltan.orden = "sin exámenes";
  if (!d.interconsultas.some((x) => x.especialidad?.trim())) faltan.referencia = "sin referencia";
  if (!/preoper/i.test(base.motivo?.nombre ?? d.motivoTexto)) faltan.preoperatoria = "la consulta no es preoperatoria";
  if (!d.informeLibre.cuerpo.trim()) faltan.libre = "sin informe personalizado";
  if (!d.reubicacion.activa) faltan.reubicacion = "sin reubicación indicada";
  if (!recomendacionesLaborales(d).tieneContenido) faltan["recomendaciones-laborales"] = "sin medidas ni recomendaciones registradas";
  return faltan;
}

// Tanda de frases que toca ahora: la posición avanza con los enlaces que la organización ya creó (sin escribir nada
// al elegir). Si la lista está vacía o apagada, el mensaje sale sin frase.
async function frasesQueTocan(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, orgId: string): Promise<Frase[]> {
  const activas = () => supabase.from("lista_items").select("nombre, datos").eq("org_id", orgId).eq("lista", LISTA_FRASES).eq("activo", true);
  const [{ count: total }, { count: enviados }] = await Promise.all([
    supabase.from("lista_items").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("lista", LISTA_FRASES).eq("activo", true),
    supabase.from("enlaces_trabajador").select("id", { count: "exact", head: true }),
  ]);
  if (!total) return [];
  const desde = inicioFrases(enviados ?? 0, total);
  const tanda = async (de: number, hasta: number) => (await activas().order("orden").order("id").range(de, hasta)).data ?? [];
  let filas = await tanda(desde, desde + FRASES_POR_TANDA - 1);
  if (filas.length < FRASES_POR_TANDA && total > filas.length) filas = filas.concat(await tanda(0, Math.min(FRASES_POR_TANDA - filas.length, total - filas.length) - 1));
  return filas.map((f) => {
    const autor = (f.datos as { autor?: unknown } | null)?.autor;
    return { texto: f.nombre, autor: typeof autor === "string" && autor.trim() ? autor : null };
  });
}

export type VersionParaEnvio = { revision: number; firmadaEn: string; anterior: boolean };
export type DatosWhatsAppTrabajador =
  | { consultaId: string; trabajadorId: string; telefono: string | null; nombre: string; firmada: boolean; revision: number | null; anterior: boolean; enCorreccion: boolean; fecha: string; versiones: VersionParaEnvio[]; noDisponibles: Partial<Record<DocTrabajador, string>>; opciones: Record<TipoSeleccion, DocumentoSeleccionable[]>; envios: EnvioTrabajador[]; frases: Frase[] }
  | { error: string };

export async function datosWhatsAppTrabajador(consultaId: string, solicitada?: number | null): Promise<DatosWhatsAppTrabajador> {
  const c = await cargar(consultaId);
  if ("error" in c) return { error: c.error! };
  const [{ data }, archivo, frases] = await Promise.all([
    c.supabase
      .from("enlaces_trabajador")
      .select("id, paquete, documento, telefono, con_cambios, creado_en, vence, revocado_en, enlaces_trabajador_aperturas(exito), acuses_documentos_trabajador(recibido_en, pdf_entregado_en)")
      .eq("consulta_id", consultaId)
      .order("creado_en", { ascending: false })
      .limit(60),
    c.supabase.from("consultas_versiones").select("revision, firmada_en").eq("consulta_id", consultaId)
      .not("firmada_en", "is", null).order("revision", { ascending: false }).limit(30),
    frasesQueTocan(c.supabase, c.consulta.org_id).catch(() => [] as Frase[]),
  ]);
  if (archivo.error) return { error: "No se pudieron leer las versiones firmadas. Vuelve a intentarlo." };
  const versiones: VersionParaEnvio[] = (archivo.data ?? []).map((v) => ({ revision: v.revision, firmadaEn: v.firmada_en, anterior: true }));
  if (c.consulta.estado === "firmada") versiones.unshift({ revision: c.consulta.revision, firmadaEn: "", anterior: false });
  const revision = solicitada === undefined ? (versiones[0]?.revision ?? null) : solicitada;
  const version = versiones.find((v) => v.revision === revision);
  if (revision !== null && !version) return { error: "No se encontró esa versión firmada." };
  const base = await obtenerDocumento(consultaId, revision ?? undefined);
  if (!base) return { error: "No se pudo leer la consulta o su versión firmada." };
  const docs: EnlaceEnviado[] = (data ?? []).map((e) => {
    const ap = (e.enlaces_trabajador_aperturas as unknown as { exito: boolean }[] | null) ?? [];
    const acuse = e.acuses_documentos_trabajador as unknown as { recibido_en: string | null; pdf_entregado_en: string | null } | null;
    return {
      id: e.id,
      paquete: e.paquete,
      documento: e.documento,
      telefono: e.telefono,
      creado: e.creado_en,
      vence: e.vence,
      anulado: Boolean(e.revocado_en),
      conCambios: Boolean(e.con_cambios),
      aperturas: ap.filter((a) => a.exito).length,
      fallos: ap.filter((a) => !a.exito).length,
      recibidoEn: acuse?.recibido_en ?? null,
      pdfEntregadoEn: acuse?.pdf_entregado_en ?? null,
    };
  });
  const envios = new Map<string, EnvioTrabajador>();
  for (const x of docs) {
    const k = x.paquete ?? x.id;
    const e = envios.get(k) ?? { paquete: k, telefono: x.telefono, creado: x.creado, vence: x.vence, docs: [] };
    e.docs.push(x);
    envios.set(k, e);
  }
  return {
    consultaId: c.consulta.id,
    trabajadorId: c.trabajador.id,
    telefono: telefonoTrabajador(c.trabajador.telefono),
    nombre: `${c.trabajador.nombres} ${c.trabajador.apellidos}`,
    firmada: base.datos.estado === "firmada",
    revision: base.datos.estado === "firmada" ? base.datos.revision : null,
    anterior: version?.anterior === true,
    enCorreccion: c.consulta.estado !== "firmada",
    fecha: base.datos.fecha,
    versiones,
    noDisponibles: disponibles(base),
    opciones: opcionesPorDocumento(base.datos),
    envios: [...envios.values()].slice(0, 10),
    frases,
  };
}

export type EntradaWhatsAppTrabajador = {
  consultaId: string;
  trabajadorId: string;
  telefonoConfirmado: string;
  revision?: number | null;
  documentos: { tipo: string; busqueda: string; seleccion?: number[]; temas?: string[]; dieta?: string }[];
  telefono: string;
  guardarTelefono: boolean;
  mensaje?: string;
  frase?: string;
};
export type ResultadoWhatsAppTrabajador = { ok: true; whatsapp: string; telefono: string; paquete: string; aviso?: string } | { ok: false; mensaje: string };

export async function enviarAlTrabajador(e: EntradaWhatsAppTrabajador): Promise<ResultadoWhatsAppTrabajador> {
  const elegidos = [...new Map(e.documentos.filter((d) => esDocTrabajador(d.tipo)).map((d) => [d.tipo as DocTrabajador, d])).entries()];
  if (!elegidos.length) return { ok: false, mensaje: "Marca al menos un documento." };
  const telefono = destinoConfirmado(e.telefono, e.telefonoConfirmado);
  if (!telefono) return { ok: false, mensaje: "Confirma que el celular corresponde al trabajador." };
  const c = await cargar(e.consultaId);
  if ("error" in c) return { ok: false, mensaje: c.error! };
  const { sesion, supabase, consulta, trabajador } = c;
  if (e.trabajadorId !== trabajador.id || consulta.trabajador_id !== trabajador.id)
    return { ok: false, mensaje: "El trabajador cambió. Vuelve a abrir el envío y revisa el destinatario." };
  if ((trabajador.cedula ?? "").replace(/\D/g, "").length < 4) return { ok: false, mensaje: "Revisa la cédula del trabajador antes de generar el enlace. Se necesitan cuatro dígitos." };
  if (e.revision != null && (!Number.isInteger(e.revision) || e.revision < 1 || e.revision > 999999999))
    return { ok: false, mensaje: "Versión de consulta no válida." };
  const base = await obtenerDocumento(consulta.id, e.revision ?? undefined);
  if (!base) return { ok: false, mensaje: "No se pudo leer la versión seleccionada. Vuelve a abrir el envío." };
  if (base.datos.estado !== "firmada" && elegidos.some(([t]) => DOCS_TRABAJADOR[t].clinico))
    return { ok: false, mensaje: "Firma la consulta antes de enviar documentos médicos. Las hojas de tensión, dieta y bienestar sí salen sin firmar." };
  const faltan = disponibles(base);
  const sinContenido = elegidos.filter(([t]) => faltan[t]);
  if (sinContenido.length)
    return { ok: false, mensaje: `Quita ${sinContenido.map(([t]) => `${DOCS_TRABAJADOR[t].corto} (${faltan[t]})`).join(", ")}.` };
  const opcionesDocumento = opcionesPorDocumento(base.datos);
  for (const [tipo, { seleccion, temas, dieta }] of elegidos) {
    if (dieta !== undefined && (tipo !== "dieta" || !DIETAS.some((plan) => plan.clave === dieta)))
      return { ok: false, mensaje: "Elige un plan de alimentación del catálogo." };
    if (temas !== undefined && (tipo !== "bienestar" || !Array.isArray(temas) || !temas.length ||
        temas.length > BOTONES_BIENESTAR.length || temas.some((clave) => !BOTONES_BIENESTAR.some((t) => t.clave === clave)))) {
      return { ok: false, mensaje: "Revisa los temas de bienestar y marca al menos uno." };
    }
    if (seleccion === undefined) continue;
    if ((tipo !== "orden" && tipo !== "referencia") || !Array.isArray(seleccion) || !seleccion.length ||
        seleccion.length > opcionesDocumento[tipo].length || seleccion.some((i) => !opcionesDocumento[tipo].some((o) => o.indice === i))) {
      return { ok: false, mensaje: "La selección de referencias o exámenes ya no coincide con esta consulta. Revisa los documentos." };
    }
  }

  // Escritorio: el enlace vive en la nube y apunta a la consulta y al trabajador; primero se suben si están solo en la PC
  if (ESCRITORIO) {
    const esperando = await subirAhora(supabase, [consulta.id, trabajador.id]);
    if (esperando === null) return { ok: false, mensaje: REQUIERE_INTERNET_WHATSAPP };
    if (esperando.length) return { ok: false, mensaje: "La consulta todavía no llegó a la nube. Espera un momento y vuelve a enviarlo." };
  }

  const rutas = elegidos.map(([tipo, { busqueda, seleccion, temas, dieta }]) => {
    const opciones = new URLSearchParams(consultaSegura(busqueda));
    if (base.datos.estado === "firmada") opciones.set("version", String(base.datos.revision));
    if (tipo === "orden") opciones.set("consulta", "1");
    if (seleccion) opciones.set("items", [...new Set(seleccion)].join(","));
    if (temas) opciones.set("tema", [...new Set(temas)].join(","));
    if (dieta) {
      if (dietaDe(opciones.get("dieta") ?? undefined).clave !== dieta) {
        opciones.delete("c");
        opciones.delete("plan");
      }
      opciones.set("dieta", dieta);
    }
    return `/imprimir/${tipo}/${consulta.id}${opciones.size ? "?" + opciones.toString() : ""}`;
  });
  let pdfs: Buffer[];
  try {
    pdfs = await pdfDeRutas(rutas);
  } catch (err) {
    return { ok: false, mensaje: `No se pudo preparar el PDF: ${(err as Error).message}` };
  }
  const malo = elegidos.findIndex((_, i) => !pdfs[i]?.length || pdfs[i].length > MAX_PDF);
  if (malo >= 0) return { ok: false, mensaje: `No se pudo preparar ${DOCS_TRABAJADOR[elegidos[malo][0]].corto} (vacío o de más de 5 MB).` };

  // Un token para el trabajador; cada documento guarda sha256(token:documento) y comparte «paquete»
  const token = randomBytes(32).toString("base64url");
  const paquete = randomUUID();
  const creados: string[] = [];
  const deshacer = async () => {
    if (creados.length) await supabase.from("enlaces_trabajador").update({ revocado_en: new Date(ahora()).toISOString() }).in("id", creados).select("id");
  };
  for (const [i, [tipo]] of elegidos.entries()) {
    const { data: enlace, error: err1 } = await supabase
      .from("enlaces_trabajador")
      .insert({
        org_id: consulta.org_id,
        trabajador_id: trabajador.id,
        consulta_id: consulta.id,
        documento: tipo,
        ruta: rutas[i],
        telefono,
        token_hash: hex(createHash("sha256").update(`${token}:${tipo}`).digest()),
        paquete,
        enviado_por: sesion.usuarioId,
      })
      .select("id")
      .single();
    if (err1 || !enlace) {
      await deshacer();
      return { ok: false, mensaje: `No se creó el enlace (${DOCS_TRABAJADOR[tipo].corto}): ${err1?.message ?? "sin respuesta"}` };
    }
    creados.push(enlace.id);
    const nombreArchivo = `${DOCS_TRABAJADOR[tipo].corto} - ${trabajador.nombres} ${trabajador.apellidos}.pdf`.replace(/[\\/:*?"<>|]/g, " ");
    const { error: err2 } = await supabase.from("enlaces_trabajador_archivos").insert({ enlace_id: enlace.id, nombre: nombreArchivo, contenido: hex(pdfs[i]) });
    if (err2) {
      await deshacer();
      return { ok: false, mensaje: `No se guardó el PDF (${DOCS_TRABAJADOR[tipo].corto}): ${err2.message}` };
    }
  }

  // El número queda en la ficha solo si el médico lo pide (no bloquea el envío si falla)
  let aviso: string | undefined;
  if (e.guardarTelefono === true && telefonoTrabajador(trabajador.telefono) !== telefono) {
    const actualizacion = supabase.from("trabajadores").update({ telefono: mostrarTelefono(telefono) })
      .eq("id", trabajador.id).eq("org_id", consulta.org_id);
    const { data: guardado, error } = await (trabajador.telefono === null
      ? actualizacion.is("telefono", null)
      : actualizacion.eq("telefono", trabajador.telefono)).select("id");
    if (error || !guardado?.length) aviso = "El enlace está listo. No se pudo actualizar el celular en la ficha. Revísala antes de un próximo envío.";
  }

  const saludo = e.mensaje?.trim().slice(0, 600) || mensajeTrabajador(trabajador.nombres, sesion.organizacion, elegidos.map(([t]) => t));
  const texto = textoWhatsApp(saludo, `${URL_PUBLICA}/t/${token}`, e.frase);
  return { ok: true, telefono, paquete, whatsapp: chatTrabajador(telefono, texto), aviso };
}

// Anula un envío completo (todos sus documentos)
export async function anularEnvioTrabajador(paquete: string): Promise<{ ok: boolean; mensaje?: string }> {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.clinico || sesion.rol === "enfermeria" || esRolEmpresa(sesion.rol)) return { ok: false, mensaje: "Sin permiso para anular enlaces." };
  if (!/^[0-9a-f-]{36}$/i.test(paquete)) return { ok: false, mensaje: "Envío no válido." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("enlaces_trabajador")
    .update({ revocado_en: new Date(ahora()).toISOString() })
    .or(`paquete.eq.${paquete},id.eq.${paquete}`)
    .is("revocado_en", null)
    .select("id");
  if (error) return { ok: false, mensaje: error.message };
  return data?.length ? { ok: true } : { ok: false, mensaje: "El enlace ya estaba anulado o no se encontró." };
}
