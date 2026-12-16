import { diasHastaEvaluacion } from "./proxima-evaluacion";

// La propuesta administrativa viaja con su cita y solo sugiere una fecha.
// Ni la nota libre ni el portal tienen permisos de escritura en alertas clínicas.
const prefijo = "Fecha propuesta para evaluación postvacacional: ";
export function notaConRetorno(nota: string | null, fecha: string | null) {
  const libre = nota?.trim() ?? "";
  const cuerpo = libre.startsWith(prefijo) ? "Nota: " + libre : libre;
  return [fecha && prefijo + fecha.split("-").reverse().join("/"), cuerpo].filter(Boolean).join("\n") || null;
}

export function retornoPropuesto(nota: string | null, consulta: string) {
  if (!nota?.startsWith(prefijo)) return "";
  const primera = nota.slice(prefijo.length).split(/\r?\n/, 1)[0];
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(primera)) return "";
  const fecha = primera.split("/").reverse().join("-");
  return diasHastaEvaluacion(consulta, fecha) ? fecha : "";
}
