import { codigoEvaluacion } from "./aptitud-contexto";
import type { Item } from "./listas";

type Motivo = { codigo?: string | null; nombre?: string | null };
type Sugerencia = { nombre: string; grupo?: string | null };
const normal = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function coincideRecomendacion(item: Sugerencia & { texto?: string | null }, busqueda: string) {
  const base = normal(`${item.nombre} ${item.texto ?? ""}`);
  return normal(busqueda).split(/\s+/).every(p => base.includes(p));
}

// Un grupo configurado por el médico prevalece. En frases antiguas sin grupo,
// reconocer solo el título, nunca una mención incidental en las instrucciones.
function motivosDe(i: Sugerencia) {
  const grupo = (i.grupo ?? "").split(/[,;]/).map(g => g.trim().toUpperCase()).filter(Boolean);
  if (grupo.length) return grupo;
  const nombre = normal(i.nombre).replace(/[-_]+/g, " ");
  const tipo = codigoEvaluacion({ nombre });
  if (tipo) return [tipo];
  if (/\bpre ?vacacional\b/.test(nombre)) return ["PREV"];
  if (/\bpost? ?vacacional\b/.test(nombre)) return ["POSV"];
  if (/\bpre ?empleo\b/.test(nombre)) return ["PRE"];
  if (/\b(egreso|post? ?empleo)\b/.test(nombre)) return ["EGR"];
  return [];
}

export function recomendacionesPorEvaluacion<T extends Sugerencia>(
  items: T[], motivo: Motivo, usada: (i: T) => boolean,
) {
  const codigos = new Set([codigoEvaluacion(motivo), motivo.codigo?.trim().toUpperCase()].filter(Boolean));
  const sugeridas: T[] = [], comunes: T[] = [], elegidas: T[] = [], otras: T[] = [];
  for (const i of items) {
    const motivos = motivosDe(i);
    if (motivos.some(m => codigos.has(m))) sugeridas.push(i);
    else if (!motivos.length || !codigos.size) comunes.push(i);
    else if (usada(i)) elegidas.push(i);
    else otras.push(i);
  }
  return { sugeridas, comunes, elegidas, otras };
}

// Recurso opcional para una evaluación sin frase configurada. Se limita a la
// coordinación del retorno, no escribe en el catálogo ni decide la aptitud.
const coordinarRetorno: Item = {
  id: "sugerencia-coordinar-retorno", grupo: "PREV", codigo: null, orden: 0, activo: true,
  nombre: "Coordinar la evaluación de retorno",
  texto: "Acordar con el trabajador la fecha de regreso y coordinar con el servicio médico la evaluación postvacacional.",
};

export function opcionesRecomendacion(
  items: Item[], motivo: Motivo, usada: (i: Item) => boolean, empresa = false,
) {
  const { sugeridas, comunes, elegidas, otras } = recomendacionesPorEvaluacion(items, motivo, usada);
  if (empresa && !sugeridas.length && codigoEvaluacion(motivo) === "PREV") sugeridas.push(coordinarRetorno);
  if (!sugeridas.length) return { sugeridas, comunes, elegidas, otras };
  // Cuando hay sugerencias del motivo, dejar a mano solo esas y las elegidas.
  for (const i of comunes) (usada(i) ? elegidas : otras).push(i);
  return { sugeridas, comunes: [], elegidas, otras };
}

const temas: Record<string, string> = {
  PRE: "preempleo", PREV: "prevacacional", POSV: "postvacacional", PER: "periodica",
  ANU: "periodica", EGR: "egreso", REI: "reintegro", RIN: "reintegro",
  CAM: "cambio-puesto", REU: "cambio-puesto", ADP: "cambio-puesto",
};

export function temaEvaluacion(motivo: Motivo) {
  const codigo = codigoEvaluacion(motivo) || motivo.codigo?.trim().toUpperCase() || "";
  return temas[codigo] ? `evaluacion-${temas[codigo]}` : "";
}

// Bienestar clínico y por puesto siempre está disponible. Solo se acota el
// grupo de fichas de evaluaciones, conservando cualquier elección previa.
export function filtrarBienestar(areas: { titulo: string; claves: string[] }[], evaluacion: string, temas: string[]) {
  return areas.map(a => ({
    ...a,
    claves: a.claves.filter(c => !c.startsWith("evaluacion-") || c === evaluacion || temas.includes(c)),
  })).filter(a => a.claves.length > 0);
}
