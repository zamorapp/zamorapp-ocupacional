import { hoyCaracas } from "./fecha";

export type ConsultaVacacional = { id: string; fecha: string; codigo: "PREV" | "POSV" };
export type CicloVacacional = {
  id: string;
  pre: string;
  post: string | null;
  regreso: string | null;
  promedio: number | null;
  muestras: number;
};

// Sin una clave que vincule la consulta con el descanso, solo asociamos salidas
// cercanas. Es una regla de asociación, no un plazo de evaluación ni un filtro
// del historial de consultas firmadas.
const MAX_DIAS_HASTA_SALIDA = 30;
const MAX_DIAS_VACACIONES = 120; // mismo límite de public.vacaciones

function fechaCivil(valor: string) {
  // Las columnas date ya representan días de Caracas. Solo se convierte un
  // instante si trae zona explícita, nunca con el huso del equipo.
  if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(valor)) return null;
  const fecha = valor.slice(0, 10);
  if (new Date(fecha + "T12:00:00Z").getUTCDate() !== Number(fecha.slice(8))) return null;
  if (valor === fecha) return fecha;
  if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(valor) || !Number.isFinite(Date.parse(valor))) return null;
  return hoyCaracas(valor);
}

// Diferencia de días de calendario. Las horas de las consultas no intervienen.
const dias = (desde: string, hasta: string) => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000;

/** Entradas de una sola organización, empresa y persona, con consultas firmadas.
 * El promedio estima un intervalo entre evaluaciones, nunca un regreso real. */
export function ciclosVacacionales(
  consultas: ConsultaVacacional[],
  vacaciones: { desde: string; regreso: string }[],
): CicloVacacional[] {
  const unicas = new Map<string, ConsultaVacacional | null>();
  for (const c of consultas) {
    const fecha = fechaCivil(c.fecha);
    if (!fecha || !c.id || (c.codigo !== "PREV" && c.codigo !== "POSV")) continue;
    const anterior = unicas.get(c.id);
    if (anterior === undefined) unicas.set(c.id, { ...c, fecha });
    else if (anterior && (anterior.fecha !== fecha || anterior.codigo !== c.codigo)) {
      // Dos versiones incompatibles de una misma consulta no son dos visitas.
      unicas.set(c.id, null);
    }
  }
  // Si coinciden PREV y POSV, la PREV abre el ciclo antes de revisar la POSV.
  // Así esa POSV no puede cerrar ni el ciclo anterior ni uno de cero días.
  const ordenadas = [...unicas.values()].filter(c => c !== null).sort((a, b) =>
    a.fecha.localeCompare(b.fecha) || b.codigo.localeCompare(a.codigo) || a.id.localeCompare(b.id)
  );
  const ciclos: CicloVacacional[] = [];
  let total = 0;
  let muestras = 0;
  for (const c of ordenadas) {
    const actual = ciclos.at(-1);
    if (c.codigo === "PREV") {
      if (actual?.pre === c.fecha) continue; // el mismo día no abre dos períodos
      ciclos.push({
        id: c.id, pre: c.fecha, post: null, regreso: null,
        promedio: muestras >= 2 ? Math.round(total / muestras) : null, muestras,
      });
    } else if (actual && !actual.post && c.fecha > actual.pre) {
      actual.post = c.fecha;
      total += dias(actual.pre, c.fecha);
      muestras++;
    }
  }

  // Un descanso pertenece, como máximo, a la última PREV previa a la salida.
  // Si dos períodos distintos encajan, no adivinar cuál corresponde.
  const periodos = new Map<string, { desde: string; regreso: string }>();
  for (const v of vacaciones) {
    const desde = fechaCivil(v.desde);
    const regreso = fechaCivil(v.regreso);
    if (!desde || !regreso || regreso <= desde || dias(desde, regreso) > MAX_DIAS_VACACIONES) continue;
    periodos.set(desde + "/" + regreso, { desde, regreso });
  }
  let i = -1;
  const asociados = new Set<number>();
  for (const { desde, regreso } of [...periodos.values()].sort((a, b) => a.desde.localeCompare(b.desde))) {
    while (i + 1 < ciclos.length && ciclos[i + 1].pre <= desde) i++;
    if (i < 0) continue;
    const ciclo = ciclos[i];
    if (dias(ciclo.pre, desde) > MAX_DIAS_HASTA_SALIDA || (ciclo.post && regreso > ciclo.post)) continue;
    if (ciclos[i + 1] && regreso >= ciclos[i + 1].pre) continue;
    ciclo.regreso = asociados.has(i) ? null : regreso;
    asociados.add(i);
  }
  return ciclos.reverse();
}
