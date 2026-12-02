import assert from "node:assert/strict";
import test from "node:test";
import { Respaldo } from "../puerta/respaldo.mjs";

test("un fallo del respaldo externo no repite el volcado en cada sincronización", () => {
  let ahora = Date.parse("2026-12-02T10:00:00Z");
  const estado = { d: {} };
  const respaldo = new Respaldo({ estado, nube: { reloj: { ahora: () => ahora } } });
  assert.equal(respaldo.vencido(), true);
  estado.d.respaldo.ultimo = { fecha: new Date(ahora).toISOString(), ok: false };
  ahora += 30_000;
  assert.equal(respaldo.vencido(), false);
  ahora += 24 * 3600e3 - 30_000;
  assert.equal(respaldo.vencido(), true);
});
