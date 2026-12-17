import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { indexar } from "../indexar-referencias.mjs";
import { conservarVigentes, comprobarArchivos, verificarDestino } from "../control-diario.mjs";
import { relaciones } from "../../escritorio/puerta/referencias-respaldo.mjs";
import { habilitado, carpetaControl, verificarDestino as destinoEscritorio } from "../../escritorio/puerta/control-respaldo.mjs";

function perfil(t) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "control-prueba-"));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const datos = path.join(raiz, "perfil", "datos"), control = carpetaControl(datos);
  const privada = path.join(raiz, "Mi unidad", "Privada de ensayo");
  const diaria = path.join(privada, "respaldos-zamorApp"), local = path.join(raiz, "PC");
  for (const carpeta of [local, diaria, datos]) fs.mkdirSync(carpeta, {recursive:true});
  const marcas = new Map();
  const leer = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (ruta, ...args) => {
    if (typeof ruta !== "string" || !ruta.endsWith(":user.drive.id")) return leer(ruta, ...args);
    const archivo = ruta.split(":user.drive.id")[0];
    if (!fs.existsSync(archivo)) throw Error("No existe");
    if (!marcas.has(archivo)) marcas.set(archivo, randomUUID());
    return marcas.get(archivo);
  });
  const par = (dia, extra = {}) => {
    const fecha = dia + "T12:34:56.000Z";
    const tablas = Object.fromEntries(relaciones.map(({hija}) => [hija, []]));
    Object.assign(tablas, {"public.organizaciones":[], "auth.users":[], "public.importaciones":[]});
    const nombre = "respaldo-" + dia + "-12-34-56.json.gz";
    const archivos = [path.join(local, nombre), path.join(diaria, nombre)];
    for (const f of archivos) fs.writeFileSync(f, gzipSync(JSON.stringify({fecha, tablas, ...extra})));
    return archivos;
  };
  return {datos, control, privada, diaria, local, marcas, par};
}

test("un perfil persiste fuera del instalador y no se puede revincular por accidente", async t => {
  const {datos, control, privada, diaria, marcas, par} = perfil(t);
  const archivos = par("2026-01-01");
  assert.equal(habilitado(datos), false);
  assert.ok(indexar(control, ...archivos, true).ok);
  assert.ok(habilitado(datos));
  destinoEscritorio(datos, privada);
  assert.throws(() => indexar(control, ...archivos, true));
  await comprobarArchivos(control, diaria, [path.basename(archivos[1])], 0);
  marcas.set(archivos[1], "pending_sin_subir");
  await assert.rejects(comprobarArchivos(control, diaria, [path.basename(archivos[1])], 0));
  marcas.set(diaria, randomUUID());
  assert.throws(() => verificarDestino(control, diaria));
  marcas.set(privada, randomUUID());
  assert.throws(() => destinoEscritorio(datos, privada));
});

test("un par incompleto no activa el perfil ni sustituye un índice correcto", t => {
  const {control, par} = perfil(t);
  const roto = par("2026-02-01");
  fs.truncateSync(roto[1], 5);
  assert.throws(() => indexar(control, ...roto, true));
  assert.equal(fs.existsSync(control), false);
  const bueno = par("2026-01-02");
  assert.throws(() => indexar(control, bueno[0], bueno[0], true));
  indexar(control, ...bueno, true);
  const indice = path.join(control, "referencias.json");
  const antes = fs.readFileSync(indice);
  assert.throws(() => indexar(control, ...roto));
  assert.throws(() => indexar(control, ...par("2026-01-01")));
  assert.throws(() => indexar(control, ...par("2026-01-02", {conflicto:true})));
  assert.deepEqual(fs.readFileSync(indice), antes);
  assert.ok(indexar(control, ...par("2026-01-03")).ok);
});

test("retención solo sobre pares completos, coincidentes y antiguos de la unidad aprobada", t => {
  const {control, local, diaria, par} = perfil(t);
  const anteriores = Array.from({length:31}, (_,i) => par("2026-01-" + String(i+1).padStart(2,"0")));
  indexar(control, ...anteriores.at(-1), true);
  const aparte = par("2025-12-30");
  fs.unlinkSync(aparte[1]);
  fs.truncateSync(anteriores[0][1], 3);
  assert.throws(() => conservarVigentes(control, local, diaria));
  assert.ok(fs.existsSync(anteriores[0][0]));
  fs.copyFileSync(...anteriores[0]);
  conservarVigentes(control, local, diaria);
  assert.ok(fs.existsSync(aparte[0]));
  assert.ok(anteriores[0].every(f => !fs.existsSync(f)));
  assert.ok(anteriores.slice(1).flat().every(f => fs.existsSync(f)));
});
