import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";
const { permiteOriginal, asistenciaDeConsulta, rutaConAsistencia, esFotoClinica } = await createJiti(import.meta.url).import("../../src/lib/material-informe.ts");
const nombre = "firma-presencial-asistencia-123456.pdf";
const a = { nombre, ruta: "org/persona/00000000-0000-4000-8000-000000000001-" + nombre, consulta_id:"consulta", tipo_mime:"application/pdf",
  descripcion: "Constancia de asistencia · Firma presencial · 123456" };
test("el informe solo admite un original íntegro de asistencia de la persona y consulta seleccionadas", () => {
  const tomar = (...items) => asistenciaDeConsulta(items, "org", "persona", "consulta");
  assert.equal(tomar(a), a);
  assert.equal(esFotoClinica(a), false);
  assert.equal(tomar(a,a), null);
  for (const cambio of [{consulta_id:null}, {consulta_id:"otro"}, {tipo_mime:"image/png"}, {ruta:a.ruta.replace("org/","otro/")},
    {ruta:a.ruta.replace("persona","persona2")},{ruta:a.ruta.replace("persona/","persona/../")},{descripcion:null},
    {descripcion: a.descripcion.replace("123","456")},{nombre:nombre.replace("asistencia","consentimiento")},{nombre:nombre+"x"}])
    assert.equal(tomar({...a,...cambio}), null);
});
test("la copia con constancia no se mezcla con la vista para firmar, una versión histórica o la copia de empresa", () => {
  const ruta = new URL(rutaConAsistencia("atencion"), "https://example.invalid");
  const params = Object.fromEntries(ruta.searchParams);
  assert.ok(permiteOriginal("informe",params));
  for(const k of ["version","copia","firmar","borrador","sin","rev","dx","items"])
    assert.equal(permiteOriginal("informe",{...params,[k]:"1"}),false);
  for (const tipo of ["constancia","atencion","informe-trabajador","recipe"]) assert.equal(permiteOriginal(tipo,params),false);
  assert.equal(permiteOriginal("informe",{...params,clinica:"0"}),false);
  assert.equal(permiteOriginal("informe",{...params,asistencia:["original","original"]}),false);
});
