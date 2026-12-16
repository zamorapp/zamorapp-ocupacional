import type { Aptitud } from "./pacientes";

type Motivo = { codigo?: string | null; nombre?: string | null } | null | undefined;

// Usar el catálogo, nunca el texto libre del paciente. En historias antiguas
// solo se conserva el nombre. Los motivos nuevos no heredan el preempleo.
const objetivos: Record<string, string> = {
  PRE: "el cargo propuesto",
  PREV: "el disfrute de sus vacaciones",
  POSV: "el reintegro laboral tras sus vacaciones",
  EGR: "el egreso de su puesto de trabajo",
  PER: "continuar en su puesto de trabajo",
  REI: "el reintegro laboral tras el reposo",
  CAM: "el cambio de puesto de trabajo",
  REU: "la reubicación laboral",
  RIN: "la reinserción laboral",
  ADP: "la adecuación de su puesto de trabajo",
  PRN: "el desempeño de sus funciones durante el período prenatal",
  PSN: "el reintegro laboral tras el período postnatal",
  RVO: "el desempeño de las funciones reevaluadas",
};

export function codigoEvaluacion(motivo: Motivo): string {
  const codigo = motivo?.codigo?.trim().toUpperCase();
  if (codigo && Object.hasOwn(objetivos, codigo)) return codigo;
  const n = (motivo?.nombre ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[-\s]+/g, " ").trim().replace(/^(?:(?:examen|evaluacion|consulta|medica?|ocupacional|de|del) )+/, "");
  const patrones: [RegExp, string][] = [
    [/^pre ?vacacional\b/, "PREV"], [/^post? ?vacacional\b/, "POSV"],
    [/^post? ?natal\b/, "PSN"], [/^pre ?natal\b/, "PRN"],
    [/^(pre ?empleo|ingreso)\b/, "PRE"], [/^(egreso|retiro)\b/, "EGR"],
    [/^periodic[ao]\b/, "PER"], [/^reintegro (post? ?reposo|tras reposo)\b/, "REI"],
    [/^cambio de (cargo|puesto)\b/, "CAM"], [/^reubicacion\b/, "REU"],
    [/^reinsercion\b/, "RIN"], [/^adecuacion de puesto\b/, "ADP"],
    [/^re(evaluacion|valoracion)\b/, "RVO"],
  ];
  return patrones.find(([p]) => p.test(n))?.[1] ?? "";
}

export function rotuloAptitud(texto: string, clase: Aptitud, motivo: Motivo) {
  if (!["elegible", "elegible_con_restricciones", "no_elegible"].includes(clase)) return texto;
  const base = texto.replace(/\s+para el cargo propuesto\b/i, "").trim();
  const objetivo = objetivos[codigoEvaluacion(motivo)];
  return objetivo && !/\bpara\b/i.test(base) ? base + " para " + objetivo : base;
}
