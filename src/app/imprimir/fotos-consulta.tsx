"use client";

import { useEffect, useRef, useState } from "react";
import { horaLocalCaracas } from "@/lib/fecha";
import { createPortal } from "react-dom";
import { fotosEnOrden, MAX_PIE, validarPies, type FotoInforme, type PieFoto } from "@/lib/material-informe";

const fecha = (f: FotoInforme) => f.fecha.split("-").reverse().join("/") + (f.hora ? " · " + (f.hora.length > 8 ? horaLocalCaracas(f.hora).slice(-5) : f.hora.slice(0, 5)) : "");

export function FotosConsulta({ fotos, comparar }: { fotos: FotoInforme[]; comparar: boolean }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [panel, ponerPanel] = useState<HTMLElement | null>(null);
  useEffect(() => { ponerPanel(document.getElementById("panel-fotos")); }, []);
  const [marcas, marcar] = useState(() => fotos.filter(f => f.actual).map(f => f.id));
  const [notas, editar] = useState(() => new Map(fotos.map(f => [f.id, f.nota])));
  const [dia, cambiarDia] = useState("");
  const [fallidas, fallar] = useState<string[]>([]);
  const visibles = fotosEnOrden(fotos, marcas.map(id => ({ id, nota: notas.get(id) ?? "" })));
  const secuencia = new Set(visibles.map(f => f.consulta)).size > 1;
  const titulo = secuencia ? "Evolución fotográfica" : visibles[0]?.actual ? "Fotografías de la consulta" : "Fotografías de una consulta anterior";
  const columnas = visibles.length <= 2 || visibles.length === 4 ? 2 : 3;
  const dias = [...new Set(fotos.map(f => f.fecha))].sort().reverse();
  const catalogo = fotos.filter(f => !dia || dia === f.fecha).sort((a,b) => b.fecha.localeCompare(a.fecha) || b.hora.localeCompare(a.hora));
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    // La reconstrucción del ejemplar firmado usa solo IDs del catálogo autorizado
    // por el servidor. El PDF nunca recibe direcciones de fotos desde el cliente.
    const restaurar = (evento: Event) => {
      const pies = (evento as CustomEvent<PieFoto[]>).detail;
      if (!validarPies(pies) || pies.some(p => !fotos.some(f => f.id === p.id))) return;
      editar(new Map(pies.map(p => [p.id, p.nota])));
      marcar(pies.map(p => p.id));
    };
    el.addEventListener("ejemplar-fotos", restaurar);
    el.dataset.selectorFotos = "listo";
    return () => { el.removeEventListener("ejemplar-fotos", restaurar); delete el.dataset.selectorFotos; };
  }, [fotos]);

  if (!fotos.length) return comparar ? <p className="py-2 text-sm print:hidden">Sin fotos disponibles para comparar en esta atención.</p> : null;
  const selector = <details className="my-3 rounded-lg border border-doc-linea bg-white p-3 text-sm print:hidden">
      <summary className="cursor-pointer font-bold text-doc-acento">
        {comparar ? "Comparar evolución fotográfica" : "Elegir fotos y escribir descripciones"} · {visibles.length} en el informe
      </summary>
      <p className="mt-2">Marca las fotos que corresponden al mismo seguimiento. Usa fotos de la misma zona y lado. La fecha es la de la consulta. La selección se guarda solo en el PDF que imprimas o firmes. Revisa la selección antes de firmar.</p>
      {comparar && !fotos.some(f => !f.actual) && <p className="mt-2">No hay fotos de consultas anteriores firmadas para este trabajador en esta empresa.</p>}
      <div className="my-3 flex flex-wrap items-center gap-2">
        {comparar && <select aria-label="Filtrar por fecha de consulta" className="min-h-10 rounded-md border px-2" value={dia} onChange={e => cambiarDia(e.target.value)}>
          <option value="">Todas las fechas</option>
          {dias.map(d => <option key={d} value={d}>{d.split("-").reverse().join("/")}</option>)}
        </select>}
        <button type="button" className="min-h-10 rounded-md border px-2" onClick={() => marcar(fotos.filter(f => f.actual).map(f => f.id))}>Solo la consulta actual</button>
        <button type="button" className="min-h-10 rounded-md border px-2" onClick={() => marcar([])}>Quitar todas</button>
      </div>
      <div className="grid max-h-[55vh] grid-cols-1 gap-2 overflow-auto sm:grid-cols-2">
        {catalogo.map(f => {
          const activa = marcas.includes(f.id);
          return <div key={f.id} className={"rounded-lg border p-2 " + (activa ? "border-teal-600 bg-teal-50" : "border-doc-linea")}>
            <label className="flex cursor-pointer items-center gap-2 font-semibold">
              <input type="checkbox" checked={activa} className="size-5 accent-teal-700"
                onChange={() => marcar(prev => activa ? prev.filter(id => id !== f.id) : [...prev, f.id])}/>
              {fecha(f)} {f.actual ? "· Actual" : ""}
            </label>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" className="my-1 h-28 w-full object-contain" src={f.url} alt={"Vista del " + fecha(f)} />
            <label className="block text-xs font-semibold">Descripción clínica breve · hasta 120 caracteres
              <textarea rows={2} maxLength={MAX_PIE} value={notas.get(f.id) ?? ""} disabled={!activa}
                className="mt-1 w-full resize-none rounded border bg-white p-1.5 text-sm font-normal disabled:bg-neutral-100"
                onChange={e => editar(new Map(notas).set(f.id, e.target.value.replace(/[\r\n]+/g, " ")))}/>
            </label>
          </div>;
        })}
      </div>
    </details>;
  return <div ref={raiz} data-fotos-consulta="">
    {panel ? createPortal(selector, panel) : selector}
    {visibles.length > 0 && <div className="mb-1.5 break-after-avoid">
      {Array.from({ length: Math.ceil(visibles.length / columnas) }, (_, fila) =>
        <div key={fila} className="break-inside-avoid last:break-after-avoid">
          {fila === 0 && <div className="mb-1 border-t border-doc-linea pt-1 text-[10px] font-extrabold uppercase tracking-wider text-doc-acento">
            {titulo}
          </div>}
          <div className="flex flex-wrap justify-center gap-2 pb-1">
            {visibles.slice(fila * columnas, (fila + 1) * columnas).map((f, j) => {
              const n = fila * columnas + j;
              return <figure data-foto={f.id} key={f.id} className={"min-w-0 rounded border border-doc-linea p-1 " +
                (columnas === 2 ? "w-[48%]" : "w-full sm:w-[32%] print:w-[32%]")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img data-archivo-clinico={f.id} src={f.url} alt={"Foto " + (n + 1)} className="h-[28mm] w-full object-contain"
                  onError={() => fallar(prev => prev.includes(f.id) ? prev : [...prev, f.id])}/>
                <figcaption className="mt-1 text-center text-[11px] leading-tight [overflow-wrap:anywhere]">
                  <b className="text-doc-acento">{secuencia ? (f.consulta === visibles[0].consulta ? "Antes" : f.consulta === visibles[visibles.length - 1].consulta ? "Después" : "Control") : "Foto " + (n + 1)} · {fecha(f)}</b>
                  <div data-pie-foto="">{f.nota}</div>
                  {fallidas.includes(f.id) && <strong role="alert">No se cargó la foto. Recarga el informe.</strong>}
                </figcaption>
              </figure>;
            })}
          </div>
        </div>)}
    </div>}
  </div>;
}
