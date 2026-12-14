import "server-only";
import { esActaPrivada } from "./material-informe";
import { cache } from "react";
import { leerConsultaParaDocumento, obtenerConsulta } from "@/lib/consultas";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerSesion } from "@/lib/sesion";
import type { OpcionImpresion } from "@/lib/documentos-opciones";
import { ahora } from "@/lib/fecha";
import { tieneTratamiento, faltantesMedicinas, sugerenciasCatalogo, textoFalta, type CampoRecipe } from "@/lib/recipe";
import { opciones } from "@/lib/listas";

export { opcionesDeUrl, type OpcionImpresion } from "@/lib/documentos-opciones";

export type AjustesDocumentos = {
  dias_aviso_fecha_futura?: number; // consulta: avisar si la fecha de la evaluación pasa de N días hacia adelante
  seguimiento_distancia_dias?: number; // telemedicina: días que una consulta a distancia espera en la sala antes de archivarse
  palabra_aptitud?: string;
  titulo_constancia?: string;
  observacion_idoneidad?: string | null;
  firma_paciente_constancia?: boolean;
  firma_medico_ocupacional?: boolean;
  reposo_pie_copia?: string | null;
  reposo_pie_original?: string | null;
  orden_nota?: string | null;
  mensaje_cita?: string | null;
  mensaje_aptitud?: string | null;
  certificado_titulo?: string | null;
  certificado_nota?: string | null;
  firma_sello_separados?: boolean;
  membrete_lema?: string | null;
  // Membrete: el médico titular va primero (p. ej. «Dr. …») y debajo su especialidad y universidades
  membrete_titular?: string | null;
  membrete_credenciales?: string | null;
  certificacion_trabajador?: string | null;
  // Imprimir por defecto también la copia de la constancia para el servicio médico (cada impresión lo puede cambiar)
  constancia_copia?: boolean;
  orden_nota_preempleo?: string | null;
  // Nota legal debajo de «Riesgos del puesto» (null = la de zamorApp; "" = sin nota)
  nota_riesgos_puesto?: string | null;
};

export type DatosDocumento = NonNullable<Awaited<ReturnType<typeof obtenerDocumento>>>;

// Datos que se repiten entre documentos (centro, médico, empresa…): con cache() se piden una sola vez por petición,
// así un lote de 150 constancias no repite 150 veces el logo del centro ni la firma del mismo médico
const datosOrg = cache(async (id: string) =>
  (await crearClienteServidor()).from("organizaciones").select("nombre, rif, direccion, telefono, correo, ajustes, logo").eq("id", id).single());
const datosHistorico = cache(async (id: string) =>
  (await crearClienteServidor()).from("medicos_historicos").select("nombre_completo, cedula, mpps, colegio_medicos, especialidad").eq("id", id).maybeSingle()
    .then(({ data: h }) => ({ data: h ? { ...h, registro_inpsasel: null, correo: null, firma_url: null, sello_url: null, mostrar_firma: false, mostrar_sello: false } : null })));
export type TipoDocumentoFirmado = "consulta" | "consulta_version" | "indicacion" | "ergonomia" | "riesgos" | "psicosocial" | "puesto";
type Imagenes = { firma_url: string | null; sello_url: string | null };
const SIN_IMAGENES: Imagenes = { firma_url: null, sello_url: null };
// La firma propia se pide una vez por petición (un lote de 150 constancias del mismo médico no la repite)
const firmaPropia = cache(async (id: string) =>
  ((await (await crearClienteServidor()).rpc("firma_sello", { p_usuario: id }).maybeSingle()).data as Imagenes | null) ?? SIN_IMAGENES);
// Firma y sello de quien firmó ESE documento (20261030951000): el firmante siempre; el resto del personal clínico solo
// si el documento ya está cerrado. La base toma el firmante del propio documento: nadie elige de quién.
export const firmaDeDocumento = cache(async (firmante: string, tipo: TipoDocumentoFirmado, docId: string): Promise<Imagenes> => {
  const sesion = await obtenerSesion();
  if (firmante === sesion.usuarioId) return firmaPropia(firmante);
  const { data } = await (await crearClienteServidor()).rpc("firma_de_documento", { p_tipo: tipo, p_id: docId }).maybeSingle();
  return (data as Imagenes | null) ?? SIN_IMAGENES;
});
const perfilMedico = cache(async (id: string) =>
  (await crearClienteServidor()).from("perfiles").select("nombre_completo, cedula, mpps, colegio_medicos, registro_inpsasel, especialidad, correo, mostrar_firma, mostrar_sello").eq("id", id).maybeSingle());
