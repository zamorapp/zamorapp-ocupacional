import { TIPOS_SOLICITUD_SEGURIDAD } from "./colaboracion";
import { diasHastaEvaluacion } from "./proxima-evaluacion";

export const PREVACACIONAL_SEGURIDAD = "Evaluación prevacacional";
const MAXIMO = 1600; // Límite de solicitar_colaborador_seguridad.
const dia = (iso: string) => iso.split("-").reverse().join("/");
const fechas = (pre: string, post: string) =>
  `Evaluación prevacacional propuesta para el ${dia(pre)}.\n` +
  (post ? `Evaluación postvacacional propuesta para el ${dia(post)}.\n` : "");

export const maximoDetalleSeguridad = (prevacacional: boolean) =>
  MAXIMO - (prevacacional ? fechas("0000-00-00", "0000-00-00").length : 0);

// Seguridad por proyecto solicita al servicio, sin acceso a citas ni alertas.
// La RPC verifica el alcance y acepta la categoría general de evaluación médica.
export function solicitudSeguridad(tipo: string, detalle: string, pre: string, post: string, hoy: string) {
  const prevacacional = tipo === PREVACACIONAL_SEGURIDAD;
  const texto = detalle.trim();
  if (texto.length < 3 || texto.length > maximoDetalleSeguridad(prevacacional)) return null;
  if (!prevacacional) {
    if (pre || post || !TIPOS_SOLICITUD_SEGURIDAD.some(t => t === tipo)) return null;
    return { tipo, detalle: texto };
  }
  if (!diasHastaEvaluacion(hoy, pre) || (post && !diasHastaEvaluacion(pre, post))) return null;
  return { tipo: "Evaluación médica", detalle: fechas(pre, post) + texto };
}
