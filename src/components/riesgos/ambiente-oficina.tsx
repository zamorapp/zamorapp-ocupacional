import { resumenAmbiente, type PuestoEvaluado } from "@/lib/riesgos-puesto";

export function AmbienteOficina({ puestos, impreso = false }: { puestos: PuestoEvaluado[]; impreso?: boolean }) {
  if (puestos.length === 0) return null;
  return <section className={impreso ? "mt-2 break-inside-avoid space-y-1 text-[10px]" : "space-y-4 rounded-xl border bg-card p-4 text-sm"}>
    <h3 className="font-semibold">Ambiente de oficina · {puestos.length} {puestos.length === 1 ? "puesto" : "puestos"}</h3>
    {resumenAmbiente(puestos).map((m) => (
      <div key={m.clave} className={impreso ? "grid grid-cols-[26%_28%_1fr] items-center gap-2" : "space-y-1"}>
        <span className="font-medium">{m.nombre}</span>
        <div className="flex h-2 overflow-hidden rounded-full" aria-hidden="true" style={{ printColorAdjust: "exact" }}>
          <span className="bg-orange-600" style={{ width: (100 * m.revisar / puestos.length) + "%" }} />
          <span className="bg-teal-600" style={{ width: (100 * m.enBanda / puestos.length) + "%" }} />
          <span className="bg-slate-300" style={{ width: (100 * m.sinComparar / puestos.length) + "%" }} />
        </div>
        <div className="flex flex-wrap gap-x-3 text-[0.93em]">
          <span><b>{m.revisar}</b> revisar</span><span><b>{m.enBanda}</b> en referencia</span><span><b>{m.sinComparar}</b> sin comparar</span>
        </div>
      </div>
    ))}
    <p className="text-[0.93em] opacity-80">Los rangos de confort son orientativos. Una lectura puntual de ruido queda sin comparar. El análisis de exposición requiere un promedio ponderado de ocho horas. Verifica el método y los requisitos aplicables antes de emitir conclusiones.</p>
  </section>;
}
