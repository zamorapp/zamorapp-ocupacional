import type { FilaRiesgo } from "./riesgos-puesto";
import { evaluar330 } from "./accidentes-330";

export type Etapa = "plan" | "ejecucion" | "verificacion";
export type Registro = {
  evaluacion_id: string;
  fila_id: string;
  origen: FilaRiesgo;
  version: number;
  etapa: Etapa;
  fecha: string;
  responsable: string;
  detalle: string;
  tipo: FilaRiesgo["tipoMedida"];
  criterio: string;
  plazo: string | null;
  evidencia: string;
  participacion: string;
  resultado: "" | "eficaz" | "ineficaz" | "parcial" | "inconcluso";
  siguiente: string;
  justificacion: string;
};

export function prioridadMecanica(fila: FilaRiesgo) {
  if (fila.grupo !== "mecanico" || !fila.ntp330) return "";
  const r = evaluar330(fila.ntp330);
  return r.estado === "valorado" && (r.nivel === "I" || r.nivel === "II") ? r.nivel : "";
}

export function balance330(filas: FilaRiesgo[]) {
  const niveles = filas.map(prioridadMecanica);
  const uno = niveles.filter(n => n === "I").length;
  const dos = niveles.filter(n => n === "II").length;
  return [
    uno ? "La evaluación mecánica NTP 330 identifica " + uno + " de nivel I. Se requiere corrección urgente." : "",
    dos ? "La evaluación mecánica NTP 330 identifica " + dos + " de nivel II. Corregir e implantar controles." : "",
  ].filter(Boolean).join(" ");
}

export function faltaAccion(f: FilaRiesgo) {
  return (f.p * f.s >= 10 || !!prioridadMecanica(f))
    && (!f.medida?.trim() || !f.responsable || !f.tipoMedida || !f.plazo?.trim());
}

// Comparar el contenido independientemente del orden de claves de JSONB.
function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return "[" + valor.map(canonico).join(",") + "]";
  if (valor && typeof valor === "object") {
    return "{" + Object.entries(valor).filter(([,v])=>v !== undefined).sort(([a],[b])=>a<b?-1:a>b?1:0)
      .map(([k,v])=>JSON.stringify(k)+":"+canonico(v)).join(",")+"}";
  }
  return JSON.stringify(valor);
}

export function estadoMedida(fila: FilaRiesgo, registros: Registro[], hoy: string) {
  const historial = registros.filter(r=>r.fila_id === fila.id).sort((a,b)=>b.version-a.version);
  const anterior = historial[0];
  const cambio = !!anterior && canonico(anterior.origen)!==canonico(fila);
  const actual = cambio ? undefined : anterior;
  const eficaz = actual?.etapa === "verificacion" && actual.resultado === "eficaz";
  const plazo = eficaz ? null : actual?.plazo ?? null;
  const siguiente: Etapa = actual?.etapa === "plan" ? "ejecucion" : actual?.etapa === "ejecucion" ? "verificacion" : "plan";
  const estado = !actual ? "Sin plan" : eficaz ? "Eficaz" : siguiente === "ejecucion" ? "Por ejecutar"
    : siguiente === "verificacion" ? "Por verificar" : "Requiere ajuste";
  return {fila, historial, anterior, cambio, actual, eficaz, plazo, siguiente, estado,
    vencida: !!plazo && plazo < hoy, version: (anterior?.version ?? 0)+1, nivel: prioridadMecanica(fila)};
}

export function indicadorEficacia(items: ReturnType<typeof estadoMedida>[]) {
  const verificados = items.filter(i=>i.actual?.etapa === "verificacion").length;
  const eficaces = items.filter(i=>i.eficaz).length;
  return {verificados, eficaces, porcentaje: verificados ? Math.round(100*eficaces/verificados) : null};
}
