import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { TIPOS_SOLICITUD_SEGURIDAD } = await jiti.import("../../src/lib/colaboracion.ts");
const { PREVACACIONAL_SEGURIDAD: tipo, maximoDetalleSeguridad, solicitudSeguridad } =
  await jiti.import("../../src/lib/colaboracion-vacaciones.ts");
const hoy = "2027-12-30";
const pre = "2027-12-31";
const post = "2028-01-10";
const detalle = "Personal del turno de prueba";

test("Seguridad por proyecto propone las fechas en una única solicitud administrativa", () => {
  assert.deepEqual(solicitudSeguridad(tipo, detalle, pre, post, hoy), {
    tipo: "Evaluación médica",
    detalle: "Evaluación prevacacional propuesta para el 31/12/2027.\nEvaluación postvacacional propuesta para el 10/01/2028.\n" + detalle,
  });
  assert.deepEqual(solicitudSeguridad(tipo, detalle, pre, "", hoy), {
    tipo: "Evaluación médica", detalle: "Evaluación prevacacional propuesta para el 31/12/2027.\n" + detalle,
  });
  assert.ok(solicitudSeguridad(tipo, detalle, "2028-02-28", "2028-02-29", hoy));
});

test("rechaza fechas anteriores, inexistentes, iguales o añadidas a otro tipo", () => {
  for (const [inicio, fin] of [["", post], [hoy, post], ["2027-12-29", post], [pre, pre],
    [pre, hoy], [pre, "2028-02-31"], [pre, "sin fecha"], [pre, "2100-01-01"]]) {
    assert.equal(solicitudSeguridad(tipo, detalle, inicio, fin, hoy), null);
  }
  assert.equal(solicitudSeguridad("Otra cosa", detalle, "", "", hoy), null);
  for (const opcion of TIPOS_SOLICITUD_SEGURIDAD) {
    assert.equal(solicitudSeguridad(opcion, detalle, pre, post, hoy), null);
    assert.deepEqual(solicitudSeguridad(opcion, detalle, "", "", hoy), { tipo: opcion, detalle });
  }
});

test("el texto con fechas respeta el límite de la RPC y el detalle continúa siendo obligatorio", () => {
  const max = maximoDetalleSeguridad(true);
  assert.equal(maximoDetalleSeguridad(false), 1600);
  assert.equal(solicitudSeguridad(tipo, "x".repeat(max), pre, post, hoy).detalle.length, 1600);
  for (const texto of ["", "   a ", "x".repeat(max + 1)]) {
    assert.equal(solicitudSeguridad(tipo, texto, pre, post, hoy), null);
  }
});
