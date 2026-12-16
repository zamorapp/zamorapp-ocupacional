import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { cargarCieLocal, indicePropio, buscarDiagnosticosLocales, indiceMedicinas, buscarMedicinasLocales } =
  await jiti.import("../../src/lib/indice-catalogos.ts");
const { indicacionPreestablecida } = await jiti.import("../../src/app/(app)/atencion/[id]/perfiles.ts");
const { recomendacionesPorEvaluacion, opcionesRecomendacion, coincideRecomendacion, temaEvaluacion, filtrarBienestar } =
  await jiti.import("../../src/lib/recomendaciones-evaluacion.ts");
const { buscarBienestar } = await jiti.import("../../src/lib/buscar-bienestar.ts");
const { catalogoCompleto, PAGINA } = await jiti.import("../../src/lib/paginar.ts");

test("las cantidades son exactas con decimal de punto o coma, unidad pegada o separada", () => {
  const ejemplos = ["0,5 mg", "5 mg", "50mg", "10.5mg", "500 mg/5 ml", "5,05 mg", "5,5 mg"];
  const indice = indiceMedicinas(ejemplos.map((concentracion, i) => ({
    id: concentracion, nombre: "Prueba", activo: true, datos: { propio: i % 2 === 0 }, texto: "concentracion: " + concentracion,
  })), indicacionPreestablecida);
  for (const [esperada, variantes] of [
    ["0,5 mg", ["0,5mg", "0,5 mg", "0.5 mg", "0.5mg"]],
    ["5 mg", ["5mg", "5 mg", "Prueba 5 MG"]],
    ["50mg", ["50 mg", "50mg"]],
    ["10.5mg", ["10.5 mg", "10,5 mg", "10,5mg"]],
    ["500 mg/5 ml", ["500 mg", "5 ml", "500mg/5ml"]],
    ["5,05 mg", ["5.05mg", "5,05 mg"]],
    ["5,5 mg", ["5.5mg", "5,5 mg"]],
  ]) {
    for (const q of variantes) assert.deepEqual(buscarMedicinasLocales(indice, q).map(m => m.id), [esperada], q);
  }
  assert.deepEqual(buscarMedicinasLocales(indice, "5 g"), []);
});

test("el catálogo entrega todas sus páginas o indica el fallo sin resultados parciales", async () => {
  const items = Array.from({ length: 2 * PAGINA + 1 }, (_, i) => ({ id: String(i) }));
  const leer = (d, h) => ({ data: items.slice(d, h + 1), count: items.length, error: null });
  assert.deepEqual(await catalogoCompleto(async (d, h) => leer(d, h)), items);
  assert.deepEqual(await catalogoCompleto(async () => ({ data: [], count: 0, error: null })), []);
  for (const fallo of [
    { data: null, count: items.length, error: new Error("detalle privado") },
    { data: [], count: items.length, error: null },
    { data: null, count: null, error: null },
    { data: items.slice(0, PAGINA), count: items.length, error: null },
    { data: items.slice(PAGINA, PAGINA * 2), count: items.length + 1, error: null },
  ]) {
    await assert.rejects(catalogoCompleto(async (d, h) => d === PAGINA ? fallo : leer(d, h)),
      { message: "No se pudo cargar el catálogo completo. Vuelve a intentarlo." });
  }
  await assert.rejects(catalogoCompleto(async () => { throw new Error("detalle privado"); }), /catálogo completo/);
  assert.deepEqual(await catalogoCompleto(async (d, h) => leer(d, h)), items);
});

test("CIE incluido en el equipo, palabras sin tildes, códigos y catálogos propios separados", async (t) => {
  const red = t.mock.method(globalThis, "fetch", () => { throw new Error("Sin red"); });
  const cie = await cargarCieLocal();
  assert.ok(cie.length > 14000);
  assert.equal(cie, await cargarCieLocal());
  const propios = indicePropio([
    { codigo: "I87.2", nombre: "Insuficiencia venosa de prueba", activo: true },
    { codigo: "I87.2", nombre: "Inactivo", activo: false },
  ]);
  for (const q of ["  venósa   insuficiencia ", "i87.2", "I872"]) {
    const filas = buscarDiagnosticosLocales(propios, cie, q);
    assert.equal(filas[0].descripcion, "Insuficiencia venosa de prueba");
    assert.ok(filas.some(d => d.usos === 0 && d.cie10 === "I87.2"));
    assert.ok(!filas.some(d => d.descripcion === "Inactivo"));
  }
  assert.ok(!buscarDiagnosticosLocales([], cie, "I872").some(d => d.usos > 0));
  assert.deepEqual(buscarDiagnosticosLocales(propios, cie, ";;"), []);
  assert.equal(red.mock.callCount(), 0);
});

