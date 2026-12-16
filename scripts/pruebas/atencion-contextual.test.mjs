import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const cargar = createJiti(import.meta.url);
const { codigoEvaluacion, rotuloAptitud } = await cargar.import("../../src/lib/aptitud-contexto.ts");
const { notaConRetorno, retornoPropuesto } = await cargar.import("../../src/lib/retorno-vacacional.ts");
const { direccionTeclado, destinoInterno } = await cargar.import("../../src/lib/atajos-navegacion.ts");

test("la conclusión respeta el juicio médico y el objetivo en cada evaluación", () => {
  for (const [codigo, nombre, frase] of [
    ["PRE", "Pre-empleo", "cargo propuesto"], ["PREV", "Evaluación médica pre-vacacional", "disfrute de sus vacaciones"],
    ["POSV", "Post vacacional", "reintegro laboral tras sus vacaciones"], ["EGR", "Egreso", "egreso de su puesto"],
    ["PSN", "Examen posnatal", "período postnatal"], ["PRN", "Prenatal", "período prenatal"],
    ["REI", "Reintegro post reposo", "tras el reposo"], ["PER", "Periódica", "continuar en su puesto"],
  ]) {
    assert.equal(codigoEvaluacion({ nombre }), codigo);
    for (const [clase, palabra] of [["elegible", "Elegible"], ["elegible_con_restricciones", "Apto con restricciones"], ["no_elegible", "No elegible"]]) {
      const texto = rotuloAptitud(palabra, clase, { codigo });
      assert.ok(texto.startsWith(palabra + " para ") && texto.includes(frase), texto);
      assert.equal(rotuloAptitud(palabra, clase, { nombre }), texto);
    }
    assert.equal(rotuloAptitud("Diferido", "diferido", { codigo }), "Diferido");
    assert.equal(rotuloAptitud("Pendiente", "espera_resultados", { codigo }), "Pendiente");
  }
  assert.equal(rotuloAptitud("Elegible para el cargo propuesto", "elegible", { nombre: "Otro" }), "Elegible");
  assert.equal(rotuloAptitud("Apto", "elegible", null), "Apto");
  assert.equal(codigoEvaluacion({ nombre: "Preventivo" }), "");
});

test("el portal solo sugiere la fecha y conserva la nota, sin leer fechas libres ni controles ya vencidos", () => {
  const nota = notaConRetorno("Una nota\ncon dos líneas", "2028-02-29");
  assert.ok(nota.endsWith("Una nota\ncon dos líneas"));
  assert.equal(retornoPropuesto(nota, "2028-02-19"), "2028-02-29");
  for (const base of ["2028-02-29", "2028-03-01", ""]) assert.equal(retornoPropuesto(nota, base), "");
  assert.equal(notaConRetorno(null, null), null);
  assert.equal(retornoPropuesto(notaConRetorno(nota, null), "2028-02-10"), "");
  assert.equal(retornoPropuesto(nota.replace("29/02/2028", "29/02/2027"), "2027-01-01"), "");
  assert.equal(retornoPropuesto("Regreso el 10/12/2027", "2027-12-01"), "");
});

test("navegación en ambas direcciones sin perder la edición ni salir del sitio", () => {
  assert.equal(direccionTeclado({ key: "Backspace" }), -1);
  assert.equal(direccionTeclado({ key: "Backspace", shiftKey: true }), 1);
  assert.equal(direccionTeclado({ key: "ArrowRight", altKey: true }), 1);
  assert.equal(direccionTeclado({ key: "ArrowLeft", altKey: true }), -1);
  for (const flag of ["ctrlKey", "metaKey", "altKey", "isComposing", "repeat", "defaultPrevented"]) {
    assert.equal(direccionTeclado({ key: "Backspace", [flag]: true }), 0);
  }
  const origen = "https://prueba.invalid";
  const h = { currentEntry: { index: 1 }, entries: () => [{ url: origen + "/panel" }, {}, { url: "https://otro.invalid" }] };
  assert.equal(destinoInterno(h, -1, origen), true);
  assert.equal(destinoInterno(h, 1, origen), false);
  assert.equal(destinoInterno(undefined, 1, origen), false);
  assert.equal(destinoInterno({ ...h, currentEntry: { index: 0 } }, -1, origen), false);
});
