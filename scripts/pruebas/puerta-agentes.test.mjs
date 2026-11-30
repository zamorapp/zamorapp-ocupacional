// Puerta para agentes, lado web: la llave nunca se acepta mal formada, el protocolo MCP responde lo justo, el catálogo
// coincide con la lista cerrada de la base y los enlaces salen completos. La base (permisos) se prueba en
// supabase/pruebas/237_puerta_agentes.sql.
// Uso: node --test scripts/pruebas/puerta-agentes.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const raiz = fileURLToPath(new URL("../../src/", import.meta.url));
const vacio = fileURLToPath(new URL("./puerta-agentes.vacio.mjs", import.meta.url));
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://base.prueba";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
delete process.env.NEXT_PUBLIC_ESCRITORIO;
delete process.env.ZAMORAPP_URL_PUBLICA;
const jiti = createJiti(import.meta.url, { alias: { "@/": raiz, "server-only": vacio } });
const { ACCIONES } = await jiti.import("../../src/lib/agentes/acciones.ts");
const { GESTIONES, rutaGestion } = await jiti.import("../../src/lib/agentes/gestiones.ts");
const { atenderMcp, leerLlave, llamarPuerta, responderMcp } = await jiti.import("../../src/lib/agentes/puerta.ts");

const LLAVE = "zk_" + "a1".repeat(32);
const pedir = (cabeceras = {}, cuerpo = {}) => new Request("http://x/api/agentes/mcp", { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo) });

// Base de mentira: anota lo que recibe y responde lo que se le diga
let recibido = [];
let respuesta = () => ({ ok: true, accion: "resumen", ensayo: false, resultado: {} });
globalThis.fetch = async (url, opciones) => {
  recibido.push({ url: String(url), cabeceras: opciones.headers, cuerpo: JSON.parse(opciones.body) });
  return new Response(JSON.stringify(respuesta()), { status: 200, headers: { "Content-Type": "application/json" } });
};

test("la llave se lee de Bearer, de x-api-key o de la dirección, y solo con su forma exacta", () => {
  assert.equal(leerLlave(pedir({ Authorization: `Bearer ${LLAVE}` })), LLAVE);
  assert.equal(leerLlave(pedir({ "x-api-key": LLAVE })), LLAVE);
  assert.equal(leerLlave(pedir(), LLAVE), LLAVE);
  for (const mala of ["", "zk_corta", LLAVE + "0", LLAVE.toUpperCase(), "Bearer", `${LLAVE}' or 1=1`, "../" + LLAVE]) {
    assert.equal(leerLlave(pedir({ Authorization: `Bearer ${mala}` })), null, mala);
    assert.equal(leerLlave(pedir(), mala), null, mala);
  }
});

test("sin llave responde 401 y no llama a la base", async () => {
  recibido = [];
  const r = await responderMcp(pedir({}, { jsonrpc: "2.0", id: 1, method: "tools/list" }));
  assert.equal(r.status, 401);
  assert.equal(recibido.length, 0);
  assert.ok(!(await r.text()).includes("zk_"));
});

// Cada familia de acciones tiene su función en la base (campo «rpc»; por defecto public.agente): la lista de la web
// tiene que ser la lista cerrada de ESA función, en la última migración que la define.
const migraciones = fs.readdirSync(new URL("../../supabase/migrations/", import.meta.url)).filter((f) => f.endsWith(".sql")).sort();
const definicion = (rpc) => {
  const re = new RegExp(`create or replace function public\\.${rpc}\\(p_llave`);
  const f = migraciones.filter((m) => re.test(fs.readFileSync(new URL(`../../supabase/migrations/${m}`, import.meta.url), "utf8"))).pop();
  assert.ok(f, `ninguna migración define public.${rpc}`);
  const sql = fs.readFileSync(new URL(`../../supabase/migrations/${f}`, import.meta.url), "utf8");
  return sql.slice(sql.search(re));
};

