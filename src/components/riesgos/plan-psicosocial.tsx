import { analizarPlan } from "@/lib/analisis-psicosocial";
import { porcentaje, type Medida, type Resultados } from "@/lib/psicosocial";

export function AlcanceIstas({ cantidad }: { cantidad: number }) {
  return <aside className={"rounded-xl border p-3 text-sm " + (cantidad >= 25 ? "border-amber-500 bg-amber-500/10" : "bg-muted/40")}>
    <b>{cantidad >= 25 ? "Revisa la versión antes de repartir códigos" : "Alcance de la versión corta · CoPsoQ-istas21"}</b>
    <p className="mt-1">La <a href="https://copsoq.istas21.net/ficheros/documentos/vcorta_CopSoqv1-5.pdf" className="underline" target="_blank" rel="noreferrer">versión corta de 2010</a> corresponde a empresas con menos de 25 personas. Para 25 o más, ISTAS indica la <a href="https://copsoq.istas21.net/index.asp?ra_id=52" className="underline" target="_blank" rel="noreferrer">versión media</a>, que requiere su propio procedimiento.</p>
    <p className="mt-1 text-xs">Cuenta la plantilla completa, aunque se evalúe un área. El mínimo de respuestas protege el anonimato. Evita nombres y fotos de participantes.</p>
  </aside>;
}

export function PlanPsicosocial({ res, medidas, impreso = false }: { res: Resultados; medidas: Medida[]; impreso?: boolean }) {
  const filas = analizarPlan(res, medidas);
  if (!filas.length) return null;
  const sinPlan = filas.filter((f) => f.estado !== "Plan definido" && f.rojo > 0);
  return <section className={impreso ? "my-2 break-inside-avoid text-[10px]" : "space-y-3 rounded-xl border bg-card p-4 text-sm"}>
    <h3 className="font-semibold">Exposición desfavorable y plan preventivo</h3>
    <p className="opacity-80">{sinPlan.length} de {filas.length} dimensiones con respuestas en rojo y plan pendiente de completar.</p>
    <div className="space-y-1">
      {filas.map((f) => <div key={f.apartado} className={impreso ? "grid grid-cols-[28%_1fr_24%] items-center gap-2" : "grid grid-cols-1 items-center gap-1 border-b py-2 sm:grid-cols-[10rem_1fr_10rem] sm:gap-3"}>
        <b>{f.nombre}</b>
        <div className="flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted print:bg-gray-200">
            <div className="h-full rounded-full bg-rose-600" style={{ width: (100 * f.rojo / res.total) + "%", printColorAdjust: "exact" }} />
          </div>
          <span className="w-14 text-right font-semibold tabular-nums">{porcentaje(f.rojo, res.total)} %</span>
        </div>
        <span className="font-medium">{f.estado}</span>
      </div>)}
    </div>
    <p className="opacity-80">Revisa con el equipo las causas y los cambios posibles. Un plan definido tiene medida, responsable y plazo. Su eficacia debe comprobarse después.</p>
    {!impreso && filas[0].comparar.length > 0 && <details>
      <summary className="cursor-pointer font-semibold text-primary">Comparar cada área con el conjunto</summary>
      <p className="my-2 text-xs text-muted-foreground">Diferencia en puntos porcentuales de respuestas en rojo frente al total, que incluye al área. El signo + indica mayor exposición observada. No es una prueba de significación estadística.</p>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {filas[0].comparar.map((g, i) => <div key={g.id} className="rounded-lg border p-3">
          <b>{g.nombre} · n = {g.n}</b>
          {filas.map((f) => {
            const d = f.comparar[i].diferencia;
            return <div key={f.apartado} className="mt-2 grid grid-cols-[minmax(0,1fr)_30%_3.75rem] items-center gap-1 text-xs">
              <span>{f.nombre}</span>
              <div className="relative h-2.5 rounded-full bg-muted">
                <span className="absolute -top-1 bottom-[-4px] left-1/2 border-l border-foreground/60" />
                <span className={"absolute h-full rounded-sm " + (d > 0 ? "bg-rose-600" : "bg-teal-600")} style={{ width: Math.abs(d) / 2 + "%", left: (50 + Math.min(d, 0) / 2) + "%" }} />
              </div>
              <b className="text-right tabular-nums">{d > 0 ? "+" : ""}{d} pp</b>
            </div>;
          })}
        </div>)}
      </div>
    </details>}
  </section>;
}
