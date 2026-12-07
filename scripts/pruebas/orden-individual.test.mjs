import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { celularOrden, horarioOrden, mensajeOrden } = await jiti.import("../../src/lib/orden-individual.ts");
const base = { numero: 72, fecha: "2026-12-08", hora: "14:30:00", confirmada: false, propuesta: false };

test("la hora solicitada no se comunica como definitiva", () => {
  const texto = mensajeOrden(base, "https://example.invalid/");
  assert.match(texto, /OE-00072.*pendiente/);
  assert.match(texto, /08\/12\/2026 · 2:30 p\. m\./);
  assert.doesNotMatch(texto, /Cita confirmada|reenvíe/);
  assert.match(horarioOrden({ ...base, propuesta: true }).estado, /Cambio de horario pendiente/);
  assert.equal(horarioOrden({ ...base, hora: null }).hora, "Hora por definir");
});

test("el reenvío identifica al destinatario y comunica la hora confirmada", () => {
  const texto = mensajeOrden({ ...base, confirmada: true }, "https://example.invalid/", "Persona de prueba");
  assert.match(texto, /reenvíe.*Persona de prueba/);
  assert.match(texto, /Cita confirmada/);
  assert.ok(texto.endsWith("https://example.invalid/"));
});

test("números individuales para WhatsApp", () => {
  assert.equal(celularOrden("0414-1234567"), "584141234567");
  assert.equal(celularOrden("+58 424 1234567"), "584241234567");
  for (const valor of ["", "0414", "04141234567/04241234567", "04141234567x", "02121234567"]) assert.equal(celularOrden(valor), null);
});
