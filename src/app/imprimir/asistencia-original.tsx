"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BarraImpresion } from "./barra";

// Una copia privada con el acta completa en otra hoja. Nunca se extrae el
// trazo ni se permite usar esta vista para firmar, comunicar o compartir.
export function ConAsistencia({ volver, titulo, url, children }: {
  volver: string; titulo: string; url: string; children: ReactNode;
}) {
  const [imagen, ver] = useState("");
  const [error, avisar] = useState(false);
  const [confirmado, confirmar] = useState(false);
  useEffect(() => {
    let activo = true;
    let cerrar: (() => Promise<void>) | undefined;
    const peticion = new AbortController();
    async function cargar() {
      const pdf = await import("pdfjs-dist");
      if (!activo) return;
      pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const r = await fetch(url, { signal: peticion.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
      if (!r.ok || Number(r.headers.get("content-length")) > 10 * 1024 * 1024) throw Error();
      const data = new Uint8Array(await r.arrayBuffer());
      if (!activo) return;
      if (!data.length || data.length > 10 * 1024 * 1024) throw Error();
      const tarea = pdf.getDocument({ data, isEvalSupported: false, stopAtErrors: true });
      cerrar = () => tarea.destroy();
      const doc = await tarea.promise;
      if (doc.numPages !== 1) throw Error();
      const pagina = await doc.getPage(1);
      const viewport = pagina.getViewport({ scale: 2.5 });
      if (viewport.width !== 1530 || viewport.height !== 1980) throw Error();
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await pagina.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
      const src = canvas.toDataURL("image/png");
      const lista = new Image();
      lista.src = src;
      await lista.decode();
      if (activo) ver(src);
    }
    void cargar().catch(() => { if (activo) avisar(true); }).finally(() => {
      const fin = cerrar;
      cerrar = undefined;
      void fin?.().catch(() => {});
    });
    return () => {
      activo = false;
      peticion.abort();
      const fin = cerrar;
      cerrar = undefined;
      void fin?.().catch(() => {});
    };
  }, [url]);
  const listo = !!imagen && !error && confirmado;
  return <div className="min-h-dvh bg-neutral-100 print:bg-white">
    <BarraImpresion volver={volver} titulo={titulo} bloqueado={!listo} ocultarFecha />
    <aside className="mx-auto mb-4 max-w-[216mm] space-y-2 rounded-xl border bg-white p-4 text-sm text-slate-900 print:hidden">
      <h2 className="font-semibold">Informe con comprobante de asistencia · Uso clínico</h2>
      <p>La firma pertenece al comprobante adjunto. No acredita recepción del informe ni autoriza el envío de resultados.</p>
      {error ? <p role="alert">No se pudo comprobar el archivo completo. Abre el original en la consulta y revisa la conexión.</p>
        : !imagen ? <p role="status">Preparando la constancia original…</p>
        : <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 shrink-0" checked={confirmado}
          onChange={e => confirmar(e.target.checked)} />Verifiqué el nombre, la identificación y la fecha de la constancia adjunta.</label>}
    </aside>
    {!listo && <p className="hidden print:block">Copia no disponible. Revisa la constancia original en la consulta.</p>}
    <div className={listo ? "" : "print:hidden"}>
      {children}
      {imagen && !error && <section data-asistencia-original="" className="hoja mx-auto mb-8 flex w-full max-w-[216mm] flex-col items-center bg-white p-4 text-slate-900 print:m-0 print:h-[245mm] print:p-0">
        <p className="mb-2 text-center text-xs font-semibold">Constancia original de asistencia · La firma se limita a esta constancia.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img data-archivo-clinico="asistencia" className="block h-auto w-full object-contain print:h-[236mm]" alt="Constancia de asistencia completa de esta atención"
          src={imagen} onError={() => avisar(true)} />
      </section>}
    </div>
  </div>;
}
