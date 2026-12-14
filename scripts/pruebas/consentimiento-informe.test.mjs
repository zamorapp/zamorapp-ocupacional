import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const { camposCompletos, destinoConsentimiento } =
  await createJiti(import.meta.url).import("../../src/lib/consentimiento-informe.ts");

test("Para firmar el consentimiento al pie se requieren las cuatro explicaciones del profesional", () => {
  const ejemplo = ["Finalidad", "Beneficios y riesgos", "Alternativas", "Destinatarios"];
  assert.ok(camposCompletos(ejemplo));
  for (const rechazo of [null, [], Array(4), Array(4).fill("\u200B".repeat(4)), Array(4).fill("...."), ejemplo.slice(1), [...ejemplo, "otro"], ["   ", ...ejemplo.slice(1)],
    ["Texto\nOculto", ...ejemplo.slice(1)], ["Texto\u202e", ...ejemplo.slice(1)], Array(4).fill("x".repeat(241))]) {
    assert.equal(camposCompletos(rechazo), false);
  }
});

test("El texto del consentimiento solo se reconstruye en el informe clínico vigente", () => {
  const url = "/imprimir/informe/00000000-0000-4000-8000-000000000001";
  assert.ok(destinoConsentimiento(url + "?impreso=2026-12-14&clinica=1"));
  for (const ruta of [url, url + "?clinica=0", url.replace("informe", "constancia") + "?clinica=1",
    url.replace("informe", "informe-trabajador") + "?clinica=1", url + "?clinica=1&version=1", url + "?borrador=1&clinica=1"]) {
    assert.equal(destinoConsentimiento(ruta), false);
  }
});

test("Nunca se usa como foto o firma nueva un acta previa de la misma consulta", async () => {
  const { clasificarMaterial } = await createJiti(import.meta.url).import("../../src/lib/material-informe.ts");
  const a = { consulta_id: "muestra", nombre: "firma-presencial-consentimiento-000001.png",
    descripcion: "Consentimiento informado · Firma presencial · 000001 · muestra", tipo_mime: "image/png" };
  const clasificar = (...actas) => clasificarMaterial(actas, "muestra", 2);
  assert.equal(clasificar(a).bloque, a);
  assert.equal(clasificar(a).fotos.length, 0);
  assert.equal(clasificar(a, a).ambiguo, true);
  const dudosa = clasificar({ ...a, nombre: "  " + a.nombre.toUpperCase() });
  assert.equal(dudosa.ambiguo, true);
  assert.equal(dudosa.fotos.length, 0);
  assert.equal(clasificar({ ...a, tipo_mime: "application/pdf", nombre: a.nombre.replace(".png", ".pdf") }).anteriores, true);
  assert.equal(clasificar({ ...a, consulta_id: "otra" }).bloque, undefined);
});
