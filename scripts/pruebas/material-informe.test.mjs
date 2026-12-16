import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

test("La reimpresión busca el original exacto de la consulta y revisión y conserva el alcance firmado", async () => {
  const { alcanceEjemplar } = await createJiti(import.meta.url).import("../../src/lib/material-informe.ts");
  const alcance = "Informe médico · Constancia de atención médica · Historia clínica de esta atención";
  const nombre = "ejemplar-informe-caso-r2-1234567890abcdef.pdf";
  const base = "Informe médico · Ejemplar firmado por el trabajador · Revisión 2";
  const original = { consulta_id: null, tipo_mime: "application/pdf", nombre, descripcion: base + " · " + alcance };
  assert.equal(alcanceEjemplar(original, "caso", 2), alcance);
  assert.equal(alcanceEjemplar(original, "otro", 2), null);
  assert.equal(alcanceEjemplar(original, "caso", 1), null);
  for (const cambios of [{ consulta_id: "otra" }, { tipo_mime: "image/png" }, { descripcion: base },
    { nombre: "ejemplar-informe-caso-r20-1234567890abcdef.pdf" }, { nombre: nombre + ".png" }]) {
    assert.equal(alcanceEjemplar({ ...original, ...cambios }, "caso", 2), null);
  }
  assert.equal(alcanceEjemplar({ ...original, nombre: "ejemplar-informe-caso-r2-123456.pdf", descripcion: base }, "caso", 2), "Informe médico");
});

const { clasificarMaterial, esActaPrivada } = await createJiti(import.meta.url).import("../../src/lib/material-informe.ts");

const foto = { consulta_id: "consulta-a", nombre: "foto.jpg", tipo_mime: "image/jpeg" };
const bloque = { ...foto, nombre: "firma-presencial-consentimiento-000000.png", tipo_mime: "image/png",
  descripcion: "Consentimiento informado · Firma presencial · 000000 · consulta-a" };
const ejemplar = { ...foto, nombre: "ejemplar-informe-r2-000000.pdf", tipo_mime: "application/pdf",
  descripcion: "Informe médico · Ejemplar firmado por el trabajador · Revisión 2" };

test("el informe usa solo fotos y consentimiento de su consulta y ejemplares de su revisión", () => {
  const seleccion = clasificarMaterial([foto, bloque, ejemplar, { ...foto, consulta_id: null },
    { ...foto, consulta_id: "consulta-b" }, { ...bloque, consulta_id: "consulta-b" },
    { ...ejemplar, nombre: "ejemplar-constancia-r2-000000.pdf" }, { ...foto, nombre: "firma-presencial-asistencia-000000.png" }],
    "consulta-a", 2);
  assert.deepEqual(seleccion.fotos, [foto]);
  assert.equal(seleccion.bloque, bloque);
  assert.deepEqual(seleccion.ejemplares, [ejemplar]);
  assert.equal(seleccion.ambiguo, false);
  assert.deepEqual(clasificarMaterial([ejemplar], "consulta-a", 1).ejemplares, []);
});

test("el acta antigua queda en su archivo, sin tratarla como foto ni como firma del informe", () => {
  const anterior = { ...bloque, nombre: "firma-presencial-consentimiento-000000.pdf", tipo_mime: "application/pdf" };
  const seleccion = clasificarMaterial([anterior], "consulta-a", 1);
  assert.equal(seleccion.anteriores, true);
  assert.equal(seleccion.bloque, undefined);
  assert.deepEqual(seleccion.fotos, []);
  assert.ok([anterior, ejemplar, bloque].every(a => esActaPrivada(a.nombre)));
  assert.equal(esActaPrivada("estudio.pdf"), false);
  assert.equal(clasificarMaterial([anterior, bloque], "consulta-a", 2).ambiguo, true);
  assert.equal(clasificarMaterial([{ ...bloque, descripcion: null }], "consulta-a", 2).ambiguo, true);
});

const { esRevaloracion, validarPies, fotosEnOrden } = await createJiti(import.meta.url).import("../../src/lib/material-informe.ts");
const { tieneTratamiento, faltantesMedicinas } = await createJiti(import.meta.url).import("../../src/lib/recipe.ts");

test("identifica revaloración ocupacional y de consulta incluso sin tilde", () => {
  for (const nombre of ["Revaloración de consulta", "REVALORACION OCUPACIONAL", "Re-evaluación clínica"]) {
    assert.ok(esRevaloracion({ nombre }));
  }
  assert.ok(esRevaloracion({ codigo: " rvo " }));
  assert.equal(esRevaloracion({ nombre: "Consulta general", codigo: "CMO" }), false);
  assert.equal(esRevaloracion(null), false);
});

const id = n => "00000000-0000-4000-8000-00000000000" + n;
test("solo las fotos elegidas del catálogo autorizado y por fecha y hora, sin modificar los originales", () => {
  const fotos = [
    { id: id(1), fecha: "2026-12-14", hora: "10:40", nota: "Original", actual: true },
    { id: id(2), fecha: "2026-12-01", hora: "12:40" },
    { id: id(3), fecha: "2026-12-14", hora: "09:00" },
    { id: id(4), fecha: "2026-11-20", hora: "09:00" },
  ];
  const vista = fotosEnOrden(fotos, [1, 3, 2, 9].map(n => ({ id: id(n), nota: " " + n + " " })));
  assert.deepEqual(vista.map(f => f.nota), ["2", "3", "1"]);
  assert.equal(fotos[0].nota, "Original");
  assert.deepEqual(fotosEnOrden(fotos, []), []);
});

test("limita las notas y rechaza fichas de foto duplicadas o con identificador inválido", () => {
  const pie = { id: id(1), nota: "a".repeat(120) };
  assert.equal(validarPies([pie]), true);
  assert.equal(validarPies([pie, pie]), false);
  assert.equal(validarPies([{ ...pie, nota: pie.nota + "x" }]), false);
  assert.equal(validarPies([{ ...pie, id: "-".repeat(36) }]), false);
  assert.equal(validarPies([null]), false);
});

test("se puede enviar solo indicaciones sin aceptar medicinas incompletas o un plan vacío", () => {
  const vacio = { tratamiento: [{ medicina: " " }], indicaciones: "   " };
  assert.equal(tieneTratamiento(vacio), false);
  assert.equal(tieneTratamiento({ tratamiento: [], indicaciones: "Texto de prueba" }), true);
  assert.equal(tieneTratamiento({ tratamiento: null, indicaciones: null }), false);
  const tratamiento = [{ medicina: "Prueba" }];
  assert.equal(tieneTratamiento({ tratamiento, indicaciones: "" }), true);
  assert.equal(faltantesMedicinas(tratamiento).length, 1);
  assert.equal(faltantesMedicinas(vacio.tratamiento).length, 0);
});
