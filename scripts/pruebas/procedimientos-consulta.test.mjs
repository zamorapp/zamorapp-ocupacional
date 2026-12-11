import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";
const { PROCEDIMIENTOS_CONSULTA: todos, leerProcedimientos: leer, guardarProcedimientos: guardar } =
  await createJiti(import.meta.url).import("../../src/lib/procedimientos-consulta.ts");

test("cada selección se recupera al reabrir y se puede retirar sin cambiar el texto libre", () => {
  assert.equal(todos.length, 6);
  for (let n = 0; n < 64; n++) {
    const seleccion = todos.filter((_, i) => n & (1 << i));
    for (const nota of ["", "Nota anterior", "  Primera línea\r\nSegunda línea.\n", "Vendaje previo."]) {
      const guardada = guardar(nota, [...seleccion].reverse());
      const vuelta = leer(JSON.parse(JSON.stringify({ observacion_privada: guardada })).observacion_privada);
      assert.deepEqual(vuelta, { nota, seleccion });
      assert.equal(guardar(vuelta.nota, []), nota);
      assert.equal(guardar(vuelta.nota, vuelta.seleccion), guardada);
    }
  }
});

test("conserva el texto no reconocido y evita repetir procedimientos", () => {
  for (const nota of ["Cura", "Procedimientos realizados en consulta: Vendaje manual", "Procedimientos realizados en consulta: Cura\nSeguimiento", "Dolor · Vendaje"]) {
    assert.deepEqual(leer(nota), { nota, seleccion: [] });
    assert.deepEqual(leer(guardar(nota, ["Cura", "Cura"])), { nota, seleccion: ["Cura"] });
  }
});
