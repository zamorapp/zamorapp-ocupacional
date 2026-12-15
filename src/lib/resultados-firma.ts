export const MAX_RESULTADOS = 420;
export type DecisionResultados = { texto: string; autoriza: boolean };

// Solo el texto concreto que se presentó en esta revisión. No guardar en la URL.
export function resultadosValidos(texto: unknown): texto is string {
  return typeof texto === "string" && texto.length <= MAX_RESULTADOS &&
    /[\p{L}\p{N}]/u.test(texto) && !/[\p{Cc}\p{Cf}]/u.test(texto) && texto.trim() === texto;
}
export function decisionValida(dato: unknown): dato is DecisionResultados {
  if (!dato || typeof dato !== "object" || Array.isArray(dato)) return false;
  const d = dato as Partial<DecisionResultados>;
  return typeof d.autoriza === "boolean" && resultadosValidos(d.texto);
}
export function rotuloDecision(autoriza?: boolean) {
  return autoriza === undefined ? "Pendiente de decisión del trabajador." :
    autoriza ? "Sí, autorizo únicamente los resultados indicados." : "No autorizo el envío de resultados.";
}
