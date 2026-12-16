"use client";

import { useState } from "react";
import { buscarBienestar, nombreBienestar as nombres } from "@/lib/buscar-bienestar";
import { filtrarBienestar } from "@/lib/recomendaciones-evaluacion";
import { BarraBienestar } from "./buscar-bienestar";

export function SelectorBienestar({ temas, cambiar, limite, minimo = 0, desactivado, evaluacion }: {
  temas: string[];
  cambiar: (temas: string[]) => void;
  limite?: number;
  minimo?: number;
  desactivado?: boolean;
  evaluacion?: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [verTodas, setVerTodas] = useState(false);
  const todas = buscarBienestar(busqueda);
  const areas = evaluacion === undefined || verTodas ? todas : filtrarBienestar(todas, evaluacion, temas);

  return (
    <fieldset className="min-w-0 space-y-2 rounded-lg border px-3 pb-2" disabled={desactivado}>
      <legend className="px-1 text-xs text-muted-foreground">Temas de bienestar · {temas.length} elegidos</legend>
      <BarraBienestar valor={busqueda} cambiar={setBusqueda} cantidad={areas.reduce((n, a) => n + a.claves.length, 0)} />
      {evaluacion !== undefined && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {evaluacion && !busqueda.trim() && !temas.includes(evaluacion) && (
            <button type="button" disabled={limite !== undefined && temas.length >= limite}
              className="rounded-md border border-primary/40 bg-primary/5 px-2 py-1.5 text-left font-semibold text-primary"
              onClick={() => cambiar([...temas, evaluacion])}>+ {nombres.get(evaluacion)}</button>
          )}
          <button type="button" aria-expanded={verTodas} className="py-1.5 font-medium text-primary hover:underline"
            onClick={() => setVerTodas(!verTodas)}>{verTodas ? "Volver a esta evaluación" : "Ver otras evaluaciones"}</button>
        </div>
      )}
      {temas.length > 0 && <div className="flex flex-wrap gap-1.5">
        {temas.map(t => <button key={t} type="button" disabled={temas.length <= minimo} aria-label={"Quitar " + nombres.get(t)}
          onClick={() => cambiar(temas.filter(x => x !== t))} className="rounded-md bg-primary/10 px-2 py-1.5 text-left text-xs font-semibold text-primary">
          {nombres.get(t)}{temas.length > minimo ? " ×" : ""}
        </button>)}
      </div>}
      {areas.map(({ titulo, claves }) => (
        <details key={titulo} open={busqueda.trim() ? true : undefined} className="min-w-0 rounded-md border px-2 open:border-primary/30">
          <summary className="cursor-pointer py-2 text-sm font-medium">
            {titulo}
            {claves.some((clave) => temas.includes(clave)) && <span className="ml-2 text-xs text-muted-foreground">
              {claves.filter((clave) => temas.includes(clave)).length} elegidos
            </span>}
          </summary>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {claves.map((clave) => (
              <label key={clave} className="flex cursor-pointer items-start gap-2 py-1 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={temas.includes(clave)}
                  disabled={temas.includes(clave) ? temas.length <= minimo : limite !== undefined && temas.length >= limite}
                  onChange={(e) => cambiar(e.target.checked ? [...temas, clave] : temas.filter((t) => t !== clave))} />
                {nombres.get(clave)}
              </label>
            ))}
          </div>
        </details>
      ))}
      {!areas.length && <p className="text-sm text-muted-foreground">No hay temas que coincidan.</p>}
      {!temas.length && <p className="text-sm text-muted-foreground">Marca los temas que quieres incluir en el PDF.</p>}
    </fieldset>
  );
}
