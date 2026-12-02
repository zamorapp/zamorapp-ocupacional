export const DOCUMENTOS_SELECCION = [
  ["consulta", "Informe de la consulta"], ["constancia", "Constancia de aptitud"],
  ["informe-trabajador", "Informe para el trabajador"], ["recipe", "Récipe y tratamiento"],
  ["atencion", "Constancia de atención"], ["referencia", "Referencia médica"],
  ["reposo", "Reposo médico"], ["orden", "Orden de exámenes"],
  ["reubicacion", "Reubicación laboral"], ["recomendaciones-laborales", "Recomendaciones y limitaciones"],
  ["libre", "Informe libre"],
] as const;

export type DocSeleccion = typeof DOCUMENTOS_SELECCION[number][0];
export const LIMITE_SELECCION = 30;
export const mascaraDe = (doc: DocSeleccion) => 1 << DOCUMENTOS_SELECCION.findIndex(([key]) => key === doc);

export function leerMascaras(valor: string | undefined, cantidad: number): number[] | null {
  if (valor === undefined) return null;
  const partes = valor.split(",");
  if (partes.length !== cantidad || partes.some((p) => !/^[0-9a-z]{1,3}$/.test(p))) return [];
  const mascaras = partes.map((p) => parseInt(p, 36));
  return mascaras.every((n) => n < (1 << DOCUMENTOS_SELECCION.length)) ? mascaras : [];
}
