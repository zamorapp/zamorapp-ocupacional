"use client";
import { useState, type ReactNode } from "react";

export function FormularioPeriodo({ children }: { children: ReactNode }) {
  return <form method="get" className="space-y-3" onSubmit={e => {
    const form=e.currentTarget;
    const valor=new FormData(form).get("consultas");
    if (valor === "") {
      e.preventDefault();
      const selector=form.querySelector<HTMLDetailsElement>("[data-consultas]");
      if (selector) {
        selector.open=true;
        selector.querySelector<HTMLInputElement>("input[type=checkbox]")?.focus();
      }
      return;
    }
    const elegidas=typeof valor==="string" ? new Set(valor.split(",")) : null;
    for (const anexo of form.querySelectorAll<HTMLInputElement>("input[data-consulta]")) {
      if (elegidas && !elegidas.has(anexo.dataset.consulta ?? "")) anexo.checked=false;
    }
  }}>{children}</form>;
}

type Opcion = { id: string; etiqueta: string };
export function SelectorConsultas({ opciones, inicial }: { opciones: Opcion[]; inicial?: string[] }) {
  const [ids, cambiar] = useState(() => new Set(inicial ?? opciones.map(o => o.id)));
  if (!opciones.length) return null;
  const todo = ids.size === opciones.length;
  return <details data-consultas className="rounded-lg border px-3 py-2 text-slate-900">
    <summary className="cursor-pointer font-semibold">Elegir consultas ({ids.size} de {opciones.length})</summary>
    <p className="my-2">Marca las atenciones que deseas incluir. Al actualizar se quitarán los anexos de las consultas excluidas. Si cambias las fechas, actualiza primero la vista previa.</p>
    {!todo && <input type="hidden" name="consultas" value={[...ids].join(",")} />}
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" className="size-5" checked={todo}
          onChange={e => cambiar(new Set(e.target.checked ? opciones.map(o => o.id) : []))} />
        Todas las consultas
      </label>
      <label className="grid min-w-0 flex-1 gap-1">Desde esta consulta
        <select className="min-h-11 min-w-0 max-w-full rounded-md border bg-white px-2" value=""
          onChange={e => {
            const i = opciones.findIndex(o => o.id === e.target.value);
            if (i >= 0) cambiar(new Set(opciones.slice(i).map(o => o.id)));
          }}>
          <option value="" disabled>Selecciona una atención de inicio</option>
          {opciones.map(o => <option key={o.id} value={o.id}>{o.etiqueta}</option>)}
        </select>
      </label>
    </div>
    {!ids.size && <p role="alert" className="text-red-800">Selecciona al menos una consulta.</p>}
    <div className="mt-2 max-h-64 overflow-auto">
      {opciones.map(o => <label key={o.id} className="flex min-h-11 items-center gap-3 border-t py-2">
        <input type="checkbox" checked={ids.has(o.id)} className="size-5 shrink-0" onChange={e => {
          const nuevos = new Set(ids);
          if (e.target.checked) nuevos.add(o.id); else nuevos.delete(o.id);
          cambiar(nuevos);
        }}/>{o.etiqueta}
      </label>)}
    </div>
  </details>;
}