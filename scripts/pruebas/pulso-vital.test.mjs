import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const leer = (ruta) => readFileSync(new URL("../../" + ruta, import.meta.url), "utf8");
const { motivosMovil } = await createJiti(import.meta.url).import("../../src/lib/movil/datos.ts");

test("el celular conserva el motivo elegido y prioriza el motivo propio frente al de la lista general", () => {
  const item = { lista: "motivo_consulta", codigo: "EVE", nombre: "Evaluaciones especiales", activo: true, orden: 16 };
  const filas = [
    { ...item, id: "base", org_id: null }, { ...item, id: "otra", org_id: "externa" },
    { ...item, id: "local", org_id: "demo" }, { ...item, id: "inactivo", org_id: "demo", activo: false },
    { ...item, id: "cmo", org_id: "demo", codigo: "CMO", nombre: "Consulta médica ocupacional", orden: 18 },
    { ...item, id: "rvo", org_id: "demo", codigo: "RVO", nombre: "Revaloración ocupacional", orden: 17 },
  ];
  const motor = { meta: { equipo: { org_id: "demo" } }, tabla: () => filas };
  assert.deepEqual(motivosMovil(motor, "").map(x => x.id), ["local", "rvo", "cmo"]);
  assert.deepEqual(motivosMovil(motor, "base").map(x => x.id), ["base", "rvo", "cmo"]);
});

test("Escritorio conserva el avance temprano y descarta porcentajes antiguos y valores inválidos", () => {
  const texto = leer("escritorio/ventana/index.html");
  const js = texto.match(/<script>([\s\S]*?)<\/script>/)[1];
  const nodo = { dataset: {}, style: {}, dispatchEvent() {}, setAttribute() {} };
  const window = {};
  runInNewContext(js, { window, document: { getElementById: () => nodo, querySelector: () => nodo }, Event });
  window.avance(12, "Encendiendo la base");
  window.avance(2, "Paso antiguo");
  window.avance("sin número", "Inválido");
  assert.deepEqual(nodo.dataset, { pct: "12", paso: "Encendiendo la base" });
  window.avance(103, "Listo");
  assert.equal(nodo.dataset.pct, "100");
  assert.equal(nodo.style.width, "100%");
});

test("Pulso vital comparte versión, conserva el modo sin conexión y respeta la impresión", () => {
  const nombre = "pulso-vital.js";
  for (const archivo of ["src/app/layout.tsx", "escritorio/ventana/index.html", "escritorio/src-tauri/build.rs", "public/sw.js"]) {
    assert.ok(leer(archivo).includes(nombre), archivo);
  }
  const js = leer("public/" + nombre);
  assert.match(js, /prefers-reduced-motion/);
  assert.match(js, /@media print/);
  assert.doesNotMatch(js, /https?:\/\//);
});
test("la máscara de cada palabra se libera y no recorta el siguiente fotograma", () => {
  const js = leer("public/pulso-vital.js");
  const dibujo = js.slice(js.indexOf("    const clamp ="), js.lastIndexOf("})();"));
  let nivel = 0, palabras = 0;
  const gradiente = { addColorStop() {} };
  const ctx = new Proxy({
    save() { nivel++; }, restore() { assert.ok(nivel > 0); nivel--; },
    drawImage() { palabras++; }, createLinearGradient: () => gradiente, createRadialGradient: () => gradiente,
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  const dibujar = runInNewContext(dibujo + "\ndibujar", { Path2D: class {} });
  const canvas = { width: 390, height: 844, getContext: () => ctx };
  for (const [t, esperadas] of [[0.2, 0], [0.5, 1], [0.8, 2], [1, 2]]) {
    palabras = 0;
    dibujar(canvas, {}, t);
    assert.equal(nivel, 0);
    assert.equal(palabras, esperadas);
  }
});
