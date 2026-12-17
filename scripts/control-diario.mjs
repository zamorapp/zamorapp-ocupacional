// Las huellas pertenecen al perfil de Windows. Nunca elegir otra cuenta por nombre o letra.
import fs from "node:fs";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { comprobarCarpeta, marcaDrive, sha } from "../escritorio/puerta/referencias-respaldo.mjs";

export const nombreCorte = /^respaldo-\d{4}(?:-\d\d){5}\.json\.gz$/;

export function verificarDestino(control, diaria) {
  const regla = JSON.parse(fs.readFileSync(path.join(control, "config.json"), "utf8"));
  comprobarCarpeta(path.dirname(diaria), regla);
  if (path.basename(diaria) !== "respaldos-zamorApp" || marcaDrive(diaria) !== regla.diaria ||
      (regla.raiz && marcaDrive(path.dirname(path.dirname(diaria))) !== regla.raiz)) {
    throw Error("La carpeta diaria no es la autorizada");
  }
}

export async function comprobarArchivos(control, diaria, relativos, reintentos = 6) {
  if (!control) return;
  for (let i = 0; i <= reintentos; i++) {
    if (i) await esperar(5000);
    try {
      verificarDestino(control, diaria);
      if (fs.statfsSync(diaria).bavail <= 0) break;
      for (const relativa of relativos) {
        const f = path.resolve(diaria, relativa);
        if (!f.startsWith(path.resolve(diaria) + path.sep)) throw Error();
        marcaDrive(f);
      }
      verificarDestino(control, diaria);
      return;
    } catch { /* Drive puede tardar en asignar el identificador definitivo. */ }
  }
  throw Error("Drive no confirmó los archivos de esta copia");
}

export function conservarVigentes(control, local, diaria) {
  verificarDestino(control, diaria);
  const comunes = new Set(fs.readdirSync(diaria).filter(n => nombreCorte.test(n)));
  const candidatos = fs.readdirSync(local).filter(n => comunes.has(n));
  // Solo pares antiguos e idénticos. Los ejemplares exclusivos de una unidad quedan intactos.
  for (const nombre of sobrantes(candidatos)) {
    const a = path.join(local, nombre), b = path.join(diaria, nombre);
    verificarDestino(control, diaria);
    const id = marcaDrive(b);
    if (sha(fs.readFileSync(a)) !== sha(fs.readFileSync(b)) || marcaDrive(b) !== id) throw Error("Par anterior diferente");
    fs.unlinkSync(b);
    fs.unlinkSync(a);
  }
}

const CONSERVAR = 30;
const MESES = 12;
// Respaldos que sobran: fuera de los últimos CONSERVAR y que no son el último de su mes (hasta MESES meses).
export function sobrantes(nombres) {
  const todos = nombres.filter((f) => /^respaldo-\d{4}-\d{2}-.*\.json\.gz$/.test(f)).sort().reverse();
  const meses = new Set();
  return todos.filter((f, i) => {
    const mes = f.slice(9, 16);
    const mensual = !meses.has(mes) && meses.size < MESES;
    if (mensual) meses.add(mes);
    return i >= CONSERVAR && !mensual;
  });
}
