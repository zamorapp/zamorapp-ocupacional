"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DOCUMENTOS_SELECCION, mascaraDe, type DocSeleccion } from "@/lib/impresion-seleccion";

type Fila = { id: string; trabajador: string; detalle: string; documentos: DocSeleccion[]; preseleccion?: number };

export function SeleccionLote({ filas, impreso }: { filas: Fila[]; impreso?: string }) {
  const [seleccion, elegir] = useState(() => filas.map((f) => f.documentos
    .filter((d) => f.preseleccion === undefined ? d === "consulta" || d === "constancia" : f.preseleccion & mascaraDe(d))
    .reduce((n, d) => n | mascaraDe(d), 0)));
  const cantidad = seleccion.reduce((total, mascara, i) => total + filas[i].documentos.filter((d) => mascara & mascaraDe(d)).length, 0);

  return (
    <form method="get" action="/imprimir/lote" className="mx-auto max-w-4xl space-y-4 px-4 pb-10">
      <input type="hidden" name="seleccionar" value="1" />
      <input type="hidden" name="ids" value={filas.map((f) => f.id).join(",")} />
      <input type="hidden" name="sel" value={seleccion.map((n) => n.toString(36)).join(",")} />
      {impreso && <input type="hidden" name="impreso" value={impreso} />}
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 shadow-sm">
        <Button type="button" variant="outline" onClick={() => elegir(filas.map((f) => f.documentos.reduce((n, d) => n | mascaraDe(d), 0)))}>Marcar todos</Button>
        <Button type="button" variant="outline" onClick={() => elegir(filas.map(() => 0))}>Desmarcar todos</Button>
        <span role="status" className="text-sm">{cantidad} seleccionados</span>
        <Button type="submit" disabled={!cantidad}>Ver PDF seleccionado</Button>
      </div>
      {filas.map((f, i) => (
        <fieldset key={f.id} className="rounded-xl border bg-card px-4 py-3">
          <legend className="px-1 font-semibold">
            <span className="block">{f.trabajador}</span>
            <span className="block text-sm font-normal text-muted-foreground">{f.detalle}</span>
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DOCUMENTOS_SELECCION.filter(([d]) => f.documentos.includes(d)).map(([doc, titulo]) => (
              <label key={doc} className="flex min-h-10 items-center gap-2 rounded-md px-2 hover:bg-muted">
                <input type="checkbox" className="size-4 accent-primary" checked={Boolean(seleccion[i] & mascaraDe(doc))}
                  onChange={() => elegir((actual) => actual.map((n, j) => i === j ? n ^ mascaraDe(doc) : n))} />
                <span>{titulo}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </form>
  );
}
