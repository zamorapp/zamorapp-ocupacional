import type { ClaveMetodo, Resultado } from "@/lib/ergonomia";

export const tomas: Partial<Record<ClaveMetodo, string>> = {
  reba: "Cuerpo completo de lado y de frente, apoyos y fase de mayor esfuerzo.",
  rula: "Vista lateral del lado evaluado y detalle de antebrazo y muñeca.",
  rosa: "Vista lateral de silla y monitor, y vista superior de teclado y ratón.",
  niosh: "Origen y destino de la carga, agarre y referencias de distancia. Mide los valores en campo.",
  kim: "Carro, ruedas y recorrido, con pendientes y obstáculos.",
  ocra: "Una secuencia del ciclo, con detalle de manos y agarre. Cronometra el ciclo en campo.",
  deb: "Plano general del puesto y detalle del factor que se desea mejorar.",
};

const pasos = ["Aceptable", "Vigilar", "Programar", "Pronto", "Inmediato"];
const colores = ["#047857", "#0e7490", "#a16207", "#c2410c", "#be123c"];

export function EscalaAccion({ resultado }: { resultado: Resultado }) {
  if (!resultado.completo) return null;
  const nivel = resultado.urgencia;
  return (
    <div className="my-2 break-inside-avoid space-y-1" style={{ printColorAdjust: "exact" }}>
      <div className="text-[0.9em] font-semibold">Prioridad de acción de ZamorApp · {pasos[nivel]}</div>
      <div className="flex gap-1" aria-hidden="true">
        {pasos.map((texto, i) => (
          <div key={texto} className="flex-1 rounded-sm" style={{ height: "0.6rem", backgroundColor: colores[i], opacity: i === nivel ? 1 : 0.2 }} />
        ))}
      </div>
      <div className="flex justify-between text-[0.8em] opacity-80"><span>Menor</span><span>Mayor urgencia</span></div>
    </div>
  );
}
