import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const cargar = createJiti(import.meta.url);
const {
  diasHastaEvaluacion, fechaConDia, fechaDeEvaluacion, idAlertaEvaluacion,
  proximaEvaluacion, puedeProgramarEvaluacion, textoEvaluacion, tiposDeEvaluacion, tituloAlerta,
} = await cargar.import("../../src/lib/proxima-evaluacion.ts");
const { hoyCaracas } = await cargar.import("../../src/lib/fecha.ts");

const uuid = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const pre = { id: uuid(1), codigo: "PREV", nombre: "Pre vacacional" };
const post = { id: uuid(2), codigo: "POSV", nombre: "Post vacacional" };
const retorno = { id: uuid(3), codigo: "RVO", nombre: "Revaloración ocupacional" };
const otra = { id: uuid(4), codigo: null, nombre: "Control especial" };

test("el lunes de la consulta más tres días da jueves aunque en UTC ya sea martes", () => {
  const lunes = hoyCaracas("2026-12-15T03:59:59.000Z");
  assert.equal(lunes, "2026-12-14");
  assert.equal(fechaDeEvaluacion(lunes, "3"), "2026-12-17");
  assert.match(fechaConDia("2026-12-17"), /^jueves.*17.*diciembre.*2026/i);
  assert.equal(diasHastaEvaluacion(lunes, "2026-12-17"), 3);
});

test("fechas exactas, fines de semana, meses, años y el 29 de febrero", () => {
  for (const [desde, n, hasta] of [
    ["2026-12-18", 3, "2026-12-21"], ["2026-12-31", 1, "2027-01-01"],
    ["2028-02-28", 1, "2028-02-29"], ["2028-02-28", 2, "2028-03-01"],
    ["2027-02-28", 1, "2027-03-01"], ["2099-12-30", 1, "2099-12-31"],
  ]) {
    assert.equal(fechaDeEvaluacion(desde, String(n)), hasta);
    assert.equal(diasHastaEvaluacion(desde, hasta), n);
  }
});

test("días vacíos, fraccionarios y fechas anteriores o imposibles no producen programación", () => {
  for (const n of ["", " ", "0", "-1", "1.1", "1e3", "NaN", "999999999999999999"]) {
    assert.equal(fechaDeEvaluacion("2026-01-01", n), "");
  }
  assert.equal(fechaDeEvaluacion("2099-12-31", "1"), "");
  assert.equal(fechaDeEvaluacion("2026-02-31", "2"), "");
  for (const fecha of ["", "2026-03-00", "2026-02-29", "2026-01-02", "2026-01-01", "2026-13-01", "2100-01-01"]) {
    assert.equal(diasHastaEvaluacion("2026-01-02", fecha), null);
  }
});

test("el catálogo prioriza postvacacional, revaloración y prevacacional sin excluir motivos propios", () => {
  const duplicada = { ...otra, id: uuid(5), nombre: " Post-vacacional " };
  assert.deepEqual(tiposDeEvaluacion([otra, pre, duplicada, post, retorno]), [post, retorno, pre, otra]);
});

test("el informe toma solo el tipo confirmado en la organización y la fecha, nunca una nota clínica", () => {
  const texto = textoEvaluacion(retorno);
  const fecha = "2026-12-17";
  assert.equal(tituloAlerta(texto), "Próxima evaluación · Revaloración ocupacional");
  assert.deepEqual(proximaEvaluacion(texto, fecha, [retorno]), { tipo: retorno.nombre, fecha });
  assert.equal(proximaEvaluacion(texto, fecha, [{ ...retorno, id: uuid(99) }]), null);
  for (const nota of ["", "Próxima evaluación · Revaloración ocupacional", texto + " · nota", texto + "\nnota privada", "nota " + texto]) {
    assert.equal(proximaEvaluacion(nota, fecha, [retorno]), null);
  }
  assert.equal(proximaEvaluacion(texto, null, [retorno]), null);
  assert.equal(proximaEvaluacion(texto, "2026-02-29", [retorno]), null);
});

test("la misma consulta mantiene una sola clave entre reintentos y equipos hasta descartar la alerta", async () => {
  const a = await idAlertaEvaluacion(uuid(80), null);
  assert.match(a, /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(await idAlertaEvaluacion(uuid(80), null), a);
  assert.notEqual(await idAlertaEvaluacion(uuid(81), null), a);
  assert.notEqual(await idAlertaEvaluacion(uuid(80), a), a);
});

test("solo el equipo médico habilitado programa, nunca los portales, recepción ni la demo", () => {
  const s = { demo: false, clinico: true, rol: "medico" };
  assert.equal(puedeProgramarEvaluacion(s), true);
  assert.equal(puedeProgramarEvaluacion({ ...s, clinico: false }), false);
  assert.equal(puedeProgramarEvaluacion({ ...s, demo: true }), false);
  for (const rol of [null, "enfermeria", "recepcion", "trabajador", "supervisor", "gerente_empresa", "coordinador_sst"]) {
    assert.equal(puedeProgramarEvaluacion({ ...s, rol }), false);
  }
});
