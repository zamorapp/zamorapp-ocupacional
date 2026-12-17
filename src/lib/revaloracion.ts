import type { DatosConsulta, Diagnostico, Origen } from "./consultas-tipos";
import type { AlertaClinica } from "./alertas-tipos";
import { leerEvaluacion } from "./proxima-evaluacion";

export type ReferenciaDx = { id: string; revision: number; fecha: string; revisada: boolean };
export type AnteriorDx = { id: string; fecha: string; revision: number; hora: string; motivo: string; diagnosticos: Diagnostico[] };
export type ContextoDx = { id: string; org: string; trabajador: string; empresa: string; fecha: string; hora: string };
type Fila = Record<string, unknown>;
type Dx = Pick<Diagnostico, "cie10" | "descripcion" | "nota"> & { principal?: boolean; origen?: string; sistema?: string };
export type AlertaDx = Pick<AlertaClinica, "consultaId" | "revisadaEnConsulta" | "estado" | "texto" | "revisarAntes">;
export const MAX_NOTA_DX = 600;

export function revaloracionOcupacional(motivo?: { codigo?: string | null; nombre?: string | null } | null) {
  if (texto(motivo?.codigo).toUpperCase() === "RVO") return true;
  const nombre = texto(motivo?.nombre).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /^re[ -]?(valoracion|valuacion|evaluacion)\s+ocupacional\b/.test(nombre);
}

function texto(v: unknown) { return typeof v === "string" ? v.trim() : ""; }
function origen(v: unknown): v is Origen {
  return v === "comun" || v === "ocupacional" || v === "accidente_comun" || v === "accidente_laboral";
}
const fecha = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v));
function hora(v: string) {
  if (!v) return NaN;
  return /^\d\d:\d\d/.test(v) ? Date.parse("2000-01-01T" + v + "Z") : Date.parse(v);
}
export function esAnterior(a: Pick<AnteriorDx, "fecha" | "hora">, actual: Pick<ContextoDx, "fecha" | "hora">) {
  return fecha(a.fecha) && fecha(actual.fecha) && (a.fecha < actual.fecha ||
    (a.fecha === actual.fecha && hora(a.hora) < hora(actual.hora)));
}

// Tanto en la base de la sesión como en el teléfono, solo se toman campos
// clínicos del diagnóstico. No se copian notas, ids, permisos ni tratamientos.
export function anterioresDx(filas: Fila[], actual: ContextoDx): AnteriorDx[] {
  if (!actual.trabajador || !actual.empresa || !actual.org) return [];
  return filas.flatMap(c => {
    const id = texto(c.id);
    const fecha = texto(c.fecha), hora = texto(c.hora_inicio);
    if (!id || id === actual.id || c.org_id !== actual.org || c.trabajador_id !== actual.trabajador ||
      c.empresa_id !== actual.empresa || (c.estado !== "cerrada" && c.estado !== "firmada") ||
      !esAnterior({ fecha, hora }, actual)) return [];
    const filasDx = Array.isArray(c.diagnosticos) && !c.sano ? c.diagnosticos : [];
    const diagnosticos = filasDx.flatMap((x: Fila) => {
      const descripcion = texto(x?.descripcion);
      if (!descripcion || !origen(x.origen) || (x.consulta_id && x.consulta_id !== id) || (x.org_id && x.org_id !== actual.org)) return [];
      return [{ descripcion, cie10: texto(x.cie10), sistema: texto(x.sistema), origen: x.origen, principal: x.principal === true }];
    }).sort((a,b) => Number(b.principal) - Number(a.principal));
    const vistos = new Set<string>();
    const unicos = diagnosticos.filter(x => {
      const k = JSON.stringify([clave(x), x.origen, x.sistema]);
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    }).map((x, i) => ({ ...x, principal: i === 0 }));
    const motivo = texto((c.motivo as Fila | null)?.nombre) || texto(c.motivo);
    return [{ id, fecha, hora, motivo, revision: Number.isSafeInteger(c.revision) && Number(c.revision) > 0 ? Number(c.revision) : 1,
      diagnosticos: unicos }];
  }).sort((a,b) => b.fecha.localeCompare(a.fecha) || hora(b.hora) - hora(a.hora) || a.id.localeCompare(b.id));
}

