// Lecturas de la copia del teléfono para las pantallas de /movil (todo en memoria tras abrir con el PIN).
import { coincidePersona, indicePersona, prepararBusquedaPersona } from "../busqueda-persona";
import type { Fila, Motor } from "./motor";

export type Paciente = { id: string; cedula: string; nombres: string; apellidos: string; numero: number | null; empresa: string; estado: string };

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const s = (v: unknown) => (v == null ? "" : String(v));

export function empresas(m: Motor) {
  return [...m.tabla("public.empresas").values()]
    .filter((e) => e.activa !== false)
    .map((e) => ({ id: s(e.id), nombre: s(e.nombre_comercial || e.razon_social) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

function nombreEmpresa(m: Motor, id: unknown) {
  const e = m.tabla("public.empresas").get(s(id));
  return e ? s(e.nombre_comercial || e.razon_social) : "";
}

export function paciente(m: Motor, id: string): (Paciente & { fila: Fila }) | null {
  const t = m.tabla("public.trabajadores").get(id);
  if (!t) return null;
  return { id, cedula: s(t.cedula), nombres: s(t.nombres), apellidos: s(t.apellidos), numero: (t.numero_historia as number) ?? null,
           empresa: nombreEmpresa(m, t.empresa_id), estado: s(t.estado), fila: t };
}

// El motor sustituye la fila al sincronizar. La clave débil evita retener las filas que salen de la copia.
const indicesPacientes = new WeakMap<Fila, string>();

export function buscarPacientes(m: Motor, texto: string, limite?: number): Paciente[] {
  const consulta = prepararBusquedaPersona(texto);
  if (consulta.vacia) return [];
  const salida: Paciente[] = [];
  for (const t of m.tabla("public.trabajadores").values()) {
    let indice = indicesPacientes.get(t);
    if (indice === undefined) {
      indice = indicePersona(s(t.nombres), s(t.apellidos), s(t.cedula));
      indicesPacientes.set(t, indice);
    }
    if (!coincidePersona(indice, consulta)) continue;
    const p = paciente(m, s(t.id));
    if (p) salida.push(p);
  }
  // Ordenar la copia completa antes de limitar, aunque la cédula exacta esté al final.
  const exacta = (p: Paciente) => Number(consulta.digitos !== "" && p.cedula.replace(/\D/g, "") === consulta.digitos);
  salida.sort((a, b) => exacta(b) - exacta(a) || a.apellidos.localeCompare(b.apellidos) || a.nombres.localeCompare(b.nombres));
  return limite == null ? salida : salida.slice(0, limite);
}

export function consultasDe(m: Motor, trabajadorId: string) {
  const dx = diagnosticosPorConsulta(m);
  return [...m.tabla("clinico.consultas").values()]
    .filter((c) => c.trabajador_id === trabajadorId)
    .sort((a, b) => s(b.fecha).localeCompare(s(a.fecha)) || s(b.hora_inicio).localeCompare(s(a.hora_inicio)))
    .map((c) => ({ fila: c, diagnosticos: dx.get(s(c.id)) ?? [], motivo: nombreItem(m, c.motivo_id) }));
}

export function diagnosticosPorConsulta(m: Motor) {
  const mapa = new Map<string, Fila[]>();
  for (const d of m.tabla("clinico.diagnosticos").values()) {
    const k = s(d.consulta_id);
    mapa.set(k, [...(mapa.get(k) ?? []), d]);
  }
  for (const l of mapa.values()) l.sort((a, b) => Number(b.principal) - Number(a.principal));
  return mapa;
}

export const repososDe = (m: Motor, trabajadorId: string) =>
  [...m.tabla("clinico.reposos").values()].filter((r) => r.trabajador_id === trabajadorId).sort((a, b) => s(b.desde).localeCompare(s(a.desde)));

export const reposoDeConsulta = (m: Motor, consultaId: string) =>
  [...m.tabla("clinico.reposos").values()].find((r) => r.consulta_id === consultaId) ?? null;

// El teléfono guarda la lista base y la personalizada. Usar la de la organización
// cuando existe, sin sustituir el identificador de una consulta que se reabre.
export function motivosMovil(m: Motor, actual: string) {
  const filas = items(m, "motivo_consulta");
  const clave = (fila: Fila) => [s(fila.codigo).trim().toUpperCase(), sinAcentos(s(fila.nombre).trim())].join("|");
  const opciones = new Map<string, Fila>();
  for (const fila of filas) {
    const k = clave(fila);
    const previa = opciones.get(k);
    if (!previa || fila.id === actual || (previa.id !== actual && !previa.org_id && fila.org_id)) opciones.set(k, fila);
  }
  return [...opciones.values()];
}

export function items(m: Motor, lista: string) {
  const org = m.meta.equipo?.org_id;
  return [...m.tabla("public.lista_items").values()]
    .filter((i) => i.lista === lista && i.activo !== false && (i.org_id == null || i.org_id === org))
    .sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0) || s(a.nombre).localeCompare(s(b.nombre)));
}

export function nombreItem(m: Motor, id: unknown) {
  return id ? s(m.tabla("public.lista_items").get(s(id))?.nombre) : "";
}

// Cada fuente tiene su propio cupo para que el historial no desplace el catálogo.
export function buscarDiagnosticos(m: Motor, texto: string, limite = 15) {
  const palabras = sinAcentos(texto.trim()).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const coincide = (t: string) => { const x = sinAcentos(t); return palabras.every((p) => x.includes(p)); };
  const textoDe = (codigo: string, descripcion: string) => `${codigo} ${codigo.replace(".", "")} ${descripcion}`;
  const clave = (codigo: string, descripcion: string) => JSON.stringify([codigo, sinAcentos(descripcion)]);
  const propios = items(m, "diagnostico")
    .map((i) => ({ cie10: s(i.codigo), descripcion: s(i.nombre), usos: 0, fuente: "Mis diagnósticos" }))
    .filter((i) => coincide(textoDe(i.cie10, i.descripcion))).slice(0, limite);
  const clavesPropias = new Set(propios.map((i) => clave(i.cie10, i.descripcion)));
  const usos = new Map<string, { cie10: string; descripcion: string; usos: number }>();
  for (const d of m.tabla("clinico.diagnosticos").values()) {
    const cie10 = s(d.cie10), descripcion = s(d.descripcion);
    if (!coincide(textoDe(cie10, descripcion))) continue;
    const k = clave(cie10, descripcion);
    if (clavesPropias.has(k)) continue;
    const u = usos.get(k);
    if (u) u.usos++; else usos.set(k, { cie10, descripcion, usos: 1 });
  }
  const usados = [...usos.values()].sort((a, b) => b.usos - a.usos).slice(0, limite).map((d) => ({ ...d, fuente: "Más usados" }));
  const oficiales = [...m.tabla("public.cie10").values()]
    .filter((c) => coincide(s(c.busqueda) || textoDe(s(c.codigo), s(c.descripcion))))
    .slice(0, limite).map((c) => ({ cie10: s(c.codigo), descripcion: s(c.descripcion), usos: 0, fuente: "CIE-10" }));
  return [...propios, ...usados, ...oficiales];
}
