"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight, BookOpen, ChevronDown, PencilLine } from "lucide-react";
import { BarraBienestar } from "@/app/imprimir/buscar-bienestar";
import { buscarBienestar, nombreBienestar } from "@/lib/buscar-bienestar";
import { FUENTES_BIENESTAR } from "@/lib/fuentes-bienestar";
import { EscenaPostura } from "@/app/imprimir/escena-postura";

export function CatalogoBienestar({ propias }: { propias: string[] }) {
  const [q, setQ] = useState("");
  const areas = buscarBienestar(q);
  return (
    <section className="min-w-0 space-y-4 rounded-xl border bg-card px-4 py-5 sm:px-6" aria-label="Bienestar">
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold"><Activity className="size-5 text-primary" /> Recomendaciones de bienestar</h2>
          <p className="mt-1 text-sm text-muted-foreground">Elige una ficha para leerla y adaptarla. Las fuentes corresponden al texto base.</p>
        </div>
        <BarraBienestar valor={q} cambiar={setQ} cantidad={areas.reduce((n, a) => n + a.claves.length, 0)} />
      </div>
      {!areas.length && <p className="py-5 text-center text-sm">Sin coincidencias. Prueba con otra palabra o limpia la búsqueda.</p>}
      <div className="grid grid-cols-1 items-start gap-2 md:grid-cols-2">
        {areas.map(({ titulo, claves }) => {
          const posturas = claves[0].startsWith("postura-");
          return <details key={titulo} open={posturas || !!q.trim()} className={"group/area min-w-0 rounded-xl border bg-background open:border-primary/35 " + (posturas ? "md:col-span-2" : "")}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-4 shrink-0 -rotate-90 text-primary group-open/area:rotate-0" />{titulo}
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{claves.length}</span>
            </summary>
            <div className={"grid grid-cols-1 gap-2 px-2 pb-2 " + (posturas ? "sm:grid-cols-2 lg:grid-cols-4" : "")}>
              {claves.map(clave => {
                const codigo = "bienestar-" + clave;
                const referencias = FUENTES_BIENESTAR[clave] ?? [];
                return <article key={clave} className="min-w-0 rounded-lg border bg-card">
                  <Link href={"/imprimir/hoja-editar/" + codigo} prefetch={false}
                    className={"flex gap-2 rounded-lg p-3 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary " + (posturas ? "flex-col" : "items-center")}>
                    {posturas && <EscenaPostura clave={clave} mini />}
                    <span className="min-w-0 flex-1 text-sm font-semibold">{nombreBienestar.get(clave)}
                      {propias.includes(codigo) && <span className="ml-1 text-xs font-medium text-primary"> · Tu versión</span>}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary"><PencilLine className="size-3.5" /> Leer y editar</span>
                  </Link>
                  {referencias.length > 0 && <details className="border-t border-dashed px-3 text-xs">
                    <summary className="cursor-pointer py-2.5 font-medium text-muted-foreground"><BookOpen className="mr-1 inline size-3.5" /> Fuentes ({referencias.length})</summary>
                    <ul className="space-y-2 pb-3">{referencias.map(f => <li key={f.url} className="space-y-1">
                      <a href={f.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">{f.entidad} · {f.titulo} <ArrowUpRight className="inline size-3" /></a>
                      <p className="leading-relaxed text-muted-foreground">{f.aporte}</p>
                    </li>)}</ul>
                  </details>}
                </article>;
              })}
            </div>
          </details>;
        })}
      </div>
    </section>
  );
}