// Una alerta exacta prevalece sobre una atención intermedia. Si la alerta
// apunta a un registro no disponible o ambiguo, nunca se elige otro a ciegas.
export function elegirOrigenDx(anteriores: AnteriorDx[], alertas: AlertaDx[], consulta: string, motivo: string, dia: string) {
  const controles = alertas.flatMap(a => {
    const plan = leerEvaluacion(a.texto, a.revisarAntes);
    if (!plan || plan.motivoId !== motivo || !a.consultaId || a.consultaId === consulta ||
        !(a.estado === "pendiente" || (a.estado === "revisada" && a.revisadaEnConsulta === consulta))) return [];
    return [{ id: a.consultaId, fecha: plan.fecha, revisada: a.revisadaEnConsulta === consulta }];
  });
  const exactas = controles.filter(c => c.fecha === dia || c.revisada);
  const candidatas = exactas.length ? exactas : controles;
  const ids = new Set(candidatas.map(a => a.id));
  if (ids.size) {
    const asociada = ids.size === 1 && candidatas.some(c => c.fecha <= dia || c.revisada)
      ? anteriores.find(c => ids.has(c.id)) : null;
    return asociada?.diagnosticos.length ? asociada : null;
  }
  const [ultima, otra] = anteriores;
  if (!ultima?.diagnosticos.length || (otra && otra.fecha === ultima.fecha &&
    !(hora(ultima.hora) > hora(otra.hora)))) return null;
  return ultima;
}

export function precargarDx(d: DatosConsulta, motivo: { codigo?: string | null; nombre?: string | null } | undefined,
  fuentes: AnteriorDx[] | null | undefined, planes: AlertaDx[], inicio: string) {
  if (!fuentes || d.estado !== "borrador" || d.revision !== 1 || d.sano || d.referenciaDx || d.diagnosticos.length ||
    !d.motivoId || !revaloracionOcupacional(motivo)) return d;
  const anteriores = fuentes.filter(a => esAnterior(a, { fecha: d.fecha, hora: inicio }));
  const fuente = elegirOrigenDx(anteriores, planes, d.id, d.motivoId, d.fecha);
  return fuente ? { ...d, ...alRevalorar(fuente) } : d;
}

export function precargaIntacta(actual: { referenciaDx?: ReferenciaDx | null; diagnosticos: Dx[] }, origenes?: AnteriorDx[] | null) {
  const base = origenes?.find(a => a.id === actual.referenciaDx?.id);
  const comparar = (d: Dx) => JSON.stringify([d.cie10, d.descripcion, d.origen, d.sistema ?? "", !!d.principal, d.nota ?? ""]);
  return !!base && !actual.referenciaDx?.revisada && actual.diagnosticos.length === base.diagnosticos.length &&
    actual.diagnosticos.every((d, i) => comparar(d) === comparar(base.diagnosticos[i]));
}

export function alRevalorar(base: AnteriorDx) {
  return { diagnosticos: base.diagnosticos.map(x => ({ ...x })),
    referenciaDx: { id: base.id, fecha: base.fecha, revision: base.revision, revisada: false } };
}

// Se enlaza la nota por diagnóstico y no por su posición. Una edición desde
// un cliente anterior no puede reasignarla a otra enfermedad por reordenación.
function clave(x: Dx) {
  return JSON.stringify([texto(x.cie10).toUpperCase() || "—", texto(x.descripcion)]);
}

export function seguimientoDx(diagnosticos: Dx[], fuente?: ReferenciaDx | null) {
  const notas = diagnosticos.flatMap(x => texto(x.descripcion) && texto(x.nota)
    ? [{ clave: clave(x), texto: texto(x.nota).slice(0, MAX_NOTA_DX) }] : []);
  if (notas.some(n => diagnosticos.filter(x => clave(x) === n.clave).length !== 1)) {
    throw Error("Hay dos diagnósticos idénticos. Diferéncialos antes de guardar la nota.");
  }
  if (!fuente && !notas.length) return null;
  return { fuente: fuente ? { id: fuente.id, fecha: fuente.fecha, revision: fuente.revision, revisada: !!fuente.revisada } : null, notas };
}

export function leerSeguimientoDx<T extends Dx>(diagnosticos: T[], datos: unknown) {
  const registro = datos as { fuente?: ReferenciaDx; notas?: {clave: string; texto: string}[] } | null;
  const f = registro?.fuente;
  const referenciaDx = f && typeof f.id === "string" && f.id && fecha(f.fecha) && Number.isSafeInteger(f.revision) && f.revision > 0 ?
    { id: f.id, fecha: f.fecha, revision: f.revision, revisada: f.revisada === true } : null;
  const notas = Array.isArray(registro?.notas) ? registro.notas : [];
  return { referenciaDx, diagnosticos: diagnosticos.map(d => {
    const k = clave(d), matches = notas.filter(n => n?.clave === k);
    if (matches.length !== 1 || diagnosticos.filter(x => clave(x) === k).length !== 1) return d;
    const nota = texto(matches[0].texto).slice(0, MAX_NOTA_DX);
    return nota ? { ...d, nota } : d;
  }) };
}