test("una coincidencia exacta prevalece entre más de mil diagnósticos y el vademécum tiene su propio cupo", t => {
  const red = t.mock.method(globalThis, "fetch", () => { throw new Error("Sin red"); });
  const items = Array.from({ length: 1050 }, (_, i) => ({
    id: String(i), nombre: "Ejemplo " + i, activo: true, datos: { propio: true }, texto: null,
  }));
  const propios = indicePropio([...items, { nombre: "Ejemplo", activo: true }]);
  assert.equal(buscarDiagnosticosLocales(propios, [], "Ejemplo")[0].descripcion, "Ejemplo");
  const indice = indiceMedicinas([...items,
    { id: "oficial", nombre: "Ejemplo oficial", activo: true, texto: "marcas: Muestra" },
    { id: "propia", nombre: "Paracetamol", activo: true, texto: "presentacion: Cápsula\nconcentracion: 500 mg\nmarcas: Marca simulada" },
    { id: "inactiva", nombre: "Paracetamol", activo: false },
    { id: "decimal", nombre: "Simulado", activo: true, texto: "concentracion: 0,5 mg" },
    { id: "entero", nombre: "Simulado", activo: true, texto: "concentracion: 50 mg" },
  ], indicacionPreestablecida);
  assert.ok(buscarMedicinasLocales(indice, "ejemplo").some(d => d.id === "oficial"));
  for (const q of ["0,5 mg", "0.5 mg"]) {
    assert.deepEqual(buscarMedicinasLocales(indice, q).map(m => m.id), ["decimal"]);
  }
  for (const q of ["acetaminofén", "simulada capsula", "500 mg paracetamol"]) {
    assert.deepEqual(buscarMedicinasLocales(indice, q).map(m => m.id), ["propia"]);
  }
  assert.equal(red.mock.callCount(), 0);
});

test("el filtro respeta motivos múltiples, opciones generales, plantillas antiguas y lo ya elegido", () => {
  const items = [
    { nombre: "Pre-empleo" }, { nombre: "Examen post vacacional" },
    { nombre: "Vacaciones", grupo: "PREV, POSV" }, { nombre: "Generales" },
    { nombre: "Opción previa", grupo: "PER" }, { nombre: "Preempleo", grupo: "prev" },
    { nombre: "Recomendación de egreso" },
  ];
  const r = recomendacionesPorEvaluacion(items, { nombre: "Evaluación prevacacional" }, i => i === items[4]);
  assert.deepEqual(r.sugeridas, [items[2], items[5]]);
  assert.deepEqual(r.comunes, [items[3]]);
  assert.deepEqual(r.elegidas, [items[4]]);
  assert.deepEqual(r.otras, [items[0], items[1], items[6]]);
  assert.deepEqual(recomendacionesPorEvaluacion(items, { codigo: "POSV" }, () => false).sugeridas, [items[1], items[2]]);
  assert.ok(coincideRecomendacion(items[6], "egreso recomendacion"));
});

test("en prevacacional la empresa puede coordinar el retorno sin reemplazar una sugerencia existente", () => {
  const motivo = { codigo: "PREV" };
  const comunes = [{ nombre: "Pausas" }, { nombre: "Otra" }];
  const empresa = opcionesRecomendacion(comunes, motivo, i => i === comunes[0], true);
  assert.match(empresa.sugeridas[0].texto, /coordinar.*postvacacional/);
  assert.deepEqual(empresa.elegidas, [comunes[0]]);
  assert.deepEqual(empresa.otras, [comunes[1]]);
  assert.equal(empresa.comunes.length, 0);
  const propia = { nombre: "De la organización", grupo: "PREV" };
  assert.deepEqual(opcionesRecomendacion([propia], motivo, () => false, true).sugeridas, [propia]);
  assert.deepEqual(opcionesRecomendacion([], motivo, () => false).sugeridas, []);
  assert.deepEqual(opcionesRecomendacion([], { codigo: "POSV" }, () => false, true).sugeridas, []);
});

test("el trabajador conserva bienestar por necesidad y la evaluación correspondiente, incluso al cambiar de motivo", () => {
  const todas = buscarBienestar("");
  const actual = temaEvaluacion({ codigo: "PREV" });
  const visibles = filtrarBienestar(todas, actual, []).flatMap(a => a.claves);
  assert.deepEqual(visibles.filter(c => c.startsWith("evaluacion-")), ["evaluacion-prevacacional"]);
  assert.ok(visibles.includes("postura-oficina") && visibles.includes("venas"));
  const conEleccion = filtrarBienestar(todas, temaEvaluacion({ codigo: "POSV" }), [actual]).flatMap(a => a.claves);
  assert.ok(conEleccion.includes(actual) && conEleccion.includes("evaluacion-postvacacional"));
  assert.ok(!conEleccion.includes("evaluacion-preempleo"));
  assert.ok(filtrarBienestar(buscarBienestar("oficina"), "", []).flatMap(a => a.claves).includes("postura-oficina"));
});
