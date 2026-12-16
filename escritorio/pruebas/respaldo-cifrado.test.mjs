import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cifrarArchivo, descifrarArchivo, verificarArchivo } from "../puerta/respaldo.mjs";


test("respaldo cifrado: conservar el original ante una colisión de nombres", async (t) => {
  const { dir, origen, destino, clave } = preparar(t, 533);
  fs.writeFileSync(destino, "anterior");
  await assert.rejects(cifrarArchivo(origen, destino, clave), /Ya existe una copia/);
  assert.equal(fs.readFileSync(destino, "utf8"), "anterior");
  assert.ok(!fs.readdirSync(dir).some(n => n.endsWith(".parcial")));
});
function preparar(t, bytes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zamor-prueba-cifrado-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const origen = path.join(dir, "muestra.bin");
  const destino = path.join(dir, "muestra.zamorapp");
  const datos = crypto.randomBytes(bytes);
  fs.writeFileSync(origen, datos);
  return { dir, origen, destino, datos, clave: crypto.randomBytes(24).toString("hex") };
}

test("respaldo cifrado: la etiqueta viaja en la escritura original aunque la unidad ignore anexos", async (t) => {
  const { dir, origen, destino, datos, clave } = preparar(t, 2 * 1024 * 1024 + 37);
  const anexar = t.mock.method(fs, "appendFileSync", () => {});
  const crear = t.mock.method(fs, "createWriteStream");
  const huella = await cifrarArchivo(origen, destino, clave);
  assert.equal(anexar.mock.callCount(), 0);
  assert.equal(crear.mock.callCount(), 1);
  assert.equal(fs.statSync(destino).size, datos.length + 64);
  assert.equal(huella, crypto.createHash("sha256").update(datos).digest("hex"));
  assert.deepEqual(await verificarArchivo(destino, clave, datos.length), { huella, bytes: datos.length });
  assert.deepEqual(await verificarArchivo(destino, clave), { huella, bytes: datos.length });
  const salida = path.join(dir, "salida.bin");
  await descifrarArchivo(destino, salida, clave);
  assert.deepEqual(fs.readFileSync(salida), datos);
  assert.ok(!fs.readdirSync(dir).some(n => n.endsWith(".parcial")));
});

test("respaldo cifrado: distinguir tamaño incompleto de clave incorrecta o alteración", async (t) => {
  const { origen, destino, datos, clave } = preparar(t, 80);
  await cifrarArchivo(origen, destino, clave);
  await assert.rejects(verificarArchivo(destino, clave + "x", datos.length), /clave de respaldo/);
  const contenido = fs.readFileSync(destino);
  contenido[contenido.length - 1] ^= 1;
  fs.writeFileSync(destino, contenido);
  await assert.rejects(verificarArchivo(destino, clave, datos.length), /archivo está dañado/);
  fs.truncateSync(destino, contenido.length - 16);
  await assert.rejects(verificarArchivo(destino, clave, datos.length), /tamaño de la copia/);
  await assert.rejects(verificarArchivo(destino, clave), /archivo está dañado/);
});

test("respaldo cifrado: si se trunca el temporal no reemplaza la copia anterior", async (t) => {
  const { dir, origen, destino, clave } = preparar(t, 135);
  fs.writeFileSync(destino, "previo");
  const crear = fs.createWriteStream;
  t.mock.method(fs, "createWriteStream", (archivo, opciones) => {
    const salida = crear(archivo, opciones);
    salida.prependOnceListener("close", () => fs.truncateSync(archivo, 48));
    return salida;
  });
  await assert.rejects(cifrarArchivo(origen, destino, clave), /tamaño de la copia/);
  assert.equal(fs.readFileSync(destino, "utf8"), "previo");
  assert.ok(!fs.readdirSync(dir).some(n => n.endsWith(".parcial")));
});

test("respaldo cifrado: detectar pérdida de la etiqueta al renombrar", async (t) => {
  const { origen, destino, datos, clave } = preparar(t, 31);
  const renombrar = fs.renameSync;
  t.mock.method(fs, "renameSync", (antes, despues) => {
    renombrar(antes, despues);
    fs.truncateSync(despues, datos.length + 48);
  });
  await assert.rejects(cifrarArchivo(origen, destino, clave), /tamaño de la copia/);
});

test("respaldo cifrado: esperar tamaños desactualizados antes y después de renombrar", async (t) => {
  const { origen, destino, datos, clave } = preparar(t, 256 * 1024 + 1);
  const stat = fs.statSync;
  const recuentos = { temporal: 0, definitivo: 0 };
  t.mock.method(fs, "statSync", (p, ...args) => {
    const info = stat(p, ...args);
    const etapa = p === destino ? "definitivo" : String(p).endsWith(".parcial") ? "temporal" : null;
    if (etapa && ++recuentos[etapa] <= 2) info.size -= 16;
    return info;
  });
  const huella = await cifrarArchivo(origen, destino, clave);
  assert.ok(recuentos.temporal >= 3 && recuentos.definitivo >= 3);
  assert.deepEqual(await verificarArchivo(destino, clave, datos.length), { huella, bytes: datos.length });
});
