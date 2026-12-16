import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";

// Banco local sin credenciales. Se usa la misma proyección de columnas y el
// mismo patrón que se entregan a PostgREST, con filas ficticias de dos empresas.
const sesion = { orgId: "org", titularAdministrativo: true, rol: "gerente_medico", clinico: true };
let actual = sesion;
let tablas, fallo, idsConsultados;
const cliente = {
  from(tabla) {
    let filas = tablas[tabla];
    assert.ok(filas);
    return {
      select(columnas) {
        if (tabla === "consultas") assert.equal(columnas, "id");
        return this;
      },
      eq(k, v) { filas = filas.filter(f => f[k] === v); return this; },
      in(k, vv) {
        assert.ok(vv.length <= 100);
        idsConsultados.push(...vv);
        filas = filas.filter(f => vv.includes(f[k]));
        return this;
      },
      order() { return this; },
      filter(k, op, patron) {
        assert.equal(k, "observacion_privada");
        assert.equal(op, "match");
        const re = new RegExp(patron);
        filas = filas.filter(f => re.test(f[k])).map(f => ({ id: f.id }));
        return this;
      },
      then(resolve) { resolve(tabla === fallo ? { error: true } : { data: filas }); },
    };
  },
};
const modulos = new Map([
  ["server-only", {}], ["@/lib/config", { supabaseConfigurado: true }],
  ["@/lib/supabase/server", { crearClienteServidor: async () => cliente }],
  ["@/lib/sesion", { obtenerSesion: async () => actual }],
  ["@/lib/fecha", {}], ["@/lib/tasa-bcv", {}],
]);
for (const nombre of ["sesion-roles", "procedimientos-consulta", "facturacion-tipos", "facturacion", "honorarios-cura"]) {
  const codigo = readFileSync(new URL("../../src/lib/" + nombre + ".ts", import.meta.url), "utf8");
  const js = ts.transpileModule(codigo, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const salida = {};
  Function("exports", "require", js)(salida, k => { assert.ok(modulos.has(k), k); return modulos.get(k); });
  modulos.set("@/lib/" + nombre, salida);
}

const { guardarProcedimientos, PROCEDIMIENTOS_CONSULTA } = modulos.get("@/lib/procedimientos-consulta");
const { renglonAtencion, totales } = modulos.get("@/lib/facturacion-tipos");
const { prepararCobro, conTarifaCura } = modulos.get("@/lib/honorarios-cura");
const a = { id: "c", estado: "cerrada", fecha: "2026-03-01", paciente: "Persona de prueba", cedula: "X", motivoCodigo: "CMG",
  motivo: "Consulta médica general", precioExternoUsd: null, aptitud: "privado", cobroId: null };
const cura = guardarProcedimientos("privado", ["Vendaje", "Cura", "Cura"]);
const fila = (id, observacion_privada) => ({ org_id: "org", empresa_id: "A", id, observacion_privada });
const base = { org_id: "org", id: "normal", nombre: "Consulta", categoria: "consulta", motivos: "CMG", activo: true, precio_usd: 18.21 };
const suplemento = { ...base, id: "extra", nombre: "Curación", codigo: "PROC-CURA", precio_usd: 12.13, motivos: null };
const pactado = (servicio_id, precio_usd) => ({ org_id: "org", empresa_id: "A", servicio_id, precio_usd });
function reiniciar() {
  tablas = { consultas: [fila("c", cura)], servicios: [base, suplemento], precios_empresa: [] };
  actual = sesion;
  idsConsultados = [];
  fallo = null;
}

test("una sola línea por visita, detalle y monto editable sin divulgar notas ni aptitud", async () => {
  reiniciar();
  const { filas } = await prepararCobro("A", [a]);
  assert.equal(filas.length, 1);
  assert.equal(JSON.stringify(filas).includes("privado"), false);
  assert.equal(filas[0].cura.totalUsd, 30.34);
  const items = filas.map(f => renglonAtencion(f, null, f.cura.totalUsd, true));
  assert.deepEqual(items, [{ servicioId: null, consultaId: "c", descripcion: "Cura y consulta",
    detalle: "Persona de prueba · X · 01/03/2026", cantidad: 1, precioUsd: 30.34 }]);
  assert.equal(totales({ items, ivaPct: 0, igtfPct: 0, tasaBcv: null }).total, 30.34);
  assert.equal(renglonAtencion(filas[0], null, 19, true).precioUsd, 19);
  assert.equal(renglonAtencion(filas[0], base, 12, false).descripcion, "Consulta");
});

test("respeta precio pactado incluso en cero, org, empresa y tarifa desactivada", async () => {
  reiniciar();
  tablas.servicios.unshift({ ...suplemento, org_id: "otra", precio_usd: 999 });
  tablas.precios_empresa = [pactado("extra", 1.17), pactado("normal", 0),
    { ...pactado("extra", 888), empresa_id: "B" }, { ...pactado("extra", 999), org_id: "otra" }];
  assert.equal((await prepararCobro("A", [a])).filas[0].cura.totalUsd, 1.17);
  tablas.precios_empresa = [pactado("extra", 0)];
  assert.equal((await prepararCobro("A", [a])).filas[0].cura.totalUsd, base.precio_usd);
  tablas.servicios = [base, { ...suplemento, activo: false }];
  assert.equal((await prepararCobro("A", [a])).filas[0].cura, null);
  tablas.servicios = [{ ...base, activo: false }];
  assert.equal((await prepararCobro("A", [a])).filas[0].cura, null);
});

test("el baremo inicial para una consulta general sin tarifa se puede reemplazar sin duplicarlo", async () => {
  reiniciar();
  tablas.servicios = [];
  const [inicial] = conTarifaCura([]);
  assert.ok(inicial.precioUsd > 0);
  assert.equal(conTarifaCura([inicial]).length, 1);
  const { filas } = await prepararCobro("A", [a]);
  assert.equal(filas[0].cura.totalUsd, filas[0].cura.consultaUsd + inicial.precioUsd);
  assert.equal(tablas.servicios.length, 0);
});

test("solo la marca exacta en la última línea suma una cura en todas las combinaciones y lotes", async () => {
  reiniciar();
  const fichas = [];
  const esperados = [];
  tablas.consultas = [];
  for (const texto of ["", "Nota privada"]) {
    for (let n = 0; n < 64; n++) {
      const lista = PROCEDIMIENTOS_CONSULTA.filter((_, i) => n & (1 << i));
      const id = String(fichas.length);
      fichas.push({ ...a, id });
      tablas.consultas.push(fila(id, guardarProcedimientos(texto, lista)));
      if (lista.includes("Cura")) esperados.push(id);
    }
  }
  for (const texto of ["Cura", "Nota previa con Cura", cura + " extra", cura + "\nSeguimiento", "Prefijo " + guardarProcedimientos("", ["Cura"])]) {
    const id = String(fichas.length);
    fichas.push({ ...a, id });
    tablas.consultas.push(fila(id, texto));
  }
  const { filas } = await prepararCobro("A", fichas);
  assert.deepEqual(filas.filter(x => x.cura).map(x => x.id), esperados);
});

test("omite cobradas y borradores sin consultar su historial y conserva evaluaciones y externas", async () => {
  reiniciar();
  tablas.servicios.push({ ...base, id: "ev", categoria: "evaluacion", motivos: "PRE" });
  const { filas } = await prepararCobro("A", [{ ...a, id: "previa", cobroId: "ya" }, { ...a, id: "b", estado: "borrador" },
    { ...a, id: "ext", precioExternoUsd: 16 }, { ...a, motivoCodigo: "PRE", motivo: "Preempleo" }]);
  assert.deepEqual(idsConsultados, ["c"]);
  assert.equal(filas.length, 2);
  assert.equal(filas.some(x => x.cura), false);
  assert.equal(renglonAtencion(filas[0], null, 19, true).precioUsd, 16);
  assert.equal((await prepararCobro("B", [a])).filas[0].cura, null);
  tablas.consultas[0].org_id = "otra";
  assert.equal((await prepararCobro("A", [a])).filas[0].cura, null);
});

test("revocación y fallos no generan sumas engañosas", async () => {
  reiniciar();
  for (const cambio of [{ titularAdministrativo: false }, { rol: "enfermeria" }, { orgId: null }, { demo: true }]) {
    actual = { ...sesion, ...cambio };
    await assert.rejects(prepararCobro("A", [a]), /honorarios/);
  }
  actual = { ...sesion, clinico: false };
  assert.equal((await prepararCobro("A", [a])).filas[0].cura, null);
  assert.deepEqual(idsConsultados, []);
  actual = sesion;
  for (fallo of ["consultas", "servicios", "precios_empresa"]) {
    await assert.rejects(prepararCobro("A", [a]), /comprobar/);
  }
});
