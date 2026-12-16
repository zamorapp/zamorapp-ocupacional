"use client";

import { useRef, useState } from "react";

type Hoja = { tipo: string; titulo: string };

export function SelectorFirmas({ disponibles, elegidos }: { disponibles: Hoja[]; elegidos: Hoja[] }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [seleccion, seleccionar] = useState(() => elegidos.map(h => h.tipo));
  const [aviso, avisar] = useState("");
  const firmaAplicada = () => !!document.querySelector(".hoja [data-firma-trabajador] img");
  const abrir = () => {
    if (firmaAplicada()) {
      avisar("Guarda primero el ejemplar firmado. Retira la firma de la vista antes de elegir otras hojas.");
      return;
    }
    avisar("");
    seleccionar(elegidos.map(h => h.tipo));
    modal.current?.showModal();
  };
  const aplicar = () => {
    // No arrastrar el trazo ni el estado de un ejemplar a otra selección.
    if (firmaAplicada()) {
      modal.current?.close();
      avisar("Guarda el ejemplar firmado y retira la firma antes de cambiar las hojas.");
      return;
    }
    const url = new URL(window.location.href);
    const nuevos = disponibles.filter(h => seleccion.includes(h.tipo));
    if (nuevos.length) url.searchParams.set("firmar", nuevos.map(h => h.tipo).join(","));
    else url.searchParams.delete("firmar");
    window.location.replace(url.href);
  };
  const cambio = seleccion.length !== elegidos.length || elegidos.some(h => !seleccion.includes(h.tipo));

  return (
    <aside className="mx-auto mb-3 max-w-[216mm] rounded-xl border bg-white px-4 py-3 text-sm text-[#092442] print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-48 flex-1">
          <h2 className="font-semibold">Documentos para una sola firma</h2>
          <p>{elegidos.length ? ["Informe médico", ...elegidos.map(h => h.titulo)].join(" · ") : "Solo el informe médico. Puedes añadir la historia de esta atención, la constancia de asistencia y otras hojas de la consulta."}</p>
        </div>
        <button type="button" onClick={abrir} aria-haspopup="dialog"
          className="min-h-11 rounded-lg border border-teal-700 px-3 font-semibold text-teal-800 hover:bg-teal-50">
          Elegir documentos
        </button>
      </div>
      {aviso && <p role="status" className="mt-2">{aviso}</p>}
      <dialog ref={modal} aria-labelledby="titulo-hojas-firma"
        className="m-auto max-h-[90dvh] w-[min(94vw,34rem)] rounded-xl bg-white p-0 text-[#092442] shadow-xl backdrop:bg-black/50">
        <div className="flex max-h-[90dvh] flex-col">
          <div className="px-4 pt-4">
            <h2 id="titulo-hojas-firma" className="text-base font-bold">Elegir documentos</h2>
            <p className="mt-1">El informe médico ya está incluido. Añade solo las hojas que el trabajador revisará contigo.</p>
          </div>
          <fieldset className="my-2 min-h-0 overflow-y-auto px-4">
            <legend className="sr-only">Hojas adicionales de esta consulta</legend>
            {disponibles.map(({ tipo, titulo }) => (
              <label key={tipo} className="flex min-h-11 cursor-pointer items-center gap-3 border-b py-2">
                <input type="checkbox" className="size-5 shrink-0 accent-teal-800" checked={seleccion.includes(tipo)}
                  onChange={e => seleccionar(e.target.checked ? [...seleccion, tipo] : seleccion.filter(x => x !== tipo))} />
                {titulo}
              </label>
            ))}
          </fieldset>
          <div className="px-4 pb-4">
            <p className="text-sm text-slate-700">Al cambiar las hojas se recarga la vista. Hazlo antes de editar las fotos y el consentimiento. Revisa el conjunto antes de pedir la firma.</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => modal.current?.close()} className="min-h-11 rounded-lg border px-3">Cancelar</button>
              <button type="button" onClick={aplicar} disabled={!cambio} className="min-h-11 rounded-lg bg-teal-800 px-3 font-semibold text-white disabled:opacity-50">
                {seleccion.length ? `Revisar ${seleccion.length + 1} documentos` : "Revisar solo el informe"}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </aside>
  );
}
