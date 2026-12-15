import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

// La acción y sus utilidades son las de la aplicación. La agenda, la sesión
// y el reloj son ficticios. La única operación de datos disponible es leer.
function cargar(ruta, deps = {}) {
  const codigo = readFileSync(new URL("../../src/" + ruta, import.meta.url), "utf8");
  const js = ts.transpileModule(codigo, {
    fileName: ruta, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const modulo = {};
  Function("exports", "require", "fetch", js)(modulo, k => {
    assert.ok(Object.hasOwn(deps, k), "Dependencia inesperada de " + ruta + " (" + k + ")");
    return deps[k];
  }, () => assert.fail("Preparar el pedido no debe contactar servicios externos"));
  return modulo;
}

const fecha = cargar("lib/fecha.ts");
const horario = cargar("lib/horario-confirmacion.ts", { "./fecha": fecha });
const identidad = cargar("lib/cita-lote-id.ts", { "node:crypto": { createHash } });
const candados = cargar("lib/candados.ts");
const telefonos = cargar("lib/telefonos-cita.ts", {
  "@/lib/whatsapp-trabajador": cargar("lib/whatsapp-trabajador.ts"),
});
const citaId = "31000000-0000-0000-0000-000000000001";
const persona = "31000000-0000-0000-0000-000000000002";
const empresa = "31000000-0000-0000-0000-000000000003";
const org = "31000000-0000-0000-0000-000000000004";
const otra = "31000000-0000-0000-0000-000000000005";
const citaFecha = "2026-12-17";
const citaHora = "09:30";
const envio = Date.parse("2026-12-16T13:30:00Z"); // 09:30 de Caracas el día anterior
const dia = 86_400_000;
const sha = texto => createHash("sha256").update(texto).digest("hex").slice(0, 20);
const vinculo = identidad.vinculoCita(citaId, persona, empresa, false);
const privados = [citaId, persona, empresa, org, otra, vinculo, "ApellidoFicticio", "V-73000000",
  "NotaSintetica", "0414-0000000", "584140000000", "584120000001", "412 000 0001"];

function banco() {
  const trabajador = { id: persona, org_id: org, empresa_id: empresa, telefono: "0414-0000000",
    apellidos: "ApellidoFicticio", cedula: "V-73000000" };
  const cita = {
    id: citaId, fecha: citaFecha, hora: citaHora + ":00", estado: "citado", por_confirmar: false,
    propuesta_fecha: null, telemedicina: false, empresa_id: empresa, org_id: org,
    trabajador_id: persona, trabajadores: trabajador, observacion: "NotaSintetica",
  };
  const datos = { citaId, fecha: citaFecha, hora: citaHora, vinculo };
  const sesion = { orgId: org, rol: "administrador", titularAdministrativo: true, demo: false };
  const b = { trabajador, cita, datos, sesion, empresa, ahora: envio - dia, lecturas: 0, error: null };
  const db = {
    from(tabla) {
      assert.equal(tabla, "citas");
      const filtros = {};
      return {
        select(campos) {
          assert.match(campos, /trabajadores\(id,empresa_id,org_id,telefono\)/);
          assert.doesNotMatch(campos, /\*|cedula|nombres|apellidos|observacion|diagnostico|historia/);
          return this;
        },
        eq(k, v) { filtros[k] = v; return this; },
        async maybeSingle() {
          assert.equal(filtros.org_id, sesion.orgId);
          assert.ok(Object.hasOwn(filtros, "id"));
          const visible = Object.entries(filtros).every(([k, v]) => cita[k] === v);
          return { data: visible ? cita : null, error: b.error };
        },
      };
    },
  };
  const { prepararConfirmacion } = cargar("app/(app)/atencion/confirmacion-acciones.ts", {
    "node:crypto": { createHash },
    "@/lib/sesion": { obtenerSesion: async () => sesion },
    "@/lib/empresa-activa": { empresaActivaId: async () => b.empresa },
    "@/lib/supabase/server": { crearClienteServidor: async () => { b.lecturas++; return db; } },
    "@/lib/fecha": { ahora: () => b.ahora },
    "@/lib/candados": candados,
    "@/lib/cita-lote-id": identidad,
    "@/lib/horario-confirmacion": horario,
    "@/lib/telefonos-cita": telefonos,
  });
  b.preparar = (entrada = datos) => prepararConfirmacion(entrada);
  return b;
}

function sinDatos(valor) {
  const texto = JSON.stringify(valor);
  for (const dato of privados) assert.equal(texto.includes(dato), false, "No debe divulgar " + dato);
}

function rechazado(resultado) {
  assert.deepEqual(Object.keys(resultado), ["error"]);
  assert.ok(resultado.error.length > 0);
  sinDatos(resultado);
}

test("solo el administrador titular de una sesión activa puede consultar la cita", async () => {
  for (const cambio of [
    { demo: true }, { orgId: null }, { titularAdministrativo: false },
    ...["enfermeria", "gerente_medico", "gerente_empresa", "medico", "recepcion", "auditor",
      "supervisor", "delegado_prevencion", "coordinador_sst", "trabajador", null].map(rol => ({ rol })),
  ]) {
    const b = banco();
    Object.assign(b.sesion, cambio);
    rechazado(await b.preparar());
    assert.equal(b.lecturas, 0);
  }
});

test("rechaza referencias incompletas o mal formadas antes de acceder a la agenda", async () => {
  const b = banco();
  for (const entrada of [null, {}, { ...b.datos, citaId: "incorrecto" }, { ...b.datos, vinculo: "d".repeat(31) },
    { ...b.datos, vinculo: "z".repeat(32) }]) rechazado(await b.preparar(entrada));
  assert.equal(b.lecturas, 0);
});

test("aísla la cita, la organización, la empresa activa y el trabajador vinculado", async () => {
  for (const cambiar of [
    b => { b.datos.citaId = otra; },
    b => { b.datos.vinculo = "0".repeat(32); },
    b => { b.cita.org_id = otra; },
    b => { b.trabajador.org_id = otra; },
    b => { b.empresa = otra; },
    b => { b.trabajador.empresa_id = otra; },
    b => { b.cita.trabajadores = null; },
    b => { b.cita.trabajador_id = otra; },
    b => { b.cita.trabajador_id = b.trabajador.id = otra; },
    b => { b.empresa = null; b.cita.empresa_id = b.trabajador.empresa_id = otra; },
    b => { b.error = { message: "NotaSintetica V-73000000" }; },
  ]) {
    const b = banco();
    cambiar(b);
    rechazado(await b.preparar());
  }
});

test("una cita movida, anulada, provisional o con propuesta pendiente no produce un pedido", async () => {
  const b = banco();
  for (const cambio of [
    { fecha: "2026-12-18" }, { hora: "09:31:00" }, { hora: "09:30:59" }, { hora: "09:30:00.1" },
    { hora: null }, { telemedicina: true }, { telemedicina: null }, { por_confirmar: true },
    { por_confirmar: null }, { propuesta_fecha: "2026-12-18" },
    ...["solicitada", "en_espera", "en_consulta", "atendido", "cancelada", "no_asistio"].map(estado => ({ estado })),
  ]) {
    const original = { ...b.cita };
    Object.assign(b.cita, cambio);
    rechazado(await b.preparar());
    Object.assign(b.cita, original);
  }
  for (const hora of ["09:30", "09:30:00", "09:30:00.000"]) {
    b.cita.hora = hora;
    assert.equal((await b.preparar()).contactos.length, 1);
  }
});

test("la ventana incluye diez minutos y catorce días exactos hasta el aviso, nunca hasta la cita", async () => {
  const b = banco();
  for (const margen of [600_000, 14 * dia]) {
    b.ahora = envio - margen;
    assert.equal((await b.preparar()).contactos.length, 1);
  }
  for (const margen of [599_999, 0, -dia, 14 * dia + 1]) {
    b.ahora = envio - margen;
    rechazado(await b.preparar());
  }
});

test("el horario de Venezuela conserva la hora del día previo al cambiar de año o de mes", () => {
  const fin = Date.parse("2027-01-01T03:45:00Z");
  const plan = horario.horarioConfirmacion("2027-01-01", "23:45", fin - dia);
  assert.equal(plan.dia, "2026-12-31");
  assert.equal(plan.instante, fin);
  assert.match(plan.rotulo, /31 de diciembre de 2026 .*11:45 p\. m\./);
  const febrero = horario.horarioConfirmacion("2028-03-01", "00:00", Date.parse("2028-02-28T15:00:00Z"));
  assert.equal(febrero.dia, "2028-02-29");
  assert.match(febrero.rotulo, /12:00 a\. m\./);
  for (const hora of [null, "", "24:00", "12:60", "9:30"]) rechazado(horario.horarioConfirmacion(citaFecha, hora, envio - dia));
  rechazado(horario.horarioConfirmacion("2027-02-29", "09:30", Date.parse("2027-02-27T13:00:00Z")));
  rechazado(horario.horarioConfirmacion(citaFecha, citaHora, NaN));
});

test("dos teléfonos generan pedidos separados, sin datos personales ni identificadores directos", async () => {
  const b = banco();
  b.trabajador.telefono = "0414-0000000 / +58 412 000 0001";
  const resultado = await b.preparar();
  sinDatos(resultado);
  assert.deepEqual(Object.keys(resultado).sort(), ["contactos", "rotulo"]);
  assert.deepEqual(resultado.contactos.map(c => [c.posicion, c.final]), [[1, "0000"], [2, "0001"]]);
  const numeros = ["584140000000", "584120000001"];
  for (const { posicion, orden } of resultado.contactos) {
    const control = sha([citaId, persona, empresa, org, 0, citaFecha, citaHora, posicion, numeros[posicion - 1]].join("|"));
    assert.ok(orden.includes(sha(citaId)) && orden.includes(control));
    assert.ok(orden.includes("posición " + posicion));
    assert.match(orden, /2026-12-17 a las 09:30/);
    assert.match(orden, /2026-12-16 a las 09:30/);
    assert.match(orden, /no existe confirmación ni mensaje pendiente/i);
    assert.match(orden, /No envíes ahora/i);
    assert.match(orden, /Programados/);
  }
  assert.notEqual(resultado.contactos[0].orden, resultado.contactos[1].orden);
  assert.deepEqual(await b.preparar(), resultado);
});

test("el control cambia con el destino y la modalidad, incluso si se conserva la posición", async () => {
  const b = banco();
  b.trabajador.telefono = "N/A / +58 412 000 0001";
  const [anterior] = (await b.preparar()).contactos;
  assert.equal(anterior.posicion, 2);
  b.trabajador.telefono = "N/A / 0414-0000000";
  const [nuevo] = (await b.preparar()).contactos;
  assert.notEqual(nuevo.orden, anterior.orden);
  b.cita.telemedicina = true;
  b.datos.vinculo = identidad.vinculoCita(citaId, persona, empresa, true);
  const [virtual] = (await b.preparar()).contactos;
  assert.ok(virtual.orden.includes(sha([citaId, persona, empresa, org, 1, citaFecha, citaHora, 2, "584140000000"].join("|"))));
  assert.notEqual(virtual.orden, nuevo.orden);
  for (const telefono of [null, "N/A / N/A", "no disponible", "0414-0000000 ext 2"]) {
    b.trabajador.telefono = telefono;
    rechazado(await b.preparar());
  }
});
