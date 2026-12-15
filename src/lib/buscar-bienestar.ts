import { BOTONES_BIENESTAR, TEMAS } from "./bienestar";
import { areasBienestar } from "./hojas-version";

const palabras = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
const variantes = new Map([["esguinse", "esguince"], ["rodila", "rodilla"], ["tendonitis", "tendinitis"],
  ["higene", "higiene"], ["higiee", "higiene"], ["psotural", "postural"], ["oficna", "oficina"]]);
const alias: Record<string, string> = {
  "postura-oficina": "ergonomía postura pc oficina computador pc portátil",
  "postura-taller": "ergonomía postura taller mecánico herramientas",
  "postura-almacen": "ergonomía postura almacén levantar caja manipulación manual",
  "postura-general": "ergonomía postura general trabajos varios",
  pausas: "descanso estiramiento ojos descanso visual fatiga",
  equilibrio: "mareos rehabilitación vestibular", cuello: "dolor cervical", lumbalgia: "dolor lumbar espalda baja",
  muneca: "mano túnel carpiano", venas: "várices piernas hinchadas", sueno: "dormir", insomnio: "dormir",
  animo: "tristeza depresión", "polvo-quimicos": "asma ocupacional exposición", "viral-respiratorio": "gripe resfriado",
};
const temas = new Map(TEMAS.map(t => [t.clave, t]));
export const nombreBienestar = new Map(BOTONES_BIENESTAR.map(t => [t.clave, t.boton]));
const areas = areasBienestar();
const indice = new Map(areas.flatMap(({ titulo, claves }) => claves.map(clave => {
  const t = temas.get(clave);
  const datos = [titulo, nombreBienestar.get(clave), t?.titulo, ...(t?.grupos.map(g => g.titulo) ?? []), ...(t?.palabras ?? []), alias[clave]];
  return [clave, palabras(datos.join(" ")).join(" ")] as const;
})));

export function buscarBienestar(texto: string) {
  const terminos = palabras(texto).map(p => variantes.get(p) ?? p);
  if (!terminos.length) return texto.trim() ? [] : areas;
  return areas.map(({ titulo, claves }) => ({
    titulo, claves: claves.filter(c => terminos.every(p => indice.get(c)?.includes(p))),
  })).filter(a => a.claves.length);
}
