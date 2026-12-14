import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";

const { ciclosVacacionales } = await createJiti(import.meta.url).import("../../src/lib/postvacacional.ts");
const pre = (fecha, id = "pre-" + fecha) => ({ id, fecha, codigo: "PREV" });
const post = (fecha, id = "post-" + fecha) => ({ id, fecha, codigo: "POSV" });
const descanso = (desde, regreso) => ({ desde, regreso });

test("un promedio usa solo los ciclos anteriores completos y se redondea al día más cercano", () => {
  const consultas = [
    pre("2026-04-01"), post("2026-04-22"), pre("2026-02-01"), post("2026-02-16"),
    pre("2026-01-01"), post("2026-01-15"), pre("2026-03-01"), pre("2026-05-01"),
  ];
  const copia = structuredClone(consultas);
  const ciclos = ciclosVacacionales(consultas, []);
  assert.deepEqual(ciclos.map(c => [c.pre, c.post, c.promedio, c.muestras]), [
    ["2026-05-01", null, 17, 3],
    ["2026-04-01", "2026-04-22", 15, 2],
    ["2026-03-01", null, 15, 2],
    ["2026-02-01", "2026-02-16", null, 1],
    ["2026-01-01", "2026-01-15", null, 0],
  ]);
  assert.deepEqual(consultas, copia);
});

test("los duplicados no aportan muestras y cada POSV cierra solo la PREV anterior abierta", () => {
  const consultas = [
    post("2026-01-01"), pre("2026-01-02"), pre("2026-01-02"),
    post("2026-01-05"), pre("2026-01-05", "b"), pre("2026-01-05", "a"),
    post("2026-01-08"), post("2026-01-08"), post("2026-01-14"), pre("2026-02-01"),
  ];
  const ciclos = ciclosVacacionales(consultas, []);
  assert.deepEqual(ciclos, ciclosVacacionales(consultas.reverse(), []));
  assert.equal(ciclos.length, 3);
  assert.deepEqual(ciclos[0], { id: "pre-2026-02-01", pre: "2026-02-01", post: null, regreso: null, promedio: null, muestras: 1 });
  assert.equal(ciclos[1].id, "a");
  assert.equal(ciclos[1].post, "2026-01-08");
  assert.equal(ciclos[2].post, null);
});

test("se conserva el regreso real sin necesidad de historial y se descartan asociaciones ambiguas", () => {
  const consultas = [pre("2026-01-01")];
  const v = descanso("2026-01-01", "2026-01-15");
  assert.equal(ciclosVacacionales(consultas, [v, v])[0].regreso, "2026-01-15");
  const otros = [descanso("2026-01-17", "2026-01-18"), descanso("2026-01-20", "2026-01-24")];
  assert.equal(ciclosVacacionales(consultas, [v, ...otros])[0].regreso, null);
  assert.deepEqual(ciclosVacacionales([post("2026-01-18")], [v]), []);
});

test("sin cruces de período, incluso con descanso previo o regreso en la fecha de otra PREV", () => {
  const consultas = [pre("2026-01-01"), pre("2026-01-15"), post("2026-02-01")];
  const excluidos = [
    descanso("2025-12-27", "2026-01-07"), descanso("2026-01-02", "2026-01-15"),
    descanso("2026-01-09", "2026-01-18"), descanso("2026-01-16", "2026-02-02"),
  ];
  for (const v of excluidos) assert.deepEqual(ciclosVacacionales(consultas, [v]).map(c => c.regreso), [null, null]);
  const v = descanso("2026-01-17", "2026-02-01");
  assert.deepEqual(ciclosVacacionales(consultas, [v, ...excluidos]).map(c => c.regreso), ["2026-02-01", null]);
});

test("límites de asociación de las vacaciones sin acortar el historial clínico", () => {
  const consultas = [pre("2026-01-01"), post("2026-08-01"), pre("2026-09-01")];
  const ciclos = ciclosVacacionales(consultas, [descanso("2026-01-31", "2026-05-31")]);
  assert.equal(ciclos[1].regreso, "2026-05-31"); // salida 30 días después, 120 días de intervalo
  assert.equal(ciclos[0].muestras, 1);
  for (const v of [
    descanso("2026-02-01", "2026-02-10"), descanso("2026-01-31", "2026-06-01"),
    descanso("2026-01-08", "2026-01-08"), descanso("2026-01-07", "2026-01-05"),
    descanso("2026-01-09", "2026-02-29"),
  ]) assert.equal(ciclosVacacionales(consultas, [v])[1].regreso, null);
});

test("fechas de Caracas, año bisiesto y datos incompatibles", () => {
  const consultas = [
    pre("2024-02-28"), post("2024-03-01"),
    pre("2025-01-01T03:30:00Z"), post("2025-01-03T04:30:00Z"),
    pre("2026-01-01"), pre("2026-02-29"), post("2026-99-40"),
    pre("2026-03-01", "inconsistente"), post("2026-04-01", "inconsistente"),
  ];
  const ciclos = ciclosVacacionales(consultas, []);
  assert.equal(ciclos.length, 3);
  assert.equal(ciclos[1].pre, "2024-12-31");
  assert.equal(ciclos[0].promedio, 3);
  assert.equal(ciclos[0].post, null);
});
