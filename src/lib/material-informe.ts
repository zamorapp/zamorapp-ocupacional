import type { Adjunto } from "./adjuntos-tipos";

type Archivo = Pick<Adjunto, "id" | "nombre" | "ruta" | "tipo_mime" | "descripcion" | "consulta_id" | "creado_en">;
export type FotoInforme = { id: string; url: string; fecha: string; hora: string; actual: boolean; nota: string; consulta: string };
export type PieFoto = { id: string; nota: string };
export const MAX_PIE = 120;

export function esRevaloracion(motivo?: { nombre?: string | null; codigo?: string | null } | null) {
  const nombre = (motivo?.nombre ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return motivo?.codigo?.trim().toUpperCase() === "RVO" || /\bre[\s-]*(?:valoracion|evaluacion|valuacion)\b/.test(nombre);
}

export function esFotoClinica(a: Pick<Archivo, "nombre" | "tipo_mime">) {
  return !esActaPrivada(a.nombre) && /^image\/(jpeg|png)$/.test(a.tipo_mime);
}

export function validarPies(valor: unknown): valor is PieFoto[] {
  return Array.isArray(valor) && valor.length <= 1000 && valor.every(p => p && typeof p.id === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(p.id) && typeof p.nota === "string" && p.nota.length <= MAX_PIE) &&
    new Set(valor.map(p => p.id)).size === valor.length;
}

export function fotosEnOrden(fotos: FotoInforme[], elegidas: PieFoto[]) {
  const notas = new Map(elegidas.map(p => [p.id, p.nota]));
  return fotos.filter(f => notas.has(f.id)).map(f => ({ ...f, nota: notas.get(f.id)!.trim() }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora) || Number(a.actual) - Number(b.actual));
}

const TITULO_ORIGINAL = { informe: "Informe médico", atencion: "Constancia de atención médica" } as const;
type TipoOriginal = keyof typeof TITULO_ORIGINAL;
type Metadatos = Pick<Archivo, "nombre" | "tipo_mime" | "descripcion" | "consulta_id">;

export function prefijoEjemplar(consulta: string, revision: number, tipo: TipoOriginal = "informe") {
  return `ejemplar-${tipo}-${consulta}-r${revision}-`;
}

// Los ejemplares anteriores solo tenían un control de seis cifras. Los nuevos
// identifican el acto exacto y enumeran las hojas, sin guardar el trazo suelto.
export function alcanceEjemplar(archivo: Metadatos, consulta: string, revision: number, tipo: TipoOriginal = "informe") {
  const inicio = prefijoEjemplar(consulta, revision, tipo);
  const principal = TITULO_ORIGINAL[tipo];
  const titulo = principal + " · Ejemplar firmado por el trabajador · Revisión " + revision;
  if (archivo.consulta_id !== null || archivo.tipo_mime !== "application/pdf" ||
      !archivo.nombre.startsWith(inicio) || !archivo.descripcion) return null;
  const final = archivo.nombre.slice(inicio.length);
  if (/^\d{6}\.pdf$/.test(final) && archivo.descripcion === titulo) return principal;
  if (!/^[a-f0-9]{16}\.pdf$/.test(final) || !archivo.descripcion.startsWith(titulo + " · ")) return null;
  const alcance = archivo.descripcion.slice(titulo.length + 3);
  if (!alcance || alcance.length > 720 || /[\p{Cc}\p{Bidi_Control}]/u.test(alcance)) return null;
  const hojas = alcance.split(" · ");
  if (hojas[0] !== principal || hojas.some(h => !h || h !== h.trim()) || new Set(hojas).size !== hojas.length ||
      (tipo === "atencion" && hojas.length !== 1)) return null;
  return alcance;
}

// Un informe anterior sin relación de anexos no acredita que se firmó
// la constancia. Nunca tratar una constancia de aptitud como una de atención.
export function originalPara(archivo: Metadatos, consulta: string, revision: number, vista: TipoOriginal | "cierre") {
  if (vista !== "informe") {
    const individual = alcanceEjemplar(archivo, consulta, revision, "atencion");
    if (individual) return { tipo: "atencion" as const, alcance: individual };
  }
  const alcance = alcanceEjemplar(archivo, consulta, revision);
  if (!alcance || (vista === "atencion" && !alcance.split(" · ").includes(TITULO_ORIGINAL.atencion))) return null;
  return { tipo: "informe" as const, alcance };
}

// El acta de asistencia se conserva entera y separada. Solo se reconoce el
// formato que genera constanciaPrivada, nunca un archivo clínico por parecido.
export function asistenciaDeConsulta(archivos: Archivo[], org: string, trabajador: string, consulta: string) {
  if (!org || !trabajador || !consulta) return null;
  const candidatas = archivos.filter(a => a.consulta_id === consulta && /^firma-presencial-asistencia-/i.test(a.nombre.trimStart()));
  if (candidatas.length !== 1) return null;
  const a = candidatas[0];
  const control = /^firma-presencial-asistencia-(\d{6})\.pdf$/.exec(a.nombre)?.[1];
  const inicio = org + "/" + trabajador + "/";
  if (!control || a.tipo_mime !== "application/pdf" || !a.ruta.startsWith(inicio) ||
      a.descripcion !== "Constancia de asistencia · Firma presencial · " + control) return null;
  const archivo = a.ruta.slice(inicio.length);
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}-/i.test(archivo) || archivo.slice(37) !== a.nombre) return null;
  return a;
}

