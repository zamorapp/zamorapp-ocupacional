/** Grupos de vigilancia descriptiva. Una persona puede aparecer en varios grupos. */
export const grupos = {
  respiratorio: "Respiratorias · J",
  muscular: "Osteomusculares · M",
  piel: "Piel y tejido subcutáneo · L",
  lesiones: "Lesiones y otras consecuencias · S–T",
} as const;
export type Grupo = keyof typeof grupos;
export type Semana = { desde: string; hasta: string; atendidos: number; codificados: number } & Record<Grupo, number>;
export type PanelPreventivo = {
  hoy: string;
  semanas: Semana[];
  restricciones: number;
  revisiones: number;
  disponibles: number;
  sinConfirmar: number;
  protocolos: number;
  revisar: number;
  sinPlan: number;
  vencidas: number;
  verificar: number;
  pendientes: { trabajador: string; fecha: string; tipo: "revision" | "entrega" }[];
};

// Umbrales operativos del piloto, sin interpretación causal ni diagnóstico automatizado.
export function comparar(semanas: Semana[], grupo: Grupo) {
  const [ultima, ...previas] = semanas;
  const casos = previas.reduce((total, s) => total + s[grupo], 0);
  const base = previas.reduce((total, s) => total + s.atendidos, 0);
  const actual = ultima?.atendidos ? ultima[grupo] / ultima.atendidos : null;
  const referencia = base ? casos / base : null;
  const suficiente = semanas.length === 5 && semanas.every(s => s.atendidos >= 10);
  const cambio = actual === null || referencia === null ? null : (actual - referencia) * 100;
  // Se comparan enteros para que 5 puntos exactos no fallen por redondeo.
  const alerta = suficiente && ultima[grupo] >= 5 &&
    ultima[grupo] * base >= 2 * casos * ultima.atendidos &&
    20 * (ultima[grupo] * base - casos * ultima.atendidos) >= base * ultima.atendidos;
  return { actual, referencia, casos, base, cambio, alerta, estado: !suficiente ? "Historia insuficiente"
    : alerta ? (casos === 0 ? "Señal nueva" : "Revisar aumento") : "Sin señal" };
}

export const medidas = {
  sistolica: ["Sistólica", "mmHg"], diastolica: ["Diastólica", "mmHg"],
  peso: ["Peso", "kg"], fc: ["Frecuencia cardíaca", "lpm"],
  fr: ["Frecuencia respiratoria", "rpm"], temp: ["Temperatura", "°C"], sat: ["Saturación", "%"],
} as const;
export type Medida = keyof typeof medidas;
export type Visita = {
  id: string; revision: number; fecha: string;
  hora_inicio?: string | null; firmada_en?: string | null;
  signos_vitales: Record<string, unknown> | null;
};
export function lectura(datos: Visita["signos_vitales"], medida: Medida): number | null {
  let valor = datos?.[medida];
  if (medida === "sistolica" || medida === "diastolica") {
    const par = String(datos?.ta ?? "").trim().match(/^([1-9]\d*)\s*\/\s*([1-9]\d*)$/);
    valor = par?.[medida === "sistolica" ? 1 : 2];
  }
  const texto = typeof valor === "number" || typeof valor === "string" ? String(valor).trim() : "";
  if (!/^\d+(?:[.,]\d+)?$/.test(texto)) return null;
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) && n > 0 && (medida !== "sat" || n <= 100) ? n : null;
}

export function evolucion(visitas: Visita[], medida: Medida) {
  // Orden descendente de consulta. Cada lectura conserva su fecha real aunque falten datos.
  const serie = visitas.map(v => ({ id: v.id, fecha: v.fecha, valor: lectura(v.signos_vitales, medida) }));
  const validas = serie.filter((s): s is typeof s & { valor: number } => s.valor !== null);
  const [ultima, anterior] = validas;
  return { serie, ultima, anterior, diferencia: anterior ? ultima.valor - anterior.valor : null };
}
