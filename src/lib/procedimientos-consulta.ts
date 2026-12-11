// La última línea de la nota privada viaja por el guardado y la réplica ya existentes.
// Se reconoce solo el formato que genera el selector. El texto libre anterior se conserva.
export const PROCEDIMIENTOS_CONSULTA = [
  "Cura", "Vendaje", "Sutura de herida", "Drenaje de lesión",
  "Taponamiento de sangrado", "Traslado de emergencia",
] as const;

export type ProcedimientoConsulta = typeof PROCEDIMIENTOS_CONSULTA[number];
const PREFIJO = "Procedimientos realizados en consulta: ";
const SEPARADOR = " · ";

export function leerProcedimientos(texto: string): { nota: string; seleccion: ProcedimientoConsulta[] } {
  const inicio = texto.lastIndexOf("\n") + 1;
  const linea = texto.slice(inicio);
  if (linea.startsWith(PREFIJO)) {
    const nombres = linea.slice(PREFIJO.length).split(SEPARADOR);
    const seleccion = PROCEDIMIENTOS_CONSULTA.filter((opcion) => nombres.includes(opcion));
    if (seleccion.length && seleccion.join(SEPARADOR) === nombres.join(SEPARADOR)) {
      return { nota: inicio ? texto.slice(0, inicio - 1) : "", seleccion };
    }
  }
  return { nota: texto, seleccion: [] };
}

export function guardarProcedimientos(nota: string, seleccion: readonly ProcedimientoConsulta[]) {
  const elegidos = PROCEDIMIENTOS_CONSULTA.filter((opcion) => seleccion.includes(opcion));
  if (!elegidos.length) return nota;
  return (nota ? nota + "\n" : "") + PREFIJO + elegidos.join(SEPARADOR);
}
