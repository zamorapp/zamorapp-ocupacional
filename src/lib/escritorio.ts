// Puente con zamorApp Escritorio (Tauri). En la web no existe y todo sigue con el navegador (window.print).
// En el programa de escritorio la página pide al programa el diálogo de impresoras de Windows y el «Guardar como» del PDF.

import { franjaTalonario, MAX_COPIAS_TALONARIO } from "@/lib/talonario";

type Puente = { invoke: (comando: string, args?: Record<string, unknown>) => Promise<unknown> };

function puente(): Puente | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { __TAURI_INTERNALS__?: Puente }).__TAURI_INTERNALS__ ?? null;
}

export const enEscritorio = () => puente() !== null;

export async function listarImpresorasTalonario(): Promise<string[]> {
  const p = puente();
  if (!p) return [];
  try {
    const r = await p.invoke("impresoras_talonario") as { impresoras: string[] };
    return r.impresoras;
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

export async function imprimirTalonario(impresora: string, copias: number): Promise<number> {
  const p = puente();
  if (!p) throw new Error("La impresión directa está disponible en ZamorApp Escritorio.");
  if (!Number.isInteger(copias) || copias < 1 || copias > MAX_COPIAS_TALONARIO) throw new Error(`Indica de 1 a ${MAX_COPIAS_TALONARIO} copias.`);
  try {
    await document.fonts.ready;
    const pdf = await p.invoke("pdf_talonario") as string;
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const documento = await pdfjs.getDocument({ data: Uint8Array.from(atob(pdf), c => c.charCodeAt(0)), isEvalSupported: false }).promise;
    let imagen: string;
    try {
      if (documento.numPages !== 1) throw new Error("La factura debe caber en una sola hoja.");
      const pagina = await documento.getPage(1);
      const medidas = pagina.getViewport({ scale: 25.4 / 72 });
      if (Math.abs(medidas.width - 210) > 0.6 || Math.abs(medidas.height - 297) > 0.6 || pagina.rotate !== 0) {
        throw new Error("El documento no quedó en A4 vertical.");
      }
      const vista = pagina.getViewport({ scale: 300 / 72 });
      const lienzo = document.createElement("canvas");
      lienzo.width = 2480; // 210 mm a 300 ppp
      lienzo.height = Math.ceil(vista.height);
      const contexto = lienzo.getContext("2d", { alpha: false, willReadFrequently: true });
      if (!contexto) throw new Error("No se pudo preparar la imagen de impresión.");
      await pagina.render({ canvasContext: contexto, viewport: vista, background: "#fff" }).promise;
      const franja = Math.round(franjaTalonario.abajo * 300 / 25.4);
      const resto = contexto.getImageData(0, franja, lienzo.width, lienzo.height - franja).data;
      if (resto.some((canal, indice) => indice % 4 !== 3 && canal < 250)) {
        throw new Error("La factura invade el margen inferior. Ajusta los renglones antes de imprimir.");
      }
      const salida = document.createElement("canvas");
      salida.width = lienzo.width;
      salida.height = franja;
      const recorte = salida.getContext("2d", { alpha: false });
      if (!recorte) throw new Error("No se pudo preparar la zona del talonario.");
      recorte.drawImage(lienzo, 0, 0);
      imagen = salida.toDataURL("image/png").split(",")[1];
    } finally {
      await documento.destroy();
    }
    const r = await p.invoke("enviar_talonario", { impresora, imagen, copias }) as { trabajo: number };
    if (!(r.trabajo > 0)) throw new Error("Windows no confirmó el trabajo.");
    return r.trabajo;
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

// Abre un documento en otra ventana. Si la dirección sale de algo asíncrono (guardar antes, pedir un enlace firmado):
// en la web la pestaña se abre ya con el clic (si se abre después, el navegador la bloquea) y luego se dirige; en el
// escritorio se pide la ventana ya con la dirección final, porque el programa abre ventanas propias y window.open
// devuelve null (ver ventana_nueva en escritorio/src-tauri/src/documentos.rs).
export async function abrirEnVentana(destino: string | (() => Promise<string | null>)): Promise<void> {
  if (typeof destino === "string") return void window.open(destino, "_blank");
  if (enEscritorio()) {
    const url = await destino();
    if (url) window.open(url, "_blank");
    return;
  }
  // eslint-disable-next-line no-restricted-syntax -- solo en la web: la pestaña se abre en el clic y se dirige después
  const pestana = window.open("about:blank", "_blank");
  const url = await destino();
  if (!url) return void pestana?.close();
  if (pestana) pestana.location.href = url;
  else window.location.href = url;
}

const mensaje = (e: unknown) => (typeof e === "string" ? e : e instanceof Error ? e.message : "No se pudo completar la acción.");

// Diálogo de impresoras (Windows en el escritorio; el del navegador en la web)
export async function imprimirPagina(): Promise<void> {
  const p = puente();
  if (!p) return void window.print();
  try {
    await p.invoke("imprimir");
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

// Solo escritorio: «Guardar como» y PDF. Devuelve la ruta elegida, o null si la persona canceló.
export async function guardarPdf(nombre: string): Promise<string | null> {
  const p = puente();
  if (!p) throw new Error("Guardar PDF directo solo está en zamorApp Escritorio. En el navegador usa Imprimir › Destino › Guardar como PDF.");
  try {
    return ((await p.invoke("guardar_pdf", { nombre })) as string | null) ?? null;
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

export async function mostrarPdf(ruta: string, abrir: boolean): Promise<void> {
  try {
    await puente()?.invoke("mostrar_pdf", { ruta, abrir });
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

// Solo escritorio: abre el dictado por voz de Windows (Win + H) sobre el campo que tiene el cursor. El reconocimiento
// de voz del navegador interno no funciona (ver escritorio/src-tauri/src/voz.rs).
export async function dictadoWindows(): Promise<void> {
  try {
    await puente()?.invoke("dictado_windows");
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

// Solo escritorio: abre winspiroPRO con los datos del paciente (archivo GDT) y espera a que lo cierren. Devuelve los
// bytes del resultado, o null si se cerró sin hacer la prueba (ver escritorio/src-tauri/src/espirometro.rs).
export async function espirometriaWinspiro(pedido: number[]): Promise<number[] | null> {
  const p = puente();
  if (!p) throw new Error("La conexión con winspiroPRO está en zamorApp Escritorio, en la computadora del espirómetro.");
  try {
    return ((await p.invoke("espirometria_winspiro", { pedido })) as number[] | null) ?? null;
  } catch (e) {
    throw new Error(mensaje(e));
  }
}

// Aviso de Windows (abajo a la derecha) cuando llega algo nuevo a la campana. Solo en el escritorio; en la web y el
// celular los avisos llegan por push (public/sw.js). Nunca hace fallar nada: si Windows no lo muestra, queda la campana.
export async function avisoWindows(titulo: string, cuerpo: string): Promise<boolean> {
  const p = puente();
  if (!p) return false;
  try {
    await p.invoke("plugin:notification|notify", { options: { title: titulo.slice(0, 80), body: cuerpo.slice(0, 240) } });
    return true;
  } catch {
    return false;
  }
}