test("el catálogo es la misma lista cerrada de la base", () => {
  const familias = Map.groupBy(ACCIONES, (a) => a.rpc ?? "agente");
  assert.ok(familias.has("puerta_facturacion"), "cobros y precios van por su propia función");
  // La 20261030959000 suma acciones a la lista de public.agente parchando por texto (no la redefine)
  const sql959 = fs.readFileSync(new URL("../../supabase/migrations/20261030959000_agentes_borradores.sql", import.meta.url), "utf8");
  const suma = (antes) => [...sql959.matchAll(new RegExp(`'when v_acc in \\(''([a-z_]+)'', ''${antes}'', '`, "g"))].map((m) => m[1]);
  const sql964 = fs.readFileSync(new URL("../../supabase/migrations/20261030964000_reportes_agentes.sql", import.meta.url), "utf8");
  const aprobaciones = migraciones.find((m) => m.endsWith("_agentes_constancias_y_cambios_citas.sql"));
  assert.ok(aprobaciones);
  const sqlAprobaciones = fs.readFileSync(new URL("../../supabase/migrations/" + aprobaciones, import.meta.url), "utf8");
  const sqlGestiones = fs.readFileSync(new URL("../../supabase/migrations/20261130023430_propuestas_modulos_agente.sql", import.meta.url), "utf8");
  for (const [rpc, acciones] of familias) {
    const sql = definicion(rpc);
    const lista = (re) => [...sql.match(re)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    // La 20261030964000 suma «ver_reporte» (lectura) a public.puerta_vigilancia parchando por texto
    const extra = (antes) => (rpc === "agente"
      ? [...suma(antes),
        ...(antes === "resumen" && sqlGestiones.includes("''ver_gestion'', ''ver_preparados''") ? ["ver_gestion"] : []),
        ...(antes === "crear_empresa" && sqlGestiones.includes("''proponer_gestion'', ''preparar_cambio_cita''") ? ["proponer_gestion"] : []),
        ...(antes === "crear_empresa" && sqlAprobaciones.includes("''preparar_constancia'', ''preparar_documento''") ? ["preparar_constancia"] : []),
        ...(antes === "crear_empresa" && sqlAprobaciones.includes("''preparar_cambio_cita'', ''preparar_constancia''") ? ["preparar_cambio_cita"] : [])]
      : rpc === "puerta_vigilancia" && antes === "resumen" && sql964.includes("''ver_reporte'') then false") ? ["ver_reporte"] : []);
    assert.deepEqual(acciones.filter((a) => !a.crea).map((a) => a.nombre).sort(), [...lista(/when v_acc in \(([^)]+)\) then false/), ...extra("resumen")].sort(), rpc);
    assert.deepEqual(acciones.filter((a) => a.crea).map((a) => a.nombre).sort(), [...lista(/when v_acc in \(([^)]+)\) then true/), ...extra("crear_empresa")].sort(), rpc);
  }
  assert.ok(ACCIONES.filter((a) => a.vigilancia).every((a) => a.rpc === "puerta_vigilancia"));
  for (const a of ACCIONES) {
    assert.equal(a.esquema.additionalProperties, false, a.nombre);
    assert.equal("ensayo" in a.esquema.properties, a.crea, `${a.nombre}: solo lo que crea lleva ensayo`);
    assert.ok(!/borra|elimin|modific|actualiz/i.test(a.nombre), a.nombre);
  }
});

test("cada propuesta anuncia el mismo ámbito y permiso que exige la base y conduce a una pantalla existente", () => {
  const sql = fs.readFileSync(new URL("../../supabase/migrations/20261130023430_propuestas_modulos_agente.sql", import.meta.url), "utf8");
  const registro = [...sql.matchAll(/\('([a-z_]+)','(paciente|traslado|empresa|contrato|org)','(documentos|cobros|vigilancia|base)'\)/g)]
    .map(([, op, ambito, permiso]) => [op, ambito, permiso]);
  assert.deepEqual(registro.sort(), Object.entries(GESTIONES).map(([op, g]) => [op,g.ambito,g.permiso]).sort());
  for (const [op] of registro) {
    const ruta = rutaGestion(op,"[id]","[id]");
    assert.ok(fs.existsSync(new URL("../../src/app/(app)" + ruta + "/page.tsx", import.meta.url)), op);
  }
  assert.ok(!ACCIONES.some(a => a.nombre === "decidir_gestion_agente"));
});

