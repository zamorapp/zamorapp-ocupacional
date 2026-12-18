import type { Diagnostico, EstadoConsulta, FilaExamen, Medicamento, Paraclinico, SignosVitales } from "./consultas-tipos";
import { leerProcedimientos } from "./procedimientos-consulta";
import { leerSeguimientoDx } from "./revaloracion";
import { textoDiagnostico } from "./diagnostico-texto";
import { ETIQUETA_APTITUD, type Aptitud } from "./pacientes";
import { tieneTratamiento } from "./recipe";

export const TITULOS_HISTORIA = { historia: "Historia clínica laboral", general: "Informe médico general" } as const;
export type TipoHistoria = keyof typeof TITULOS_HISTORIA;
export type Periodo = { modo: TipoHistoria; desde: string; hasta: string; archivos: string[]; consultas?: string[] };
export type ConsultaPeriodo = {
  id: string; org_id: string; trabajador_id: string; empresa_id: string; medico_id: string | null;
  revision: number; fecha: string; hora_inicio: string; estado: EstadoConsulta; tipo: string;
  motivo: { nombre: string } | null; motivo_texto?: string | null; enfermedad_actual?: string | null;
  diagnosticos: Diagnostico[] | null; sano: boolean | null; seguimiento_dx?: unknown;
  aptitudes: { clasificacion: Aptitud } | { clasificacion: Aptitud }[] | null;
  reposos: { desde: string; hasta: string } | { desde: string; hasta: string }[] | null; indicaciones: string | null; tratamiento: Medicamento[] | null;
  observacion_privada: string | null; examen_fisico?: FilaExamen[] | null; examen_funcional?: FilaExamen[] | null;
  signos_vitales?: SignosVitales | null; paraclinicos?: Paraclinico[] | null; conclusiones?: string | null;
  firma_origen: string | null; recomendaciones_trabajador?: string | null;
};

export const idValido = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
const fechaValida = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s + "T00:00:00Z").getUTCDate() === Number(s.slice(-2));
export const corta = (s: string) => fechaValida(s) ? s.split("-").reverse().join("/") : "Sin fecha";

export function leerPeriodo(p: Record<string, string | string[] | undefined>, hoy: string, inicio: string): Periodo | null {
  const { modo = "historia", desde = inicio, hasta = hoy, anexo } = p;
  const consultas = typeof p.consultas === "string" ? p.consultas.split(",") : undefined;
  if (p.consultas !== undefined && (!consultas || !consultas.every(idValido) || new Set(consultas).size !== consultas.length)) return null;
  const archivos = anexo == null ? [] : Array.isArray(anexo) ? anexo : [anexo];
  if (Object.keys(p).some(k => !["modo","desde","hasta","anexo","consultas"].includes(k)) ||
    (modo !== "historia" && modo !== "general") || !fechaValida(desde) || !fechaValida(hasta) ||
    desde > hasta || hasta > hoy || !archivos.every(idValido) || new Set(archivos).size !== archivos.length ||
    archivos.length > 100) return null;
  return { modo, desde, hasta, archivos, ...(consultas ? { consultas } : {}) };
}
export function rutaPeriodo(trabajador: string, modo: TipoHistoria) {
  return "/imprimir/expediente/" + encodeURIComponent(trabajador) + "?modo=" + modo;
}
export function atencionesDelPeriodo(filas: ConsultaPeriodo[], periodo: Periodo) {
  const elegidas = periodo.consultas && new Set(periodo.consultas);
  const ordenadas = filas.filter(c => (!elegidas || elegidas.has(c.id)) && (c.estado === "cerrada" || c.estado === "firmada") &&
    c.fecha >= periodo.desde && c.fecha <= periodo.hasta)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || Date.parse(a.hora_inicio) - Date.parse(b.hora_inicio) || a.id.localeCompare(b.id));
  return elegidas && ordenadas.length !== elegidas.size ? [] : ordenadas;
}

export function edadEnConsulta(nacimiento: string | null | undefined, fecha: string) {
  if (!fechaValida(nacimiento) || !fechaValida(fecha) || fecha < nacimiento) return null;
  const edad = Number(fecha.slice(0,4)) - Number(nacimiento.slice(0,4)) - Number(fecha.slice(5) < nacimiento.slice(5));
  return edad <= 125 ? edad : null;
}

