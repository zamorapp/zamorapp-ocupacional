import type { Adjunto } from "./adjuntos-tipos";
import { esFotoClinica, originalPara } from "./material-informe";

// Las rutas de los ejemplares incluyen el acto y su revisión. Solo una hoja
// declarada en el alcance de ese archivo se puede presentar como firmada.
const titulos = {
  informe: "Informe médico", atencion: "Constancia de atención médica", constancia: "Constancia de aptitud",
  reposo: "Reposo médico", "informe-trabajador": "Informe para el trabajador", preoperatoria: "Evaluación preoperatoria",
  recipe: "Récipe e indicaciones", orden: "Orden de exámenes", certificado: "Certificado de salud",
  referencia: "Referencia médica", reubicacion: "Reubicación laboral", libre: "Informe libre",
  "recomendaciones-laborales": "Recomendaciones y limitaciones laborales", oam: "Orden de atención médica ocupacional",
  "historia-consulta": "Historia clínica de esta atención",
} as const;

export type TipoFirmado = keyof typeof titulos;
export const esTipoFirmado = (tipo: string): tipo is TipoFirmado => Object.hasOwn(titulos, tipo);
export type CopiaFirmada = {
  id: string; tipo: TipoFirmado; revision: number; anterior: boolean; alcance: string; creada: string; fotos: number;
};
type Privado = Pick<Adjunto, "id" | "consulta_id" | "creado_en" | "nombre" | "descripcion" | "ruta" | "tipo_mime">;

export function rutaDelPaciente(a: Privado, org: string, persona: string) {
  const inicio = org + "/" + persona + "/";
  const final = a.ruta.slice(inicio.length);
  return !!org && !!persona && a.ruta.startsWith(inicio) &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}-/i.test(final) &&
    !!final.slice(37) && !/[/\\%?#\p{Cc}\p{Bidi_Control}]/u.test(final);
}

function identificar(a: Privado, consulta: string, revision: number) {
  if (!consulta || a.tipo_mime !== "application/pdf" || a.consulta_id !== null || !a.ruta.endsWith("-" + a.nombre.slice(-80))) return null;
  const m = /^ejemplar-([a-z-]+)-([0-9a-f-]+)-r([1-9]\d{0,5})-(\d{6}|[a-f0-9]{16})\.pdf$/.exec(a.nombre);
  if (!m || m[2] !== consulta || !esTipoFirmado(m[1]) || m[1] === "historia-consulta" || !Number.isSafeInteger(revision)) return null;
  const tipo = m[1], n = Number(m[3]);
  if (n > revision || !Number.isFinite(Date.parse(a.creado_en))) return null;
  if (tipo === "informe" || tipo === "atencion") {
    const original = originalPara(a, consulta, n, tipo);
    if (!original || original.tipo !== tipo || original.alcance.split(" · ").some(t => !Object.values<string>(titulos).includes(t))) return null;
    return { ...original, revision: n };
  }
  const alcance = titulos[tipo];
  const base = alcance + " · Ejemplar firmado por el trabajador · Revisión " + n;
  if (a.descripcion !== (m[4].length === 6 ? base : base + " · " + alcance)) return null;
  return { tipo, alcance, revision: n };
}

export function fotosPosteriores<T extends Privado>(archivos: T[], consulta: string, creada: string, org: string, persona: string) {
  const tiempo = Date.parse(creada);
  return archivos.filter(a => a.consulta_id === consulta && esFotoClinica(a) && rutaDelPaciente(a, org, persona) &&
    Date.parse(a.creado_en) > tiempo).sort((a, b) => Date.parse(a.creado_en) - Date.parse(b.creado_en) || a.id.localeCompare(b.id));
}

export function copiasDeConsulta(archivos: Privado[], org: string, persona: string, consulta: string, revision: number,
  actualFirmada: boolean, anteriores: number[], vista?: TipoFirmado): CopiaFirmada[] {
  const permitidas = new Set(anteriores.filter(n => n < revision));
  if (actualFirmada) permitidas.add(revision);
  return archivos.flatMap(a => {
    if (!rutaDelPaciente(a, org, persona)) return [];
    const original = identificar(a, consulta, revision);
    if (!original || !permitidas.has(original.revision)) return [];
    if (vista && !original.alcance.split(" · ").includes(titulos[vista])) return [];
    const fotos = original.tipo === "informe" && (!vista || vista === "informe")
      ? fotosPosteriores(archivos, consulta, a.creado_en, org, persona).length : 0;
    return [{ id: a.id, ...original, creada: a.creado_en, anterior: original.revision !== revision, fotos }];
  }).sort((a, b) => b.revision - a.revision || Number(b.tipo === vista) - Number(a.tipo === vista) ||
    Date.parse(b.creada) - Date.parse(a.creada) || a.id.localeCompare(b.id));
}

export function rutaFirmada(consulta: string, archivo: string, fotos = false) {
  return "/imprimir/firmado/" + encodeURIComponent(consulta) + "?archivo=" + encodeURIComponent(archivo) +
    (fotos ? "&fotos=posteriores" : "");
}
