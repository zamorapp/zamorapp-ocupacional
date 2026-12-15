"use client";
import { Search, X } from "lucide-react";

export function BarraBienestar({ valor, cambiar, cantidad }: { valor: string; cambiar: (s: string) => void; cantidad: number }) {
  return (
    <div className="space-y-1.5">
      <div className="relative flex items-center">
        <Search aria-hidden className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <input type="search" aria-label="Buscar temas de bienestar" autoComplete="off" placeholder="Buscar por tema, tarea o puesto"
          value={valor} onChange={(e) => cambiar(e.target.value)}
          className="min-h-11 w-full min-w-0 rounded-lg border bg-background pl-9 pr-10 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm [&::-webkit-search-cancel-button]:hidden" />
        {valor && <button type="button" aria-label="Limpiar búsqueda de bienestar" className="absolute right-0 grid size-10 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
          onClick={(e) => { cambiar(""); e.currentTarget.parentElement?.querySelector("input")?.focus(); }}><X className="size-4" /></button>}
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        {cantidad === 1 ? "1 ficha" : cantidad + " fichas"}{!valor && " · Prueba con oficina, cajas o sueño"}
      </p>
    </div>
  );
}
