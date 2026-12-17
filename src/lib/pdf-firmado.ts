import { ZONA } from "./fecha";

export type FotoPosterior = { fecha: string; tipo: string; url: string };
export type ImagenPosterior = { fecha: string; jpg: Uint8Array };
const hora = (fecha: string) => new Intl.DateTimeFormat("es-VE", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONA,
}).format(new Date(fecha));

// La descarga sin anexos conserva literalmente los bytes archivados.
// Una firma criptográfica requiere un anexo aparte, nunca reescribir el PDF.
export async function anexarPosteriores(bytes: Uint8Array, fecha: string, revision: number, creada: string, fotos: ImagenPosterior[]) {
  if (!fotos.length) return bytes;
  const { PDFDocument, PDFName, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  if (doc.isEncrypted || doc.catalog.has(PDFName.of("Perms")) || doc.context.enumerateIndirectObjects().some(([, o]) =>
    "get" in o && typeof o.get === "function" && (o.get(PDFName.of("ByteRange")) ||
    o.get(PDFName.of("FT"))?.toString() === "/Sig" || o.get(PDFName.of("Type"))?.toString() === "/Sig"))) {
    throw Error("protegido");
  }
  const paginas = doc.getPageCount();
  if (!paginas || !Number.isFinite(Date.parse(creada)) || fotos.some(f => !(Date.parse(f.fecha) > Date.parse(creada)))) throw Error("fecha");
  const normal = await doc.embedFont(StandardFonts.Helvetica), fuerte = await doc.embedFont(StandardFonts.HelveticaBold);
  const azul = rgb(0.055, 0.18, 0.29), verde = rgb(0, 0.39, 0.38);
  for (let i = 0; i < fotos.length; i += 2) {
    const hoja = doc.addPage([612, 792]);
    hoja.drawText("Anexo fotográfico posterior", { x: 40, y: 735, size: 21, font: fuerte, color: azul });
    hoja.drawText("Consulta del " + fecha.split("-").reverse().join("/") + "   /   Revisión " + revision +
      "   /   Original archivado el " + hora(creada), { x: 40, y: 712, size: 10, font: normal, color: azul });
    hoja.drawLine({ start: { x: 40, y: 696 }, end: { x: 572, y: 696 }, color: verde, thickness: 2 });
    for (const j of [i, i + 1]) {
      if (!fotos[j]) break;
      const imagen = await doc.embedJpg(fotos[j].jpg);
      const y = j === i ? 409 : 100, escala = Math.min(516 / imagen.width, 258 / imagen.height, 1);
      const w = imagen.width * escala, h = imagen.height * escala;
      hoja.drawImage(imagen, { x: (612 - w) / 2, y: y + (258 - h) / 2, width: w, height: h });
      hoja.drawText("Fotografía " + (j + 1) + " de " + fotos.length + "   /   Incorporada el " + hora(fotos[j].fecha),
        { x: 40, y: y - 21, size: 10, font: fuerte, color: verde });
    }
    hoja.drawText("Confidencial   /   La firma del informe original no cubre este anexo posterior.",
      { x: 40, y: 39, size: 9, font: normal, color: azul });
    hoja.drawText("Anexo " + (i / 2 + 1) + " de " + Math.ceil(fotos.length / 2), { x: 500, y: 39, size: 9, font: normal, color: azul });
  }
  const salida = await doc.save();
  if ((await PDFDocument.load(salida)).getPageCount() !== paginas + Math.ceil(fotos.length / 2)) throw Error("hojas");
  return salida;
}

// Girar por EXIF y descartar metadatos privados de la cámara antes de añadir imágenes.
export async function prepararCopia(url: string, fecha: string, revision: number, creada: string, fotos: FotoPosterior[], signal: AbortSignal) {
  async function leer(origen: string) {
    const r = await fetch(origen, { signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
    const limite = 10 * 1024 * 1024;
    if (!r.ok || Number(r.headers.get("content-length")) > limite) throw Error("lectura");
    const b = new Uint8Array(await r.arrayBuffer());
    if (!b.length || b.length > limite) throw Error("tamaño");
    return b;
  }
  const original = await leer(url);
  if (new TextDecoder().decode(original.subarray(0, 5)) !== "%PDF-") throw Error("original");
  const adjuntas: ImagenPosterior[] = [];
  let peso = original.byteLength;
  for (const foto of fotos) {
    signal.throwIfAborted();
    const b = await leer(foto.url);
    if (!(foto.tipo === "image/jpeg" ? b[0] === 255 && b[1] === 216 && b[2] === 255 :
      foto.tipo === "image/png" && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71)) throw Error("imagen");
    const img = await createImageBitmap(new Blob([b], { type: foto.tipo }), { imageOrientation: "from-image" });
    try {
      const canvas = document.createElement("canvas");
      const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * escala));
      canvas.height = Math.max(1, Math.round(img.height * escala));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob || (peso += blob.size) > 48 * 1024 * 1024) throw Error("tamaño");
      adjuntas.push({ jpg: new Uint8Array(await blob.arrayBuffer()), fecha: foto.fecha });
    } finally { img.close(); }
  }
  signal.throwIfAborted();
  return anexarPosteriores(original, fecha, revision, creada, adjuntas);
}
