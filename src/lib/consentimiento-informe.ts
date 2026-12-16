import type { DatosDocumento } from "./documentos";
import { esParticular } from "./particulares";

// El texto se propone para lectura. El motor PDF recibe los cuatro apartados
// sin exigir cuatro redacciones ni suponer que la persona ya los ha aceptado.
export const camposConsentimiento = [
  "Finalidad y alcance de la consulta",
  "Beneficios, riesgos y molestias",
  "Alternativas y consecuencias de no realizarla",
  "Uso de la información y destinatarios autorizados",
] as const;
export const LIMITE_CONSENTIMIENTO = 240;
export const MAX_NOTA_EXAMEN = 130;
export type Examen = { profesional: string; tipo: string; laboral: boolean };
const limpiar = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

export function profesionalExamen(nombre?: string | null, cedula?: string | null, mpps?: string | null) {
  if (!limpiar(nombre)) return "";
  return [limpiar(nombre), limpiar(cedula) && "C.I. " + limpiar(cedula), limpiar(mpps) && "MPPS " + limpiar(mpps)]
    .filter(Boolean).join(" · ");
}

export function examenDeDocumento(d: Pick<DatosDocumento, "medicoDatos" | "medico" | "motivo" | "empresa">): Examen {
  const m = d.medicoDatos;
  return {
    profesional: profesionalExamen(m?.nombre_completo || d.medico, m?.cedula, m?.mpps),
    tipo: limpiar(d.motivo?.nombre) || "Consulta médica",
    laboral: !!d.empresa && !esParticular(d.empresa),
  };
}

export function consentimientoExamen(examen: Examen, nota = "") {
  const objetivo = examen.laboral ? "valorar mi salud en relación con los riesgos de mi trabajo" : "valorar mi estado de salud";
  if (!limpiar(examen.profesional) || !limpiar(examen.tipo) || nota.length > MAX_NOTA_EXAMEN ||
      /[\p{Cc}\p{Bidi_Control}]/u.test(nota)) return [];
  return [
    `${limpiar(examen.tipo)}. Examen físico por ${limpiar(examen.profesional)} para ${objetivo}.`,
    "Permite detectar cambios de salud. La exploración puede causar molestias leves." + (nota.trim() ? " " + nota.trim() : ""),
    "Puedo preguntar, pedir otra opción, aplazar o detener el examen. Sin él, la valoración puede quedar incompleta.",
    "Mis datos son confidenciales. Esta autorización no incluye otros procedimientos ni la entrega de información clínica a terceros.",
  ];
}

export function camposCompletos(datos: unknown): datos is string[] {
  return Array.isArray(datos) && datos.length === camposConsentimiento.length &&
    Array.from(datos).every(t => typeof t === "string" && t.length <= LIMITE_CONSENTIMIENTO &&
      t.replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, "").trim().length >= 4 && /\p{L}/u.test(t) &&
      !/[\p{Cc}\p{Bidi_Control}]/u.test(t));
}

export function destinoConsentimiento(ruta: string) {
  const parametros = new URLSearchParams(ruta.slice(ruta.indexOf("?") + 1));
  return /^\/imprimir\/informe\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\?/i.test(ruta) &&
    parametros.get("clinica") === "1" && !parametros.has("version") && !parametros.has("borrador");
}
