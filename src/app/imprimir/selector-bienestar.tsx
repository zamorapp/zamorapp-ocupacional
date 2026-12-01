"use client";

import { useState } from "react";
import { BOTONES_BIENESTAR, TEMAS } from "@/lib/bienestar";
import { areasBienestar } from "@/lib/hojas-version";

const nombres = new Map(BOTONES_BIENESTAR.map(({ clave, boton }) => [clave, boton]));
const titulos = new Map(TEMAS.map(({ clave, titulo, grupos, palabras }) => [clave, [titulo, ...grupos.map((g) => g.titulo), ...(palabras ?? [])].join(" ")]));
const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const variantes = new Map([["esguinse", "esguince"], ["rodila", "rodilla"], ["tendonitis", "tendinitis"]]);

export function SelectorBienestar({ temas, cambiar, limite, minimo = 0, desactivado }: {
  temas: string[];
  cambiar: (temas: string[]) => void;
  limite?: number;
  minimo?: number;
  desactivado?: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const texto = normalizar(busqueda);
  const palabras = texto.split(/\s+/).filter(Boolean).map((palabra) => variantes.get(palabra) ?? palabra);
  const areas = areasBienestar().map(({ titulo, claves }) => ({
    titulo,
    claves: claves.filter((clave) => {
      const etiquetas = normalizar(`${titulo} ${nombres.get(clave) ?? ""} ${titulos.get(clave) ?? ""}`);
      return palabras.every((palabra) => etiquetas.includes(palabra));
    }),
  })).filter((area) => area.claves.length);

  return (
    <fieldset className="min-w-0 space-y-2 rounded-lg border px-3 pb-2" disabled={desactivado}>
      <legend className="px-1 text-xs text-muted-foreground">Temas de bienestar · {temas.length} elegidos</legend>
      <input type="search" aria-label="Buscar temas de bienestar" placeholder="Buscar por tema o categoría" value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm" />
      {areas.map(({ titulo, claves }) => (
        <details key={titulo} open={texto ? true : undefined} className="min-w-0 rounded-md border px-2">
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
