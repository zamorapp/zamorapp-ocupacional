import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { pasosCompresa } from "../../escritorio/pruebas/probar-ajustes-consulta.mjs";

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
  assert.deepEqual(frio.ejercicios.map(paso => paso.titulo), pasosCompresa, "La prueba de Windows debe comprobar los títulos vigentes en orden");
  assert.ok(frio?.grupos.some((g) => g.alarma));
});

test("las fichas osteomusculares conservan su clave y aparecen una vez en la zona correspondiente", () => {
  const areas = areasBienestar();
  const osteomusculares = areas.filter((a) => a.titulo.startsWith("Osteomuscular")).flatMap((a) => a.claves);
  assert.equal(new Set(osteomusculares).size, osteomusculares.length);
  for (const clave of [
    "lumbalgia", "lumbalgia-traumatica", "cuello", "hombro", "manguito-rotador",
    "esguince-muneca", "esguince-rodilla", "esguince-tobillo-derecho", "esguince-tobillo-izquierdo",
    "codo", "tendinitis-codo-medial", "tendinitis-muneca-pulgar", "tendinitis-rotuliana", "tendinitis-aquiles",
  ]) {
    assert.ok(osteomusculares.includes(clave), clave);
    assert.deepEqual(temasBienestar(clave), [clave]);
    assert.equal(areas.flatMap((a) => a.claves).filter((c) => c === clave).length, 1);
  }
  for (const clave of ["lumbalgia-traumatica", "manguito-rotador", "esguince-muneca", "esguince-rodilla"]) {
    assert.ok(TEMAS.find((t) => t.clave === clave)?.grupos.some((g) => g.alarma), clave);
  }
});
