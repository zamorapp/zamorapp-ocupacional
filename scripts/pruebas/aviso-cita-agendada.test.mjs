import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash, webcrypto } from "node:crypto";
import ts from "typescript";

// Acciones y vista reales con datos ficticios, sin red, reloj de sistema ni envíos.
function cargar(ruta, dependencias = {}) {
  const codigo = readFileSync(new URL("../../src/" + ruta, import.meta.url), "utf8");
  const js = ts.transpileModule(codigo, {
    fileName: ruta,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const modulo = {};
  Function("exports", "require", "crypto", js)(modulo, k => dependencias[k] ?? {}, webcrypto);
  return modulo;
}
const identidad = cargar("lib/cita-lote-id.ts", { "node:crypto": { createHash } });
const candados = cargar("lib/candados.ts");
const base = "(app)/atencion/";
const raiz = "app/" + base;

function banco(rol = "administrador", titularAdministrativo = true) {
  const sesion = { orgId: "org-A", usuarioId: "usuario-A", rol, titularAdministrativo };
  const filas = [];
  const tablas = [];
  const db = {
    from(tabla) {
      tablas.push(tabla);
      assert.ok(["citas", "trabajadores"].includes(tabla));
      let lista = tabla === "trabajadores" ? [{ id: "persona-A", org_id: "org-A", empresa_id: "empresa-A" }] : filas;
      return {
        select(campos) {
          assert.equal(campos, tabla === "trabajadores" ? "empresa_id" : "id");
          return this;
        },
        eq(k, v) { lista = lista.filter(f => f[k] === v); return this; },
        is(k, v) { return this.eq(k, v); },
        single: async () => ({ data: lista[0] ?? null }),
        maybeSingle: async () => ({ data: lista[0] ?? null }),
        async insert(fila) {
          assert.equal(tabla, "citas");
          if (filas.some(f => f.id === fila.id)) return { error: { code: "23505" } };
          filas.push({ creado_por: sesion.usuarioId, estado: "citado", por_confirmar: false, ...fila });
          return { error: null };
        },
      };
    },
  };
  const acciones = cargar(raiz + "citas-acciones.ts", {
    "@/lib/cita-lote-id": identidad,
    "@/lib/candados": candados,
    "@/lib/fecha": { ...cargar("lib/fecha.ts"), ahora: () => Date.parse("2026-12-15T13:00:00Z"), hoyCaracas: () => "2026-12-15" },
    "@/lib/supabase/server": { crearClienteServidor: async () => db },
    "@/lib/sesion": { obtenerSesion: async () => sesion },
    "next/cache": { revalidatePath() {} },
  });
  return { ...acciones, filas, tablas };
}

function formulario(extra = {}) {
  const datos = new FormData();
  for (const [k, v] of Object.entries({
    trabajador_id: "persona-A", fecha: "2026-12-17", hora: "09:30",
    observacion: "Nota de prueba", intento: "a".repeat(32), ...extra,
  })) datos.set(k, v);
  return datos;
}

// Se recorre el contenido del diálogo con el resultado del servidor. Nunca
// se ejecuta el componente del agente ni se abre una ventana para la prueba.
function vista(resultado, empresaFija) {
  const nodo = (tipo, props) => ({ tipo, props });
  const { NuevaCita } = cargar(raiz + "nueva-cita.tsx", {
    "react/jsx-runtime": { jsx: nodo, jsxs: nodo, Fragment: "fragmento" },
    react: {
      useState: valor => [typeof valor === "function" ? valor() : valor, () => {}],
      useEffect() {}, useTransition: () => [false, () => {}],
      useMemo: f => f(), useActionState: () => [resultado, () => {}, false],
    },
    "./citas-acciones": { crearCita() {}, crearCitaEnEmpresa() {} },
    "@/components/app/use-busqueda-pacientes": { useBusquedaPacientes: (_texto, _empresa, activa) => {
      assert.equal(activa, false, "la búsqueda se detiene al guardar");
      return { resultados: [], buscando: false, hayMas: false, error: false };
    } },
    "./confirmacion-agente": { ConfirmacionAgente: "agente" },
    "next/link": { default: "enlace" },
  });
  const elementos = [];
  function visitar(x) {
    if (Array.isArray(x)) return x.forEach(visitar);
    if (!x || typeof x !== "object" || !x.props) return;
    if (typeof x.tipo === "function") return visitar(x.tipo(x.props));
    elementos.push(x);
    visitar(x.props.children);
  }
  visitar(NuevaCita({ habilitado: true, fecha: "2026-12-15", motivos: [], empresas: [], empresaFija }));
  return tipo => elementos.filter(x => x.tipo === tipo).map(x => x.props);
}

test("avisa la fecha guardada en Atención, sin datos del paciente ni envíos", async () => {
  const b = banco();
  const resultado = await b.crearCita(null, formulario());
  assert.equal(resultado.mensaje, "Cita agendada para el jueves 17 de diciembre a las 9:30 a. m.");
  assert.equal(resultado.citaId, b.filas[0].id);
  assert.deepEqual(b.tablas, ["trabajadores", "citas"]);
  assert.doesNotMatch(JSON.stringify(resultado), /persona-A|empresa-A|Nota de prueba/);
  const ver = vista(resultado);
  assert.equal(ver("form").length, 0);
  assert.equal(ver("enlace")[0].href, "/atencion?dia=2026-12-17#cita-" + resultado.citaId);
  assert.match(resultado.vinculo, /^[a-f0-9]{32}$/);
  assert.deepEqual(ver("agente"), [{ vinculo: resultado.vinculo, citaId: resultado.citaId, fecha: "2026-12-17", hora: "09:30" }]);
});

test("desde Empresas se conserva el ámbito y se puede agendar otra cita", async () => {
  const b = banco();
  const rechazo = await b.crearCitaEnEmpresa("otra", null, formulario());
  assert.equal(rechazo.ok, false);
  assert.equal(b.filas.length, 0);
  const cita = await b.crearCitaEnEmpresa("empresa-A", null, formulario({ hora: "13:05" }));
  assert.equal(cita.mensaje, "Cita agendada para el jueves 17 de diciembre a la 1:05 p. m.");
  assert.equal(vista(cita, "empresa-A")("agente")[0].citaId, cita.citaId);
  const otra = await b.crearCitaEnEmpresa("empresa-A", null, formulario({ hora: "13:05", intento: "b".repeat(32) }));
  assert.notEqual(cita.citaId, otra.citaId);
});

test("un reintento conserva la cita y no presenta como guardada una fila cancelada", async () => {
  const b = banco();
  const primera = await b.crearCita(null, formulario());
  assert.deepEqual(await b.crearCita(null, formulario()), primera);
  assert.equal(b.filas.length, 1);
  b.filas[0].estado = "cancelada";
  const respuesta = await b.crearCita(null, formulario());
  assert.equal(respuesta.ok, false);
  assert.equal(respuesta.citaId, undefined);
  assert.equal(b.filas.length, 1);
});

test("la provisional y la llegada no muestran el agente, la hora opcional permanece sin asignar", async () => {
  const b = banco();
  const provisional = await b.crearCita(null, formulario({ por_confirmar: "on" }));
  assert.match(provisional.mensaje, /Cita provisional para el jueves 17 de diciembre/);
  assert.equal(vista(provisional)("agente").length, 0);
  const llegada = await b.crearCita(null, formulario({ en_espera: "on", por_confirmar: "on" }));
  assert.equal(llegada.mensaje, "Paciente en la cola de espera.");
  assert.equal(vista(llegada)("agente").length, 0);
  const sinHora = await b.crearCita(null, formulario({ hora: "" }));
  assert.match(sinHora.mensaje, /sin hora asignada/);
  assert.equal(vista(sinHora)("agente")[0].hora, null);
  assert.deepEqual(await b.crearCita(null, formulario({ hora: "" })), sinHora);
});

test("la opción del agente requiere titular y rol administrador", async () => {
  for (const [rol, titular] of [["administrador", false], ["recepcion", false], ["gerente_medico", true]]) {
    const cita = await banco(rol, titular).crearCita(null, formulario());
    assert.equal(cita.ok, true);
    assert.equal(cita.citaId, undefined);
    assert.equal(vista(cita)("agente").length, 0);
    assert.equal(vista(cita)("enlace")[0].href, "/atencion?dia=2026-12-17");
  }
  const bloqueado = banco("enfermeria", false);
  assert.equal((await bloqueado.crearCita(null, formulario())).ok, false);
  assert.deepEqual(bloqueado.tablas, []);
});

test("el aviso no acepta un día inexistente", async () => {
  const b = banco();
  const r = await b.crearCita(null, formulario({ fecha: "2027-02-29" }));
  assert.equal(r.ok, false);
  assert.equal(b.filas.length, 0);
});
