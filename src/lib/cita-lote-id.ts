import { createHash } from "node:crypto";

// La identidad se conserva al reintentar una fila del mismo archivo en la misma organización.
export function idCitaDeArchivo(org: string, archivo: string, fila: number, trabajador: string, fecha: string, hora: string | null, motivo: string | null) {
  const bytes = createHash("sha256").update(JSON.stringify(["citas-lote", org, archivo, fila, trabajador, fecha, hora, motivo])).digest();
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = bytes.subarray(0, 16).toString("hex");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}
