import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" },
  alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const material = await jiti.import("../../src/lib/material-informe.ts");
const { CierreFirma } = await jiti.import("../../src/components/firma/cierre.tsx");
const { OriginalesClinicos } = await jiti.import("../../src/app/imprimir/material-consulta.tsx");

const medico = { orgId: "equipo", usuarioId: "autor", rol: "medico", clinico: true, demo: false };
const consulta = { medicoId: "autor", trabajador: { id: "persona" },
  datos: { id: "caso", revision: 2, estado: "firmada", fecha: "2026-01-03" } };
const atencion = "Constancia de atención médica";
function pdf(id, tipo, anexos = [], antiguo = false) {
  const titulo = tipo === "atencion" ? atencion : "Informe médico";
  return {
    id, ruta: "equipo/persona/" + id + ".pdf", creado_en: "2026-01-03T16:30:00Z",
    nombre: "ejemplar-" + tipo + "-caso-r2-" + (antiguo ? "123456" : "0123456789abcdef") + ".pdf",
    consulta_id: null, tipo_mime: "application/pdf",
    descripcion: titulo + " · Ejemplar firmado por el trabajador · Revisión 2" +
      (antiguo ? "" : " · " + [titulo, ...anexos].join(" · ")),
  };
}
const individual = pdf("individual", "atencion");
const conjunto = pdf("conjunto", "informe", [atencion, "Historia clínica de esta atención"]);
const historia = pdf("historia", "informe", ["Historia clínica de esta atención"]);
const aptitud = pdf("aptitud", "informe", ["Constancia de aptitud"]);
const anterior = pdf("anterior", "informe", [], true);

test("Cada copia conserva su tipo, revisión y alcance exactos, también en el formato anterior", () => {
  const mostrar = a => material.originalPara(a, "caso", 2, "atencion");
  assert.deepEqual(mostrar(individual), { tipo: "atencion", alcance: atencion });
  assert.deepEqual(mostrar(pdf("antigua", "atencion", [], true)), mostrar(individual));
  assert.equal(mostrar(conjunto).tipo, "informe");
  assert.equal(material.originalPara(individual, "caso", 2, "informe"), null);
  for (const a of [historia, aptitud, anterior, pdf("sin", "informe"), pdf("otro", "informe", [atencion + " incompleta"]),
    pdf("falso", "atencion", ["Informe médico"]), pdf("doble", "informe", [atencion, atencion]),
    { ...individual, descripcion: conjunto.descripcion }, { ...conjunto, descripcion: individual.descripcion },
    { ...individual, nombre: individual.nombre.replace("r2-", "r20-") },
    { ...individual, nombre: individual.nombre.replace("caso", "otro") },
    { ...individual, consulta_id: "caso" }, { ...individual, tipo_mime: "image/png" }]) {
    assert.equal(mostrar(a), null, a.id);
  }
});

// Se ejecuta el selector de servidor contra adjuntos simulados. Comprobar qué
// rutas se firman evita que un filtro solo visual mande enlaces innecesarios.
function cargar(nombre, dependencias = {}) {
  const codigo = readFileSync(new URL("../../src/lib/" + nombre + ".ts", import.meta.url), "utf8");
  const js = ts.transpileModule(codigo, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const modulo = {};
  Function("exports", "require", js.outputText)(modulo, k => dependencias[k] ?? {});
  return modulo;
}
const firmantes = cargar("registro-documentos-servidor");
function simular(filas) {
  const firmadas = [];
  const filtros = {};
  const sb = {
    from(tabla) {
      assert.equal(tabla, "adjuntos");
      return {
        select() { return this; }, order() { return this; },
        eq(k, v) { filtros[k] = v; return this; }, is(k, v) { return this.eq(k, v); },
        or(regla) {
          assert.match(regla, /ejemplar-atencion-/);
          assert.match(regla, /ejemplar-informe-/);
          return { data: filas };
        },
        like(k, v) { assert.equal(k, "nombre"); assert.match(v, /ejemplar-informe-/); return { data: filas }; },
      };
    },
    storage: { from(bucket) {
      assert.equal(bucket, "adjuntos");
      return { createSignedUrls(rutas) {
        firmadas.push(...rutas);
        return { data: rutas.map(path => ({ path, signedUrl: "https://prueba.invalid/" + path })) };
      } };
    } },
  };
  const { originalesDeHistoria } = cargar("material-informe-servidor", {
    "@/lib/registro-documentos-servidor": firmantes, "@/lib/supabase/server": { crearClienteServidor: async () => sb },
    "./material-informe": material,
  });
  return { originalesDeHistoria, firmadas, filtros };
}

test("La constancia prioriza su PDF individual y solo enlaza conjuntos que la incluyen. La historia conserva sus informes", async () => {
  const filas = [conjunto, aptitud, historia, anterior, individual, { ...conjunto, ruta: "otro/persona/a.pdf" },
    { ...individual, ruta: "equipo/otra/a.pdf" }];
  const { originalesDeHistoria, firmadas, filtros } = simular(filas);
  const originales = await originalesDeHistoria(medico, "persona", [consulta], "atencion");
  assert.deepEqual(filtros, { org_id: "equipo", trabajador_id: "persona", tipo_mime: "application/pdf", consulta_id: null });
  assert.deepEqual(firmadas, [individual.ruta, conjunto.ruta]);
  assert.deepEqual(originales.map(o => o.id), ["individual", "conjunto"]);
  const vista = renderToStaticMarkup(createElement(OriginalesClinicos, { originales, paraConstancia: true }));
  assert.match(vista, /Constancia individual/);
  assert.match(vista, /Conjunto clínico con informe/);
  assert.match(vista, /puede contener diagnóstico/);
  const informes = await originalesDeHistoria(medico, "persona", [consulta]);
  assert.deepEqual(informes.map(o => o.id), ["conjunto", "aptitud", "historia", "anterior"]);
  const cierre = renderToStaticMarkup(createElement(CierreFirma, {
    org: "equipo", trabajador: "persona", consulta: "caso", revision: 2, estado: "firmada",
    archivos: [individual], continuar() {}, ocupado: false,
  }));
  assert.match(cierre, /Abrir Constancia de atención médica \(individual\)/);
  assert.doesNotMatch(cierre, /Revisar para una nueva firma/);
});

test("Sin permiso, otro autor, otro trabajador o revisión distinta no se emiten enlaces", async () => {
  const { originalesDeHistoria, firmadas } = simular([individual, conjunto]);
  for (const cambio of [{ demo: true }, { rol: "enfermeria" }, { rol: "gerente_empresa" }, { clinico: false },
    { orgId: null }, { usuarioId: "otra" }]) {
    assert.deepEqual(await originalesDeHistoria({ ...medico, ...cambio }, "persona", [consulta], "atencion"), []);
  }
  for (const cambio of [{ firmadaEnSame: true }, { trabajador: { id: "otro" } },
    { datos: { ...consulta.datos, revision: 3 } }, { datos: { ...consulta.datos, estado: "borrador" } }]) {
    assert.deepEqual(await originalesDeHistoria(medico, "persona", [{ ...consulta, ...cambio }], "atencion"), []);
  }
  assert.deepEqual(firmadas, []);
});
