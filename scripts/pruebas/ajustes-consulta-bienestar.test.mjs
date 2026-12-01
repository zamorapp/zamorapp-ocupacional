import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const raiz = fileURLToPath(new URL("../../src/", import.meta.url));
const jiti = createJiti(import.meta.url, { alias: { "@/": raiz } });
const { buscarDiagnosticos } = await jiti.import("../../src/lib/movil/datos.ts");
const { resumenAntecedentes } = await jiti.import("../../src/lib/consultas-tipos.ts");
const { TEMAS, temasBienestar } = await jiti.import("../../src/lib/bienestar.ts");
const { areasBienestar } = await jiti.import("../../src/lib/hojas-version.ts");

test("la búsqueda móvil conserva inventario y CIE-10 con el mismo código", () => {
  const tablas = new Map([
    ["public.lista_items", new Map([
      ["propio", { org_id: "qa", lista: "diagnostico", codigo: "I87.2", nombre: "Insuficiencia venosa ficticia" }],
      ["ajeno", { org_id: "otra", lista: "diagnostico", codigo: "I87.2", nombre: "Otra organización" }],
      ["inactivo", { org_id: "qa", lista: "diagnostico", codigo: "I87.2", nombre: "Inactivo", activo: false }],
    ])],
    ["clinico.diagnosticos", new Map([
      ["previo", { cie10: "I87.2", descripcion: "Insuficiencia venosa vista antes" }],
    ])],
    ["public.cie10", new Map([
      ["I87.2", { codigo: "I87.2", descripcion: "Insuficiencia venosa (crónica)" }],
    ])],
  ]);
  const motor = { meta: { equipo: { org_id: "qa" } }, tabla: (nombre) => tablas.get(nombre) };
  for (const q of ["venosa insuficiencia", "i872", "I87.2"]) {
    const r = buscarDiagnosticos(motor, q, 1);
    assert.deepEqual(r.map((d) => d.fuente), ["Mis diagnósticos", "Más usados", "CIE-10"]);
    assert.match(r[0].descripcion, /ficticia/);
  }
});

test("el resumen clínico conserva hospitalizaciones y antecedentes personales libres", () => {
  const resumen = resumenAntecedentes([
    { id: "hospitalizaciones", nombre: "Hospitalizaciones", grupo: "personal", observacion: "Ingreso ficticio en 2024" },
    { id: "otro-prueba", nombre: "Otro antecedente registrado", grupo: "personal", observacion: "" },
    { id: "otro-vacio", nombre: "", grupo: "personal", observacion: "" },
  ]);
  assert.equal(resumen.personales, "Hospitalizaciones: Ingreso ficticio en 2024; Otro antecedente registrado");
});

test("las fichas nuevas están disponibles para seleccionar individualmente", () => {
  const areas = areasBienestar();
  const evaluaciones = areas.find((a) => a.titulo === "Evaluaciones ocupacionales")?.claves;
  assert.equal(evaluaciones?.length, 7);
  const cuadros = ["venas", "esguince-tobillo-derecho", "esguince-tobillo-izquierdo", "crioterapia-trauma"];
  for (const clave of [...cuadros, ...evaluaciones]) assert.deepEqual(temasBienestar(clave), [clave]);
  const frio = TEMAS.find((t) => t.clave === "crioterapia-trauma");
  assert.equal(frio?.ejercicios?.length, 3);
  assert.ok(frio?.grupos.some((g) => g.alarma));
});