test("la constancia solo se prepara con una fecha explícita y la puerta devuelve la bandeja", async () => {
  const accion = ACCIONES.find((a) => a.nombre === "preparar_constancia");
  assert.ok(accion?.crea && accion.documentos);
  assert.deepEqual(accion.esquema.required, ["trabajador_id", "consulta_fecha"]);
  assert.ok(!ACCIONES.some((a) => a.nombre === "aprobar_constancia"));
  recibido = [];
  respuesta = () => ({ ok: true, resultado: { ruta: "/borradores", borrador_id: "borrador-de-prueba" } });
  try {
    const datos = { trabajador_id: "32700000-0000-0000-0000-000000000001", consulta_fecha: "2025-01-10" };
    const r = await llamarPuerta(LLAVE, "preparar_constancia", datos, true);
    assert.deepEqual(recibido[0].cuerpo, { p_llave: LLAVE, p_accion: "preparar_constancia", p_datos: datos, p_ensayo: true });
    assert.equal(new URL(r.resultado.enlace).pathname, "/borradores");
    assert.equal(r.resultado.whatsapp, undefined);
  } finally {
    respuesta = () => ({ ok: true, accion: "resumen", ensayo: false, resultado: {} });
  }
});

test("el cambio de cita se prepara individualmente y la puerta no ofrece aprobación", async () => {
  recibido = [];
  const llamada = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "preparar_cambio_cita", arguments: {
    cita_id: "52710000-0000-0000-0000-000000000001", operacion: "cancelar", ensayo: true,
  } } };
  assert.equal((await atenderMcp([llamada, { ...llamada, id: 2 }], LLAVE)).estado, 400);
  assert.equal(recibido.length, 0);
  assert.equal((await atenderMcp(llamada, LLAVE)).estado, 200);
  assert.equal(recibido[0].cuerpo.p_accion, "preparar_cambio_cita");
  assert.deepEqual(recibido[0].cuerpo.p_datos, { cita_id: llamada.params.arguments.cita_id, operacion: "cancelar" });
  assert.equal(recibido[0].cuerpo.p_ensayo, true);
  assert.ok(!ACCIONES.some((a) => a.nombre === "decidir_cambio_cita_agente"));
});

test("cada acción llama a su función de la base", async () => {
  recibido = [];
  await llamarPuerta(LLAVE, "crear_notas_cobro", { notas: [] }, true);
  await llamarPuerta(LLAVE, "resumen", {}, false);
  assert.equal(recibido[0].url, "http://base.prueba/rest/v1/rpc/puerta_facturacion");
  assert.deepEqual(recibido[0].cuerpo, { p_llave: LLAVE, p_accion: "crear_notas_cobro", p_datos: { notas: [] }, p_ensayo: true });
  assert.equal(recibido[1].url, "http://base.prueba/rest/v1/rpc/agente");
});

test("MCP: initialize, notificación, lista de herramientas y método desconocido", async () => {
  const ini = await atenderMcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }, LLAVE);
  assert.equal(ini.estado, 200);
  assert.equal(ini.json.result.protocolVersion, "2025-03-26");
  assert.ok(ini.json.result.capabilities.tools);
  assert.match(ini.json.result.instructions, /ensayo/);
  const otra = await atenderMcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } }, LLAVE);
  assert.equal(otra.json.result.protocolVersion, "2025-06-18");
  assert.deepEqual(await atenderMcp({ jsonrpc: "2.0", method: "notifications/initialized" }, LLAVE), { estado: 202 });
  const lista = await atenderMcp({ jsonrpc: "2.0", id: "a", method: "tools/list" }, LLAVE);
  assert.equal(lista.json.result.tools.length, ACCIONES.length);
  for (const t of lista.json.result.tools) {
    assert.equal(t.inputSchema.type, "object");
    assert.equal(t.annotations.destructiveHint, false);
    assert.equal(t.annotations.readOnlyHint, !ACCIONES.find((a) => a.nombre === t.name).crea);
  }
  assert.equal((await atenderMcp({ jsonrpc: "2.0", id: 2, method: "resources/list" }, LLAVE)).json.error.code, -32601);
  assert.equal((await atenderMcp({ id: 2, method: "tools/list" }, LLAVE)).json.error.code, -32600);
  assert.equal((await atenderMcp([], LLAVE)).estado, 400);
});

test("MCP: tools/call pasa la llave y los datos a la base, y «ensayo» va aparte", async () => {
  recibido = [];
  respuesta = () => ({ ok: true, accion: "crear_empresa", ensayo: true, resultado: { ya_existia: false } });
  const r = await atenderMcp({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "crear_empresa", arguments: { rif: "J-1", razon_social: "X", ensayo: true } } }, LLAVE);
  assert.equal(r.json.result.isError, false);
  assert.equal(JSON.parse(r.json.result.content[0].text).ensayo, true);
  assert.equal(recibido.length, 1);
  assert.equal(recibido[0].url, "http://base.prueba/rest/v1/rpc/agente");
  assert.equal(recibido[0].cabeceras.Authorization, "Bearer anon"); // anónimo: nunca una clave de servicio
  assert.deepEqual(recibido[0].cuerpo, { p_llave: LLAVE, p_accion: "crear_empresa", p_datos: { rif: "J-1", razon_social: "X" }, p_ensayo: true });
  // «ensayo» solo vale con true exacto
  await atenderMcp({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "crear_empresa", arguments: { rif: "J-1", ensayo: "sí" } } }, LLAVE);
  assert.equal(recibido[1].cuerpo.p_ensayo, false);
});

