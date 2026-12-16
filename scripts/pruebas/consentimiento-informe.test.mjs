import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const { camposCompletos, destinoConsentimiento, consentimientoExamen, examenDeDocumento } =
  await createJiti(import.meta.url).import("../../src/lib/consentimiento-informe.ts");
const { decisionValida, rotuloDecision, MAX_RESULTADOS } =
  await createJiti(import.meta.url).import("../../src/lib/resultados-firma.ts");

test("Solo resultados escritos, con decisión explícita y sin presuponer un sí", () => {
  const texto = "Texto de prueba";
  for (const autoriza of [false, true]) assert.ok(decisionValida({texto, autoriza}));
  for (const autoriza of [null, undefined, 1, "sí", "false"]) assert.equal(decisionValida({texto, autoriza}), false);
  for (const t of ["", "    ", " . ", "\u200b", "texto\u202e", "texto\n", "a".repeat(MAX_RESULTADOS + 1)]) {
    assert.equal(decisionValida({ texto: t, autoriza: true }), false);
  }
  assert.match(rotuloDecision(), /Pendiente/);
  assert.match(rotuloDecision(false), /No autorizo/);
  assert.match(rotuloDecision(true), /únicamente/);
});

test("El texto de lectura toma la evaluación y el profesional de la ficha sin exigir cuatro respuestas", () => {
  const d = { medicoDatos: { nombre_completo: "Profesional ficticio", cedula: "DEMO", mpps: "PRUEBA" },
    motivo: { nombre: "Prevacacional" }, empresa: { razon_social: "Empresa ficticia" } };
  const examen = examenDeDocumento(d);
  const plantilla = consentimientoExamen(examen);
  assert.ok(camposCompletos(plantilla));
  assert.match(plantilla[0], /Prevacacional.*Profesional ficticio.*DEMO.*PRUEBA.*riesgos de mi trabajo/);
  assert.match(plantilla[3], /no incluye.*terceros/);
  assert.ok(camposCompletos(consentimientoExamen(examen, "Observación opcional")));
  assert.equal(camposCompletos(consentimientoExamen(examen, "\u202e")), false);
  assert.equal(camposCompletos(consentimientoExamen({ ...examen, profesional: "" })), false);
  assert.doesNotMatch(consentimientoExamen(examenDeDocumento({ ...d, empresa: { es_particular: true } }))[0], /trabajo/);
});

test("El motor de impresión rechaza texto incompleto, oculto o desbordado", () => {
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