// El nombre y la matrícula de otro profesional se obtienen del documento autorizado.
// El servidor no solicita un directorio de cuentas ni el correo de otros firmantes.
export const perfilDeDocumento = cache(async (id: string, tipo: TipoDocumentoFirmado, docId: string) => {
  const sesion = await obtenerSesion();
  if (id === sesion.usuarioId) return perfilMedico(id);
  const { data: p } = await (await crearClienteServidor()).rpc("profesional_de_documento", { p_tipo: tipo, p_id: docId }).maybeSingle();
  if (!p) return { data: null };
  const datos = p as NonNullable<Awaited<ReturnType<typeof perfilMedico>>["data"]>;
  return { data: {
    nombre_completo: datos.nombre_completo, cedula: datos.cedula, mpps: datos.mpps,
    colegio_medicos: datos.colegio_medicos, registro_inpsasel: datos.registro_inpsasel,
    especialidad: datos.especialidad, correo: null, mostrar_firma: datos.mostrar_firma, mostrar_sello: datos.mostrar_sello,
  } };
});
const datosMedico = async (id: string, tipo: TipoDocumentoFirmado, docId: string) => {
  const [{ data: p }, img] = await Promise.all([perfilDeDocumento(id, tipo, docId), firmaDeDocumento(id, tipo, docId)]);
  return { data: p ? { ...p, ...img } : null };
};
const datosMotivo = cache(async (id: string) => (await crearClienteServidor()).from("lista_items").select("nombre, codigo, grupo").eq("id", id).maybeSingle());
const datosEmpresa = cache(async (id: string) => (await crearClienteServidor()).from("empresas").select("razon_social, rif, logo, proyecto").eq("id", id).single());
const datosDependencia = cache(async (id: string) => (await crearClienteServidor()).from("dependencias").select("nombre").eq("id", id).maybeSingle());

// Para hojas que no salen de una consulta (indicación o récipe sin consulta): centro y médico con firma y sello
export const datosDeOrg = datosOrg;
export const datosDeMedico = datosMedico;

// Reúne todo lo que necesita cualquier documento de una consulta
export async function obtenerDocumento(consultaId: string, revision?: number) {
  const [consulta, lectura] = await Promise.all([obtenerConsulta(consultaId, revision), leerConsultaParaDocumento(consultaId, revision)]);
  if (!consulta || !lectura) return null;
  const supabase = await crearClienteServidor();
  const c = lectura.fila;

  const [{ data: org }, { data: medico }, { data: motivo }, { data: empresa }, { data: dep }, { data: trab }, sesion] = await Promise.all([
    datosOrg(c.org_id),
    // Consulta importada del SAME atendida por un médico sin cuenta: se muestra su nombre, nunca firma ni sello
    c.origen && c.medico_historico_id ? datosHistorico(c.medico_historico_id) : c.medico_id
      ? datosMedico(c.medico_id, lectura.archivoId ? "consulta_version" : "consulta", lectura.archivoId ?? consultaId)
      : Promise.resolve({ data: null }),
    c.motivo_id ? datosMotivo(c.motivo_id) : Promise.resolve({ data: null }),
    datosEmpresa(c.empresa_id),
    c.dependencia_id ? datosDependencia(c.dependencia_id) : Promise.resolve({ data: null }),
    supabase.from("trabajadores").select("fecha_nacimiento, fecha_ingreso, fecha_ingreso_cargo, turno, numero_historia, ficha, tipo_contrato, tipo:lista_items(nombre)").eq("id", consulta.trabajador.id).single(),
    obtenerSesion(),
  ]);

  return {
    ...consulta,
    org: { ...(org ?? { nombre: "", rif: null, direccion: null, telefono: null, correo: null, logo: null }), ajustes: (org?.ajustes ?? {}) as AjustesDocumentos },
    medicoDatos: medico as {
      nombre_completo: string; cedula: string | null; mpps: string | null; colegio_medicos: string | null; registro_inpsasel: string | null;
      especialidad: string | null; correo: string | null;
      firma_url: string | null; sello_url: string | null; mostrar_firma: boolean; mostrar_sello: boolean;
    } | null,
    motivo: motivo as { nombre: string; codigo: string | null; grupo: string | null } | null,
    empresa: empresa as { razon_social: string; rif: string; logo: string | null; proyecto?: string | null },
    dependencia: (dep as { nombre: string } | null)?.nombre ?? null,
    extra: trab as unknown as {
      fecha_nacimiento: string | null; fecha_ingreso: string | null; fecha_ingreso_cargo: string | null; turno: string | null; numero_historia: number;
      ficha: string | null; tipo_contrato: string | null; tipo: { nombre: string } | null;
    },
    // Pie de página: quién imprime y cuándo (hora de Venezuela)
    impreso: { por: sesion.nombre, revision: consulta.datos.revision, ...(lectura.archivoId ? { historica: true } : {}), el: new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas" }).format(new Date(ahora())) },
    hora: c.hora_inicio as string,
    cierre: (c.hora_cierre as string | null) ?? null,
    // Partes que se ocultan en esta impresión (?sin=membrete,firma,…): las fija la página según la URL
    sin: [] as OpcionImpresion[],
    // Constancia con su copia para el servicio médico (?copia=1|0; sin parámetro, lo que diga Configuración)
    copia: false,
    // Hojas del enlace de registro: van sin imágenes de firma y sello; esta línea dice que las firmó el médico
    firmaEnlace: null as string | null,
  };
}

export const copiaDeUrl = (copia: string | undefined, ajustes: AjustesDocumentos) => (copia === "1" ? true : copia === "0" ? false : ajustes.constancia_copia === true);

// Campos que exige la Res. MPPS 028 (G.O. 40.131, 19-03-2013), reformada por la Res. 031 (G.O. 40.136, 26-03-2013,
// art. 6) para imprimir un récipe. Sin uno de ellos la farmacia no puede despachar (art. 7).
// Datos del médico, del centro y del paciente que faltan, con el lugar donde se completan
export function faltantesGenerales(d: DatosDocumento): { texto: string; href: string | null }[] {
  const f: { texto: string; href: string | null }[] = [];
  const m = d.medicoDatos;
  const perfil = "/configuracion/perfil", org = "/configuracion/organizacion", ficha = `/pacientes/${d.trabajador.id}`;
  if (!m?.nombre_completo) f.push({ texto: "nombre del médico", href: perfil });
  if (!m?.cedula) f.push({ texto: "cédula del médico", href: perfil });
  if (!m?.mpps) f.push({ texto: "Nº MPPS del médico", href: perfil });
  if (!d.org.nombre) f.push({ texto: "nombre del centro", href: org });
  if (!d.org.direccion) f.push({ texto: "dirección del centro", href: org });
  if (!d.org.rif) f.push({ texto: "RIF del centro", href: org });
  if (!d.extra.fecha_nacimiento) f.push({ texto: "fecha de nacimiento del paciente", href: ficha });
  if (!tieneTratamiento(d.datos)) f.push({ texto: "una medicina o indicaciones", href: null });
  return f;
}

export function faltantesRecipe(d: DatosDocumento) {
  // La concentración que ya trae el nombre («Udox 75mg») cuenta: sale impresa en el récipe
  return [...faltantesGenerales(d).map((x) => x.texto), ...faltantesMedicinas(d.datos.tratamiento).map(textoFalta)];
}

export type Anexo = { id: string; nombre: string; tipo: string; descripcion: string | null; url: string | null; fecha: string };

// Exámenes escaneados para anexar al imprimir: los subidos en la consulta y los que se subieron a la ficha
// del trabajador ese mismo día sin consulta. URLs firmadas de corta duración (el bucket es privado; RLS: solo clínicos).
export async function obtenerAnexos(d: Pick<DatosDocumento, "datos" | "trabajador">, soloPdf = false): Promise<Anexo[]> {
  const supabase = await crearClienteServidor();
  const dia = d.datos.fecha.slice(0, 10);
  const { data } = await supabase
    .from("adjuntos")
    .select("id, nombre, ruta, tipo_mime, descripcion, consulta_id, creado_en")
    .eq("trabajador_id", d.trabajador.id)
    .or(`consulta_id.eq.${d.datos.id},and(consulta_id.is.null,creado_en.gte.${dia}T00:00:00-04:00,creado_en.lt.${dia}T23:59:59.999-04:00)`)
    .order("creado_en");
  // Las actas de firma son privadas. Nunca se añaden al lote de estudios para imprimir.
  const lista = (data ?? []).filter(a => !esActaPrivada(a.nombre) && (!soloPdf || a.tipo_mime === "application/pdf"));
  if (!lista.length) return [];
  const { data: firmadas } = await supabase.storage.from("adjuntos").createSignedUrls(lista.map((a) => a.ruta), 1800);
  const url = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]));
  return lista.map((a) => ({ id: a.id, nombre: a.nombre, tipo: a.tipo_mime, descripcion: a.descripcion, url: url.get(a.ruta) ?? null, fecha: a.creado_en }));
}