test("MCP: un rechazo de la base llega como error de la herramienta, y una herramienta inventada no llega a la base", async () => {
  recibido = [];
  respuesta = () => ({ ok: false, accion: "crear_trabajador", error: "La cédula V-1 ya está registrada en «Otra»." });
  const r = await atenderMcp({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "crear_trabajador", arguments: {} } }, LLAVE);
  assert.equal(r.json.result.isError, true);
  assert.match(r.json.result.content[0].text, /ya está registrada/);
  const n = recibido.length;
  const mala = await atenderMcp({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "borrar_empresa", arguments: {} } }, LLAVE);
  assert.equal(mala.json.error.code, -32602);
  assert.equal((await llamarPuerta(LLAVE, "borrar_empresa", {}, false)).ok, false);
  assert.equal(recibido.length, n);
});

test("los enlaces salen completos, con sus parámetros, y sin la ruta interna", async () => {
  respuesta = () => ({ ok: true, accion: "enlaces", resultado: {
    presupuesto: { ruta: "/imprimir/cobro/abc" },
    ordenes: { ruta: "/imprimir/registro-previa", parametros: { nombre: "Ana Pérez", perfil: "p1", rec: "Lunes 7:30 a. m.\nAyunas" } },
    presupuestos: [{ numero: 4, ruta: "/imprimir/cobro/def" }], fuera: { ruta: "https://otro.sitio/x" } } });
  const r = await llamarPuerta(LLAVE, "enlaces", {}, false);
  assert.equal(r.resultado.presupuesto.enlace, "https://zamorapp-ocupacional.vercel.app/imprimir/cobro/abc");
  const u = new URL(r.resultado.ordenes.enlace);
  assert.equal(u.pathname, "/imprimir/registro-previa");
  assert.equal(u.searchParams.get("nombre"), "Ana Pérez");
  assert.equal(u.searchParams.get("rec"), "Lunes 7:30 a. m.\nAyunas");
  assert.equal(u.searchParams.has("firma"), false);
  assert.equal(r.resultado.presupuestos[0].enlace, "https://zamorapp-ocupacional.vercel.app/imprimir/cobro/def");
  assert.equal(r.resultado.fuera.enlace, undefined);
  assert.ok(!JSON.stringify(r).includes('"ruta"'));
});

test("la respuesta nunca repite la llave", async () => {
  respuesta = () => ({ ok: false, error: "Llave no válida, vencida o apagada." });
  const r = await responderMcp(pedir({ Authorization: `Bearer ${LLAVE}` }, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "resumen", arguments: {} } }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.ok(!(await r.text()).includes(LLAVE));
});

test("récipes del agente: «aviso» trae el enlace para revisar y uno de WhatsApp sin número (el doctor elige chat o grupo)", async () => {
  respuesta = () => ({ ok: true, accion: "preparar_documento", ensayo: false, resultado: { borrador_id: "b", ruta: "/borradores", aviso: "Tienes por revisar: Récipe para Ana Pérez." } });
  const r = await llamarPuerta(LLAVE, "preparar_documento", { tipo: "recipe" }, false);
  assert.equal(r.resultado.enlace, "https://zamorapp-ocupacional.vercel.app/borradores");
  assert.ok(r.resultado.whatsapp.startsWith("https://wa.me/?text="), r.resultado.whatsapp);
  assert.equal(decodeURIComponent(r.resultado.whatsapp.split("text=")[1]), "Tienes por revisar: Récipe para Ana Pérez. https://zamorapp-ocupacional.vercel.app/borradores");
  const pa = ACCIONES.find((a) => a.nombre === "preparar_documento");
  assert.deepEqual(pa.esquema.required, ["trabajador_id", "tipo", "adjuntar"], "suelto o con consulta lo dice el doctor");
  assert.deepEqual(ACCIONES.filter((a) => a.documentos).map((a) => a.nombre).sort(), ["preparar_constancia", "preparar_documento", "ver_preparados"]);
});