const limpio = (s: unknown) => typeof s === "string" ? s.trim().replace(/\s+/g," ") : "";
const texto = (lista: unknown[]) => lista.map(limpio).filter(Boolean).join(" · ");
const comparar = (s: string) => limpio(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\.$/,"");
function hallazgos(examen: FilaExamen[] | null | undefined) {
  const filas = Array.isArray(examen) ? examen.filter(x => limpio(x?.valor)) : [];
  if (!filas.length) return "Sin registro";
  const alteraciones = filas.filter(x => comparar(x.valor) !== comparar(x.normal) &&
    !/^(normal|sin alteraciones|sin hallazgos|sin particularidades|no refiere)$/.test(comparar(x.valor)));
  return alteraciones.map(x => texto([x.nombre, x.valor])).join(" · ") || "Sin cambios respecto a los valores normales registrados";
}

export function sintesis(c: ConsultaPeriodo, nacimiento?: string | null) {
  const edad = edadEnConsulta(nacimiento, c.fecha);
  const aptitud = (Array.isArray(c.aptitudes) ? c.aptitudes[0] : c.aptitudes)?.clasificacion;
  const base = Array.isArray(c.diagnosticos) ? c.diagnosticos.filter(d => limpio(d?.descripcion) || (limpio(d?.cie10) && limpio(d.cie10) !== "—"))
    .sort((a, b) => Number(b.principal) - Number(a.principal)) : [];
  const { diagnosticos } = leerSeguimientoDx(base, c.seguimiento_dx);
  const sana = !diagnosticos.length && c.sano === true && (c.estado === "cerrada" || c.estado === "firmada");
  const sinDx = sana ? (edad !== null && edad >= 18 ? "Adulto sano" : "Paciente sano") : "Sin diagnóstico registrado";
  const dx = diagnosticos.map(x => textoDiagnostico(x.cie10, x.descripcion));
  const conNotas = diagnosticos.map((x,i) => texto([dx[i], x.nota && "Evolución · " + x.nota]));
  const procedimientos = leerProcedimientos(c.observacion_privada ?? "").seleccion;
  const reposos = (Array.isArray(c.reposos) ? c.reposos : c.reposos ? [c.reposos] : []).map(r =>
    r.desde === r.hasta ? corta(r.desde) : corta(r.desde) + " al " + corta(r.hasta));
  const medicinas = Array.isArray(c.tratamiento) ? c.tratamiento.filter(m => limpio(m?.medicina)) : [];
  const tratamiento = tieneTratamiento({ tratamiento: medicinas, indicaciones: limpio(c.indicaciones) });
  const farmacos = medicinas.map(m => texto([m.medicina, m.concentracion, m.dosis, m.via, m.frecuencia, m.duracion])).join(" / ");
  const examenes = Array.isArray(c.paraclinicos) ? c.paraclinicos.filter(p => limpio(p?.nombre)) : [];
  const sv = c.signos_vitales;
  return {
    id: c.id, fecha: c.fecha, hora: c.hora_inicio, revision: c.revision, estado: c.estado, tipo: c.tipo,
    motivo: limpio(c.motivo?.nombre) || "Consulta", detalle: texto([c.motivo_texto, c.enfermedad_actual]),
    dx: dx.length ? dx : [sinDx], diagnosticos: conNotas.length ? conNotas : [sinDx],
    sano: sana, adulto: edad !== null && edad >= 18, sinClasificar: !sana && dx.length === 0,
    aptitud, resultado: aptitud ? ETIQUETA_APTITUD[aptitud] : "",
    procedimientos, tratamiento, farmacos, indicaciones: limpio(c.indicaciones), reposos,
    fisico: hallazgos(c.examen_fisico), funcional: hallazgos(c.examen_funcional),
    signos: texto([sv?.ta && "TA " + sv.ta, sv?.fc && "FC " + sv.fc, sv?.fr && "FR " + sv.fr,
      sv?.temp && "Temperatura " + sv.temp, sv?.sat && "Saturación " + sv.sat, sv?.peso && "Peso " + sv.peso, sv?.talla && "Talla " + sv.talla]),
    estudios: examenes.map(p => texto([p.nombre, p.resultado || "Sin resultado registrado", p.unidad])),
    conclusiones: limpio(c.conclusiones),
  };
}