export function rutaConAsistencia(consulta: string) {
  return `/imprimir/informe/${encodeURIComponent(consulta)}?clinica=1&asistencia=original`;
}

export function permiteOriginal(tipo: string, parametros: Record<string, unknown>) {
  return tipo === "informe" && parametros.clinica === "1" && parametros.asistencia === "original" &&
    Object.keys(parametros).every(k => k === "clinica" || k === "asistencia");
}

export type MaterialInforme = {
  asistenciaDisponible?: boolean;
  actaAsistencia?: string;
  fotos: FotoInforme[];
  comparar: boolean;
  consentimiento?: string;
  anteriores: boolean;
  ejemplares: { id: string; url: string; fecha: string; alcance?: string }[];
  incompleto: boolean;
};

export function esActaPrivada(nombre: string) {
  return /^(firma-presencial-|ejemplar-)/i.test(nombre.trimStart());
}

// La búsqueda en base está limitada por organización, trabajador y consulta. Nunca
// agregar al informe fotos de otra atención por el solo hecho de coincidir el día.
export function clasificarMaterial(archivos: Archivo[], consulta: string, revision: number) {
  const actuales = archivos.filter(a => a.consulta_id === consulta);
  const fotos = actuales.filter(esFotoClinica);
  const actas = actuales.filter(a => /^firma-presencial-consentimiento-/i.test(a.nombre.trimStart()));
  const bloque = actas.find(a => a.tipo_mime === "image/png" &&
    /^firma-presencial-consentimiento-\d{6}\.png$/.test(a.nombre) &&
    a.descripcion === "Consentimiento informado · Firma presencial · " + a.nombre.slice(-10, -4) + " · " + consulta);
  const ejemplares = actuales.filter(a => a.tipo_mime === "application/pdf" &&
    /^ejemplar-informe-r\d+-\d{6}\.pdf$/.test(a.nombre) &&
    a.nombre.startsWith("ejemplar-informe-r" + revision + "-") &&
    a.descripcion === "Informe médico · Ejemplar firmado por el trabajador · Revisión " + revision);
  return { fotos, bloque, ejemplares, anteriores: actas.some(a => a.tipo_mime === "application/pdf"),
    ambiguo: actas.length > 1 || (actas.length === 1 && !bloque && actas[0].tipo_mime !== "application/pdf") };
}
