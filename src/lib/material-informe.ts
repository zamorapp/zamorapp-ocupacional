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

export type MaterialInforme = {
  fotos: FotoInforme[];
  comparar: boolean;
  consentimiento?: string;
  anteriores: boolean;
  ejemplares: { id: string; url: string; fecha: string }[];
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
