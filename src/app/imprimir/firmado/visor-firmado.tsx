"use client";

import { useEffect, useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import { prepararCopia, type FotoPosterior } from "@/lib/pdf-firmado";
import { rutaFirmada, type CopiaFirmada } from "@/lib/reimpresion";
import { enEscritorio } from "@/lib/escritorio";
import { BarraImpresion } from "../barra";

type Vista = { periodo?: { trabajador: string; titulo: string }; consulta: string; fecha: string; copia: CopiaFirmada; url: string; fotos: FotoPosterior[] };

export function VisorFirmado({ periodo, consulta, fecha, copia, url, fotos }: Vista) {
  const [estado, cambiar] = useState<"cargando" | "listo" | "error" | "protegido">("cargando");
  const [paginas, mostrar] = useState<string[]>([]);
  const [archivo, descargar] = useState("");
  const [escritorio, local] = useState(false);
  const [seleccion, elegir] = useState<number[] | null>(null);
  const revision = copia.revision;
  useEffect(() => {
    local(enEscritorio());
    const peticion = new AbortController(), { signal } = peticion;
    let cerrar: (() => Promise<void>) | undefined;
    const recursos: string[] = [];
    function reservar(blob: Blob) {
      signal.throwIfAborted();
      const u = URL.createObjectURL(blob);
      recursos.push(u);
      return u;
    }
    async function cargar() {
      const [pdf, bytes] = await Promise.all([import("pdfjs-dist"), prepararCopia(url, fecha, revision, copia.creada, fotos, signal)]);
      signal.throwIfAborted();
      const enlace = reservar(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const tarea = pdf.getDocument({ data: bytes, isEvalSupported: false, stopAtErrors: true });
      cerrar = () => tarea.destroy();
      const doc = await tarea.promise;
      const hojas: string[] = [];
      if (doc.numPages < 1 || doc.numPages > 100) throw Error();
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        const pagina = await doc.getPage(i);
        const tam = pagina.getViewport({ scale: 1 });
        const viewport = pagina.getViewport({ scale: Math.min(2.25, 1800 / Math.max(tam.width, tam.height)) });
        const lienzo = document.createElement("canvas");
        lienzo.width = Math.ceil(viewport.width);
        lienzo.height = Math.ceil(viewport.height);
        await pagina.render({ canvasContext: lienzo.getContext("2d")!, viewport }).promise;
        const blob = await new Promise<Blob | null>(resolve => lienzo.toBlob(resolve, "image/png"));
        if (!blob) throw Error();
        const u = reservar(blob);
        const img = new Image();
        img.src = u;
        await img.decode();
        hojas.push(u);
        pagina.cleanup();
      }
      signal.throwIfAborted();
      mostrar(hojas);
      descargar(enlace);
      cambiar("listo");
    }
    void cargar().catch(e => {
      if (!signal.aborted) cambiar(e instanceof Error && e.message === "protegido" ? "protegido" : "error");
    }).finally(() => {
      const fin = cerrar;
      cerrar = undefined;
      void fin?.().catch(() => {});
    });
    return () => {
      peticion.abort();
      void cerrar?.().catch(() => {});
      cerrar = undefined;
      recursos.forEach(u => URL.revokeObjectURL(u));
    };
  }, [url, fecha, revision, copia.creada, fotos]);

  const listo = estado === "listo" && paginas.length > 0;
  const posteriores = !!fotos.length;
  const cantidad = seleccion?.length ?? paginas.length;
  const titulo = periodo?.titulo ?? "Original firmado · Revisión " + revision + (posteriores ? " con anexo posterior" : "");
  return <main className="min-h-dvh bg-muted text-foreground print:bg-white">
    <BarraImpresion titulo={titulo} volver={periodo ? "/pacientes/" + periodo.trabajador : "/atencion/" + consulta} ocultarFecha bloqueado={!listo || !cantidad} />
    <aside className="mx-auto mb-4 max-w-[216mm] space-y-2 rounded-xl border bg-card p-4 text-sm text-card-foreground print:hidden">
      <h1 className="flex items-center gap-2 text-base font-semibold"><ShieldCheck className="size-5 text-primary" />
        {periodo ? periodo.titulo + " · Original firmado" : <>Consulta del {fecha.split("-").reverse().join("/")} · Revisión {revision}{copia.anterior && " anterior"}</>}</h1>
      <p>{copia.alcance}</p>
      {copia.anterior && <p>Este original conserva el texto firmado. Los cambios de revisiones posteriores quedan fuera de esta copia.</p>}
      {posteriores && <p>Las fotografías se incorporaron después de la firma y se identifican en el anexo final.{" "}
        <a href={rutaFirmada(consulta, copia.id)} className="font-semibold text-primary underline">Ver solo el original</a></p>}
      {estado === "cargando" && <p role="status">Comprobando el PDF y sus páginas…</p>}
      {estado === "protegido" && <p role="alert">El PDF está protegido. Abre el original sin anexos para conservar su firma electrónica.</p>}
      {estado === "error" && <p role="alert">No se pudo preparar la copia completa. Revisa la conexión y vuelve a abrir el original en la consulta.</p>}
      {listo && <>
        <p>Uso clínico privado. Comprueba el paciente y las hojas antes de imprimir.</p>
        <div className="flex flex-wrap items-center gap-2">
          {!escritorio && !seleccion && <a href={archivo} download={periodo ? periodo.titulo + "-" + fecha + ".pdf" : "Consulta-" + fecha + "-r" + revision + (posteriores ? "-anexo" : "") + ".pdf"}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 font-semibold text-primary-foreground">
            <Download className="size-4" />Descargar PDF completo</a>}
          {paginas.length > 1 && <button type="button" onClick={() => elegir(seleccion ? null : [])} className="min-h-11 rounded-md border px-3 font-medium">
            {seleccion ? "Volver al conjunto completo" : "Elegir páginas para imprimir"}</button>}
        </div>
        {seleccion && <p role="status">Marcadas para imprimir · {cantidad} de {paginas.length}</p>}
      </>}
    </aside>
    <style media="print">{`@page { size: letter; margin: 0; @bottom-right {content:none} }
      .original-privado { width: 215.8mm; height: 279mm; margin: 0 auto; break-inside: avoid; }
      .original-privado + .original-privado:not(.omitida) { break-before: auto; }
      .original-privado:not(.omitida) ~ .original-privado:not(.omitida) { break-before: page; }
      .original-privado img { width: 100%; height: 100%; object-fit: contain; }
      .original-privado.omitida { display:none; }`}</style>
    {listo && paginas.map((src, i) => {
      const incluida = !seleccion || seleccion.includes(i);
      return <section key={src} className={"original-privado " + (incluida ? "" : "omitida ") + "mx-auto mb-4 max-w-[216mm] bg-white print:mb-0"}>
        {seleccion && <label className="flex min-h-11 items-center gap-3 bg-card px-4 font-semibold text-card-foreground print:hidden">
          <input type="checkbox" className="size-5" checked={incluida} onChange={e =>
            elegir(e.target.checked ? [...seleccion, i] : seleccion.filter(x => x !== i))} />Imprimir página {i + 1}
        </label>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="block h-auto w-full" src={src} alt={"Página " + (i + 1) + " de " + paginas.length} onError={() => cambiar("error")} />
      </section>;
    })}
  </main>;
}
