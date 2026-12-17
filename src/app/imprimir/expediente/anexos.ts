import { MAX_ADJUNTO } from "@/lib/adjuntos-tipos";

export type AnexoPeriodo = { dia: string; tipo: string; url: string; bytes: number };
type Imagen = { src: string; huella: string; dia: string; archivo: number; pagina: number; total: number };
export type PaginaAnexa = { pdf: boolean; imagenes: Imagen[] };

async function aJpeg(lienzo: HTMLCanvasElement) {
  const imagen = await new Promise<Blob | null>(resolve => lienzo.toBlob(resolve, "image/jpeg", 0.9));
  if (!imagen) throw Error();
  return imagen;
}

// Los archivos se descargan desde Storage con un enlace efímero, sin enviar
// cookies. La firma se vincula a sus bytes completos y al orden de las páginas.
export async function cargarAnexos(anexos: AnexoPeriodo[], signal: AbortSignal, reservar: (blob: Blob) => string) {
  const hojas: PaginaAnexa[] = [];
  for (const [indice, anexo] of anexos.entries()) {
    signal.throwIfAborted();
    if (!Number.isSafeInteger(anexo.bytes) || anexo.bytes <= 0 || anexo.bytes > MAX_ADJUNTO) throw Error();
    const respuesta = await fetch(anexo.url, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal });
    if (!respuesta.ok) throw Error();
    const datos = await respuesta.arrayBuffer();
    if (datos.byteLength !== anexo.bytes) throw Error();
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", datos)), b => b.toString(16).padStart(2, "0")).join("");
    const imagen = async (contenido: Blob, pagina = 1, total = 1) => {
      signal.throwIfAborted();
      const src = reservar(contenido);
      const i = new Image();
      i.src = src;
      await i.decode();
      if (!i.naturalWidth || !i.naturalHeight) throw Error();
      return { src, huella: sha + ":" + pagina, dia: anexo.dia, archivo: indice + 1, pagina, total };
    };
    if (anexo.tipo === "application/pdf") {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const tarea = pdf.getDocument({ data: new Uint8Array(datos), isEvalSupported: false, stopAtErrors: true });
      const cancelar = () => { void tarea.destroy().catch(() => {}); };
      signal.addEventListener("abort", cancelar, { once: true });
      try {
        const doc = await tarea.promise;
        if (doc.numPages < 1 || hojas.length + doc.numPages > 100) throw Error();
        for (let n = 1; n <= doc.numPages; n++) {
          signal.throwIfAborted();
          const p = await doc.getPage(n);
          const tam = p.getViewport({ scale: 1 });
          const viewport = p.getViewport({ scale: 1750 / Math.max(tam.width, tam.height) });
          const lienzo = document.createElement("canvas");
          lienzo.width = Math.ceil(viewport.width);
          lienzo.height = Math.ceil(viewport.height);
          await p.render({ canvasContext: lienzo.getContext("2d")!, viewport }).promise;
          hojas.push({ pdf: true, imagenes: [await imagen(await aJpeg(lienzo), n, doc.numPages)] });
          p.cleanup();
          lienzo.width = lienzo.height = 0;
        }
      } finally {
        signal.removeEventListener("abort", cancelar);
        await tarea.destroy().catch(() => {});
      }
    } else {
      if (anexo.tipo !== "image/jpeg" && anexo.tipo !== "image/png") throw Error();
      const foto = await imagen(new Blob([datos], { type: anexo.tipo }));
      const anterior = hojas.at(-1);
      if (anterior && !anterior.pdf && anterior.imagenes.length === 1) anterior.imagenes.push(foto);
      else hojas.push({ pdf: false, imagenes: [foto] });
    }
  }
  signal.throwIfAborted();
  return hojas;
}
