import type { FilaRiesgo } from "@/lib/riesgos-puesto";
import { COMPROBACIONES, ESCALAS, FUENTE_330, RESPUESTAS, evaluar330, intervenciones, limpiar330, type Accidente } from "@/lib/accidentes-330";

const campos = { nd: "Deficiencia", ne: "Exposición", nc: "Consecuencias" };
const select = "mt-1 block w-full min-w-0 rounded-lg border bg-background p-2 text-sm text-foreground disabled:opacity-80";
const claves = <T extends object>(v: T) => Object.keys(v) as Array<keyof T>;

export function Inspeccion330({ valor, editable, cambiar }: {
  valor?: Accidente; editable: boolean; cambiar: (v?: Accidente) => void;
}) {
  if (!editable && !valor) return null;
  const x = limpiar330(valor);
  const set = (c: Partial<Accidente>) => cambiar(limpiar330({ ...x, ...c }));
  return (
    <fieldset disabled={!editable} className="mt-4 min-w-0 rounded-xl border bg-muted/30 p-3 text-sm">
      <label className="flex items-center gap-2 font-medium">
        <input type="checkbox" checked={!!valor} onChange={(e) => cambiar(e.target.checked ? limpiar330() : undefined)} />
        Evaluar accidente mecánico con NTP 330
      </label>
      {valor && <div className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">Observa una tarea concreta con el personal. Usa esta guía de campo de ZamorApp y completa la inspección específica del equipo. El profesional asigna los niveles por separado de la matriz 5 × 5.</p>
        {claves(COMPROBACIONES).map((k) => (
          <label key={k} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[1fr_9rem]">
            {COMPROBACIONES[k]}
            <select className={select} value={x.verificacion[k]} onChange={(e) => set({ verificacion: { ...x.verificacion, [k]: e.target.value } })}>
              <option value="">Revisar</option>
              {Object.entries(RESPUESTAS).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
            </select>
          </label>
        ))}
        <label className="block font-medium">Escenario y fundamento técnico
          <textarea className={select + " font-normal"} rows={3} maxLength={800} value={x.fundamento} onChange={(e) => set({ fundamento: e.target.value })}
            placeholder="Tarea, fallas y controles observados, frecuencia, daño esperable y por qué se descartan controles. Omite datos personales." />
        </label>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {claves(campos).map((k) => (
            <label key={k} className="min-w-0 text-xs font-semibold">{campos[k]} · {k.toUpperCase()}
              <select className={select + " font-normal"} value={x[k] ?? ""} disabled={!editable || (k !== "nd" && x.nd === "A")}
                onChange={(e) => set({ [k]: e.target.value === "A" ? "A" : Number(e.target.value) })}>
                <option value="">Seleccionar</option>
                {Object.entries(ESCALAS[k]).reverse().map(([id, texto]) => <option key={id} value={id}>{id === "A" ? "" : id + " · "}{texto}</option>)}
              </select>
            </label>
          ))}
        </div>
        <Resultado330 valor={x} />
        <a className="inline-block text-xs text-primary underline" href={FUENTE_330} target="_blank" rel="noreferrer">Criterios del INSST · NTP 330, cuadros 3 a 7</a>
      </div>}
    </fieldset>
  );
}

export function Resultado330({ valor }: { valor: Accidente }) {
  const r = evaluar330(valor);
  if (r.estado === "pendiente") return <p className="text-xs font-medium">NTP 330 pendiente · {r.falta}</p>;
  if (r.estado === "aceptable") return <p className="text-xs font-medium">NTP 330 · Deficiencia aceptable. No se asigna valor numérico.</p>;
  return (
    <div className="break-inside-avoid space-y-1 rounded-md border-l-4 py-1 pl-3" style={{ borderColor: r.color }}>
      <div className="text-[0.95em] font-semibold">NTP 330 · Nivel {r.nivel} · NR {r.nr} · {r.accion}</div>
      <div className="text-[0.88em]">Probabilidad {r.probabilidad} · ND {r.nd} × NE {r.ne} = NP {r.np} · NP {r.np} × NC {r.nc} = NR {r.nr}</div>
    </div>
  );
}

export function Prioridades330({ filas }: { filas: FilaRiesgo[] }) {
  const lista = filas.flatMap((f) => f.grupo === "mecanico" && f.ntp330 ? [{ f, r: evaluar330(f.ntp330) }] : []);
  if (!lista.length) return null;
  const puntos = lista.flatMap(({ f, r }) => r.estado === "valorado" ? [{ f, r }] : []).sort((a, b) => b.r.nr - a.r.nr);
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <h3 className="font-semibold">Accidentes mecánicos · Prioridad de intervención</h3>
      <p className="text-xs text-muted-foreground">NTP 330 · {puntos.length} con puntuación · {lista.filter((a) => a.r.estado === "aceptable").length} aceptables sin puntuación · {lista.filter((a) => a.r.estado === "pendiente").length} pendientes</p>
      {intervenciones.map(([nivel, accion, color]) => {
        const n = puntos.filter(({ r }) => r.nivel === nivel).length;
        return <div key={nivel} className="grid grid-cols-[2rem_1fr_2rem] items-center gap-2">
          <b>{nivel}</b>
          <div className="h-3 overflow-hidden rounded-full bg-muted" title={accion}>
            <div className="h-full rounded-full" style={{ width: (100 * n / (puntos.length || 1)) + "%", backgroundColor: color }} />
          </div>
          <span className="text-right font-semibold tabular-nums">{n}</span>
        </div>;
      })}
      {puntos.map(({ f, r }) => <div key={f.id} className="border-t pt-2">
        <b>{f.puesto} · {f.agente}</b>
        <p>Nivel {r.nivel} · NR {r.nr} · {r.accion}</p>
        <p className="text-xs text-muted-foreground">{f.medida || "Falta definir la medida"} · {f.plazo || "Plazo pendiente"}</p>
      </div>)}
    </section>
  );
}