// Lo que necesita el aviso «Completar el récipe»: qué falta, sugerencias del vademécum de la organización
// (solo las medicinas que faltan, calculadas aquí: al navegador no viaja el catálogo) y las listas para elegir.
export async function datosCompletarRecipe(d: DatosDocumento) {
  const medicinas = faltantesMedicinas(d.datos.tratamiento);
  const generales = faltantesGenerales(d);
  const sugerencias: Record<string, string[]> = {};
  const opcionesListas: Partial<Record<CampoRecipe, string[]>> = {};
  if (medicinas.length && d.datos.estado !== "firmada") {
    const sesion = await obtenerSesion();
    const listas = await opciones(sesion.orgId, ["medicina", ...Object.values(LISTA_DE_CAMPO)]);
    const catalogo = listas.medicina ?? [];
    for (const m of medicinas) for (const campo of m.campos) {
      const s = sugerenciasCatalogo(d.datos.tratamiento[m.indice], catalogo, campo);
      if (s.length) sugerencias[`${m.indice}:${campo}`] = s;
    }
    for (const [campo, lista] of Object.entries(LISTA_DE_CAMPO)) opcionesListas[campo as CampoRecipe] = (listas[lista] ?? []).map((x) => x.nombre);
  }
  return { consultaId: d.datos.id, estado: d.datos.estado, generales, medicinas, sugerencias, opciones: opcionesListas };
}

const LISTA_DE_CAMPO: Partial<Record<CampoRecipe, string>> = {
  presentacion: "presentacion_medicina", via: "via_administracion", frecuencia: "frecuencia_dosis", duracion: "duracion_tratamiento",
};
