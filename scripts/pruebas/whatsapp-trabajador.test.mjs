import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as crypto from "node:crypto";
import { createJiti } from "jiti";
import ts from "typescript";

const wa = await createJiti(import.meta.url).import("../../src/lib/whatsapp-trabajador.ts");
const codigo = await readFile(new URL("../../src/app/imprimir/trabajador-acciones.ts", import.meta.url), "utf8");
const js = ts.transpileModule(codigo, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const destino = "584140000000";

test("Celular local, internacional y texto pegado de WhatsApp", () => {
  for (const t of ["0414 000 0000", "4140000000", "+58 (414) 000-0000", "0058 0414 0000000", "+58 (0)414 0000000",
    "\u200e+58\u202f414‑000–0000\u200e", destino]) assert.equal(wa.telefonoTrabajador(t), destino);
  for (const [origen, final] of [["+57 300 000 0000", "573000000000"], ["001 202 555 0100", "12025550100"],
    ["+41 000 000 00", "4100000000"], ["+58 424 0000000", "584240000000"]]) {
    assert.equal(wa.telefonoTrabajador(origen), final);
    assert.equal(wa.telefonoTrabajador(wa.mostrarTelefono(final)), final);
  }
});

test("Un envío requiere un número único y la confirmación de ese mismo destino", () => {
  for (const t of [null, "", {}, "0414000000", "041400000000", "+58 414 000", "tel. 04140000000",
    "+58 414 0000000 / 04240000000", "0414-0000000 ext 1", "04+14 0000000", "414,0000000", "1".repeat(16)])
    assert.equal(wa.telefonoTrabajador(t), null);
  for (const otro of [null, true, undefined, "", "584240000000"]) assert.equal(wa.destinoConfirmado("04140000000", otro), null);
  assert.equal(wa.destinoConfirmado("04140000000", destino), destino);
  assert.throws(() => wa.chatTrabajador("", "muestra"));
  assert.throws(() => wa.chatTrabajador(destino + "?text=otro", "muestra"));
  const mensaje = "Muestra + A & B\nhttps://example.invalid/t/prueba";
  const chat = new URL(wa.chatTrabajador(destino, mensaje));
  assert.equal(chat.origin, "https://wa.me");
  assert.equal(chat.pathname, "/" + destino);
  assert.deepEqual([...chat.searchParams], [["text", mensaje]]);
});

// Ejecuta la acción real sin red, sesión ni base de datos. Cada dependencia externa es un doble local.
const consultaId = "00000000-0000-4000-8000-000000000000";
const entrada = { consultaId, trabajadorId: "persona", telefono: "0414-0000000", telefonoConfirmado: destino,
  guardarTelefono: false, documentos: [{tipo:"atencion",busqueda:"?clinica=1&firmar=atencion"}], revision: 2 };
function ensayo({ telefono = null, rol = "medico", estado = "firmada", sinRed = false } = {}) {
  const trabajador = { id: "persona", cedula: "V-12345678", nombres: "Paciente", apellidos: "Ficticio", telefono };
  const consulta = { id: consultaId, trabajador_id: trabajador.id, trabajadores: trabajador, org_id: "organizacion", estado };
  const datos = { estado, revision: 2, aptitud: {limitaciones: [], observacion: ""}, recomendacionesTrabajador: "",
    reposo: {}, paraclinicos: [], interconsultas: [], informeLibre:{cuerpo:""}, reubicacion:{} };
  const enlaces = [], cambios = [], anulados = new Set();
  const sb = { from(tabla) {
    const filtros = {};
    return {
      eq(k,v) { filtros[k] = v; return this; },
      is(k,v) { filtros[k] = v; return this; },
      or(expresion) { filtros.alternativas = expresion; return this; },
      select() {
        if (tabla === "enlaces_trabajador" && filtros.anular) {
          assert.equal(filtros.revocado_en, null);
          const data = enlaces.filter(({paquete}) => !anulados.has(paquete) &&
            filtros.alternativas === "paquete.eq." + paquete + ",id.eq." + paquete);
          for (const fila of data) anulados.add(fila.paquete);
          return { data };
        }
        return this;
      },
      maybeSingle() {
        assert.equal(tabla, "consultas");
        assert.deepEqual(filtros, {id: consultaId, org_id: consulta.org_id});
        return { data: consulta };
      },
      insert(fila) {
        if (tabla === "enlaces_trabajador_archivos") return {};
        assert.equal(tabla, "enlaces_trabajador");
        enlaces.push(fila); return this;
      },
      single() { return { data: {id:"enlace"} }; },
      update(fila) {
        if (tabla === "enlaces_trabajador") {
          assert.ok(Number.isFinite(Date.parse(fila.revocado_en)));
          filtros.anular = true;
          return this;
        }
        assert.equal(tabla, "trabajadores");
        cambios.push({fila,filtros}); return this;
      },
      data: [{id: trabajador.id}],
    };
  } };
  const modulos = {
    "node:crypto": crypto, "@/lib/whatsapp-trabajador": wa, "@/lib/fecha": {ahora: () => 1800000000000},
    "@/lib/sesion": {obtenerSesion: async () => ({rol, clinico: true, orgId: consulta.org_id, usuarioId: "profesional"})},
    "@/lib/sesion-roles": {esRolEmpresa: r => r === "rrhh"},
    "@/lib/supabase/server": {crearClienteServidor: async () => sb},
    "@/lib/documentos": {obtenerDocumento: async () => ({ datos })},
    "@/lib/recipe": {tieneTratamiento: () => false},
    "@/lib/escritorio-actualizar": {ESCRITORIO: sinRed},
    "@/lib/envios": {subirAhora: async () => null, REQUIERE_INTERNET_WHATSAPP: "sin red"},
    "@/lib/pdf-servidor": {pdfDeRutas: async rutas => rutas.map(() => Buffer.from("muestra"))},
  };
  const acciones = {};
  Function("exports", "require", "process", js)(acciones, id => modulos[id] ?? {}, { env: {ZAMORAPP_URL_PUBLICA:"https://example.invalid"} });
  return { enviar: e => acciones.enviarAlTrabajador({...entrada, ...e}), anular: acciones.anularEnvioTrabajador, enlaces, cambios, anulados };
}

test("Sin contacto ni teléfono en ficha, el enlace se prepara para el número confirmado sin modificarla", async () => {
  for (const telefono of [null, "0424-0000000"]) {
    const { enviar, enlaces, cambios } = ensayo({telefono});
    const r = await enviar();
    assert.equal(r.ok, true);
    assert.equal(new URL(r.whatsapp).pathname, "/" + destino);
    assert.equal(r.telefono, destino);
    assert.equal(enlaces.length, 1);
    assert.equal(enlaces[0].paquete, r.paquete);
    assert.equal(enlaces[0].telefono, destino);
    assert.equal(enlaces[0].ruta, "/imprimir/atencion/" + consultaId + "?version=2");
    assert.equal(cambios.length, 0);
  }
});

test("Actualizar la ficha exige optar por guardarla y conservar el dato anterior hasta ese momento", async () => {
  for (const telefono of [null, "0424-0000000"]) {
    const { enviar, cambios } = ensayo({telefono});
    assert.equal((await enviar({guardarTelefono:true})).ok, true);
    assert.deepEqual(cambios, [{fila:{ telefono: "0414-0000000" }, filtros:{id: "persona", org_id:"organizacion", telefono}}]);
  }
});

test("Sin confirmación, con otra persona, rol no permitido, sin firma o sin red no se prepara el enlace", async () => {
  for (const [opciones, parametros] of [[{}, {telefonoConfirmado:undefined}], [{}, {telefono:"0424-0000000"}],
    [{}, {trabajadorId:"otro"}], [{rol:"enfermeria"}], [{rol:"rrhh"}], [{estado:"borrador"}], [{sinRed:true}]]) {
    const { enviar, enlaces, cambios } = ensayo(opciones);
    assert.equal((await enviar({guardarTelefono:true, ...parametros})).ok, false);
    assert.equal(enlaces.length + cambios.length, 0);
  }
});

test("Anular afecta al paquete preparado una sola vez y deja intactos los demás", async () => {
  const { enviar, anular, enlaces, anulados } = ensayo();
  const primero = await enviar({documentos:[...entrada.documentos,{tipo:"informe", busqueda:""}]});
  const segundo = await enviar();
  assert.equal(primero.ok && segundo.ok, true);
  assert.equal(enlaces.filter(e => e.paquete === primero.paquete).length, 2);
  assert.equal((await anular(primero.paquete)).ok, true);
  assert.equal((await anular(primero.paquete)).ok, false);
  assert.deepEqual([...anulados], [primero.paquete]);
  assert.notEqual(segundo.paquete, primero.paquete);
});
