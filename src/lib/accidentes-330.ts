// NTP 330 del INSST, cuadros 3 a 7. La comprobación de campo es de ZamorApp.
// ND aceptable no tiene valor numérico en el método. Nunca se calcula como riesgo cero.
export const FUENTE_330 = "https://www.insst.es/documentacion/colecciones-tecnicas/ntp-notas-tecnicas-de-prevencion/9-serie-ntp-numeros-296-a-330-ano-1994/ntp-330-sistema-simplificado-de-evaluacion-de-riesgos-de-accidente-1993";
export const ESCALAS = {
  nd: { 10: "Muy deficiente", 6: "Deficiente", 2: "Mejorable", A: "Aceptable · sin puntuar" },
  ne: { 4: "Continua", 3: "Frecuente", 2: "Ocasional", 1: "Esporádica" },
  nc: { 100: "Mortal o catastrófica", 60: "Muy grave", 25: "Grave", 10: "Leve" },
};
export const COMPROBACIONES = {
  acceso: "¿Está impedido el acceso involuntario a la zona de peligro?",
  barreras: "¿Los resguardos y dispositivos de protección funcionan?",
  energia: "¿Se controla la energía peligrosa al limpiar o intervenir el equipo?",
  metodo: "¿El personal conoce y aplica el procedimiento de trabajo?",
};
const opciones = { si: "Sí", no: "No", na: "No aplica" };
export const RESPUESTAS = opciones;
type Respuesta = keyof typeof opciones | "";
export type Accidente = {
  nd: keyof typeof ESCALAS.nd | null;
  ne: keyof typeof ESCALAS.ne | null;
  nc: keyof typeof ESCALAS.nc | null;
  verificacion: Record<keyof typeof COMPROBACIONES, Respuesta>;
  fundamento: string;
};
function escala<T extends number>(valor: unknown, lista: Record<T, string>): T | null {
  return typeof valor === "number" && Object.hasOwn(lista, valor) ? valor as T : null;
}
export function limpiar330(v?: Partial<Accidente> | null): Accidente {
  function respuesta(c: keyof typeof COMPROBACIONES): Respuesta {
    const r = v?.verificacion?.[c];
    return r && typeof r === "string" && Object.hasOwn(opciones, r) ? r : "";
  }
  return {
    nd: v?.nd === "A" ? "A" : escala<Extract<Accidente["nd"], number>>(v?.nd, ESCALAS.nd),
    ne: v?.nd === "A" ? null : escala(v?.ne, ESCALAS.ne),
    nc: v?.nd === "A" ? null : escala(v?.nc, ESCALAS.nc),
    verificacion: { acceso: respuesta("acceso"), barreras: respuesta("barreras"), energia: respuesta("energia"), metodo: respuesta("metodo") },
    fundamento: typeof v?.fundamento === "string" ? v.fundamento.slice(0, 800) : "",
  };
}
export const intervenciones = [
  ["I", "Situación crítica. Corregir con urgencia.", "#be123c"],
  ["II", "Corregir e implementar controles.", "#c2410c"],
  ["III", "Valorar mejoras y justificar la intervención.", "#a16207"],
  ["IV", "Mantener el control y revisar ante cambios.", "#047857"],
] as const;

export function evaluar330(datos: Accidente) {
  const { nd, ne, nc, verificacion, fundamento } = limpiar330(datos);
  const control = Object.values(verificacion);
  if (control.includes("")) return { estado: "pendiente", falta: "Completa la verificación de campo." } as const;
  if (!fundamento.trim()) return { estado: "pendiente", falta: "Documenta el escenario y justifica la valoración." } as const;
  if (nd === "A") {
    if (control.includes("no") || !control.includes("si")) return { estado: "pendiente", falta: "Revisa la deficiencia. Hay controles ausentes o ninguno aplicable." } as const;
    return { estado: "aceptable" } as const;
  }
  if (!nd || !ne || !nc) return { estado: "pendiente", falta: "Asigna deficiencia, exposición y consecuencias." } as const;
  const np = nd * ne;
  const probabilidad = np >= 24 ? "muy alta" : np >= 10 ? "alta" : np >= 6 ? "media" : "baja";
  const nr = np * nc;
  const [nivel, accion, color] = intervenciones[nr >= 600 ? 0 : nr >= 150 ? 1 : nr >= 40 ? 2 : 3];
  return { estado: "valorado", nd, ne, nc, np, probabilidad, nr, nivel, accion, color } as const;
}
export function pendiente330(f: { grupo: string; ntp330?: Accidente }) {
  return f.grupo === "mecanico" && !!f.ntp330 && evaluar330(f.ntp330).estado === "pendiente";
}