export type Sintesis = ReturnType<typeof sintesis>;
export const permiteConfirmarSano = (a: Pick<Sintesis, "adulto" | "sinClasificar" | "estado">) =>
  a.adulto && a.sinClasificar && (a.estado === "cerrada" || a.estado === "firmada");
export function indicesClinicos(n: unknown): n is number[] {
  return Array.isArray(n) && n.length <= 10000 && n.every(i => Number.isSafeInteger(i) && i > 0) && new Set(n).size === n.length;
}
export type AlcancePeriodo = { seleccion?: boolean; empresa: string; modo: TipoHistoria; desde: string; hasta: string; total: number; anexos: number };
export const prefijoPeriodo = (p: Pick<AlcancePeriodo, "modo" | "empresa">) =>
  "ejemplar-" + (p.modo === "historia" ? "hcl" : "gral") + "-" + p.empresa + "-";
export const detallePeriodo = (p: AlcancePeriodo) => TITULOS_HISTORIA[p.modo] +
  " · Ejemplar firmado por el trabajador · " + p.desde + " al " + p.hasta + " · " + p.total + (p.total === 1 ? " atención · " : " atenciones · ") + p.anexos + (p.anexos === 1 ? " anexo" : " anexos");

export function leerOriginalPeriodo(a: {nombre: string; tipo_mime: string; descripcion: string | null; consulta_id: string | null}, empresa: string) {
  if (!idValido(empresa) || a.consulta_id !== null || !a.nombre || a.tipo_mime !== "application/pdf") return null;
  const modo = (["historia", "general"] as const).find(m => a.nombre.startsWith(prefijoPeriodo({ modo: m, empresa })));
  if (!modo || !/^[a-f0-9]{16}\.pdf$/.test(a.nombre.slice(prefijoPeriodo({ modo, empresa }).length))) return null;
  const partes = a.descripcion?.match(/ · (\d{4}-\d\d-\d\d) al (\d{4}-\d\d-\d\d) · (\d+) (?:atención|atenciones) · (\d+) anexos?$/);
  if (!partes) return null;
  const [, desde, hasta, n, k] = partes;
  const p = { modo, empresa, desde, hasta, total: Number(n), anexos: Number(k) };
  if (!fechaValida(desde) || !fechaValida(hasta) || desde > hasta || !Number.isSafeInteger(p.total) ||
      !p.total || !Number.isSafeInteger(p.anexos) || detallePeriodo(p) !== a.descripcion) return null;
  return p;
}

const frase = (s: string) => s.replace(/[\s.]+$/, "") + ".";
export function relatoConsulta(a: Sintesis) {
  const examen = (nombre: string, resultado: string) => {
    if (resultado === "Sin registro") return "No consta el examen " + nombre + ".";
    if (resultado === "Sin cambios respecto a los valores normales registrados") return "El examen " + nombre + " no mostró alteraciones en los aspectos registrados.";
    return frase("En el examen " + nombre + " se documentó lo siguiente. " + resultado);
  };
  return [
    frase("El " + corta(a.fecha) + " se realizó la evaluación de " + a.motivo + (a.detalle ? ". " + a.detalle : "")),
    examen("funcional", a.funcional), examen("físico", a.fisico),
    a.signos && frase("Se registraron las siguientes mediciones. " + a.signos),
    a.sano || a.sinClasificar ? frase(a.diagnosticos[0]) :
      frase((a.diagnosticos.length === 1 ? "Se registró el diagnóstico de " : "Se registraron los diagnósticos de ") + a.diagnosticos.join(" y ")),
    a.procedimientos.length ? frase("Se practicó " + a.procedimientos.map(x => x.toLowerCase()).join(" y ")) : "No constan procedimientos.",
    a.tratamiento ? frase("Se indicó " + texto([a.farmacos, a.indicaciones])) : "No consta tratamiento indicado.",
    a.reposos.length ? frase("Se indicó reposo " + a.reposos.map(r => (r.includes(" al ") ? "del " : "el ") + r).join(" y ")) : "No consta reposo médico.",
    a.estudios.length > 0 && frase("Se documentaron estudios complementarios. " + a.estudios.join(" / ")),
    a.resultado && frase("El dictamen de aptitud fue «" + a.resultado + "»"), a.conclusiones && frase(a.conclusiones),
  ].filter(Boolean).join(" ");
}
