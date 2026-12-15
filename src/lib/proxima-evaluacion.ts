import { sumarDias, ZONA } from "./fecha";
import type { Sesion } from "./sesion";

export function puedeProgramarEvaluacion(sesion: Pick<Sesion, "demo" | "clinico" | "rol">) {
  return !sesion.demo && sesion.clinico && ["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "");
}

export type TipoEvaluacion = { id: string; nombre: string; codigo: string | null };
export type ProximaEvaluacion = { tipo: string; fecha: string };

// Fechas civiles, sin depender del reloj ni de la zona del equipo.
export const TOPE_EVALUACION = "2099-12-31";
function fechaValida(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso <= TOPE_EVALUACION &&
    Number.isFinite(Date.parse(iso)) && sumarDias(iso, 0) === iso;
}

export function diasHastaEvaluacion(base: string, fecha: string): number | null {
  return fechaValida(base) && fechaValida(fecha) && fecha > base
    ? (Date.parse(fecha) - Date.parse(base)) / 86400000 : null;
}

export function fechaDeEvaluacion(base: string, dias: string): string {
  if (!/^\d+$/.test(dias) || Number(dias) < 1 || Number(dias) > (diasHastaEvaluacion(base, TOPE_EVALUACION) ?? 0)) return "";
  return sumarDias(base, Number(dias));
}

export function fechaConDia(iso: string): string {
  return fechaValida(iso) ? new Date(iso + "T12:00:00Z").toLocaleDateString("es-VE", {
    timeZone: ZONA, weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) : "";
}

// Una alerta de este tipo contiene exclusivamente la referencia al catálogo y su etiqueta.
// Las notas clínicas y los pedidos quedan siempre en alertas independientes.
export const PREFIJO_EVALUACION = "Próxima evaluación [";
const formato = /^Próxima evaluación \[([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\] · ([^\r\n]+)$/;

export function textoEvaluacion(tipo: TipoEvaluacion) {
  return PREFIJO_EVALUACION + tipo.id + "] · " + tipo.nombre.trim();
}

export function leerEvaluacion(texto: string, fecha: string | null) {
  const partes = formato.exec(texto);
  if (!partes || !fecha || !fechaValida(fecha)) return null;
  return { motivoId: partes[1], nombre: partes[2], fecha };
}

export function tituloAlerta(texto: string) {
  return texto.replace(formato, "Próxima evaluación · $2");
}

// Para el informe se usa exclusivamente el nombre del catálogo de la organización.
export function proximaEvaluacion(texto: string, fecha: string | null, tipos: TipoEvaluacion[]): ProximaEvaluacion | null {
  const alerta = leerEvaluacion(texto, fecha);
  const motivo = alerta && tipos.find((t) => t.id === alerta.motivoId && textoEvaluacion(t) === texto);
  return alerta && motivo ? { tipo: motivo.nombre.trim(), fecha: alerta.fecha } : null;
}

export function tiposDeEvaluacion(items: TipoEvaluacion[]) {
  const prioridad = (t: TipoEvaluacion) => ({ POSV: 1, RVO: 2, PREV: 3 } as Record<string, number>)[t.codigo ?? ""] ?? 4;
  const vistos = new Set<string>();
  return items.slice().sort((a, b) => prioridad(a) - prioridad(b)).filter((item) => {
    const clave = item.nombre.trim().normalize("NFD").replace(/[\p{M}\s-]/gu, "").toLowerCase();
    if (!clave || vistos.has(clave) || textoEvaluacion(item).length > 500 || !formato.test(textoEvaluacion(item))) return false;
    vistos.add(clave);
    return true;
  });
}

// Dos equipos que parten de la misma consulta generan la misma PK. Si se descartó una
// programación, la siguiente toma como base la descartada, sin borrar su historial.
export async function idAlertaEvaluacion(consultaId: string, descartada: string | null) {
  const fuente = new TextEncoder().encode("proxima-evaluacion/" + consultaId + "/" + (descartada ?? ""));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", fuente));
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
