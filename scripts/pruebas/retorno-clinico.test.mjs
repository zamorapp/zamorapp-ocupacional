import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { createJiti } from "jiti";

const cargar = createJiti(import.meta.url);
const calendario = await cargar.import("../../src/lib/proxima-evaluacion.ts");
const retorno = await cargar.import("../../src/lib/retorno-vacacional.ts");
const contexto = await cargar.import("../../src/lib/aptitud-contexto.ts");
const ruta = "../../src/app/(app)/atencion/proxima-evaluacion-acciones.ts";
const accion = ts.transpileModule(readFileSync(new URL(ruta, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const pre = { id: "00000000-0000-4000-8000-000000000001", codigo: "PREV", nombre: "Pre vacacional" };
const post = { ...pre, id: "00000000-0000-4000-8000-000000000002", codigo: "POSV", nombre: "Post vacacional" };
const base = "2027-03-25", fecha = "2027-04-05";
const cita = {
  org_id: "org", empresa_id: "e", trabajador_id: "t", consulta_id: "c",
  estado: "en_consulta", origen: "portal", motivo_id: pre.id,
  nota_empresa: retorno.notaConRetorno("Texto reservado del portal", fecha),
};

function entorno({ rol = "medico", anterior = null, cambios = {}, motivo = pre, sinPost = false } = {}) {
  const registros = [];
  const tablas = {
    citas: [{ ...cita, ...cambios }],
    consultas: [{ id: "c", trabajador_id: "t", empresa_id: "e", org_id: "org", fecha: base, motivo_id: motivo.id }],
    lista_items: (sinPost ? [pre] : [pre, post]).map(t => ({ ...t, org_id: "org", activo: true, lista: "motivo_consulta" })),
    alertas_clinicas: [],
  };
  const supabase = { from(tabla) {
    let filas = tablas[tabla];
    return {
      select() { return this; }, order() { return this; },
      eq(k, v) { filas = filas.filter(f => f[k] === v); return this; },
      in(k, v) { filas = filas.filter(f => v.includes(f[k])); return this; },
      then(ok) { ok({ data: filas }); },
      async maybeSingle() { return { data: filas.length === 1 ? filas[0] : null }; },
      insert(fila) { assert.equal(tabla, "alertas_clinicas"); registros.push(fila); filas = [fila]; return this; },
    };
  } };
  const deps = {
    "next/cache": { revalidatePath() {} },
    "@/lib/supabase/server": { crearClienteServidor: async () => supabase },
    "@/lib/sesion": { obtenerSesion: async () => ({ orgId: "org", clinico: true, rol }) },
    "@/lib/fecha": { hoyCaracas: () => base },
    "@/lib/alertas": { ultimaProgramacion: async () => ({ data: anterior ?? registros[0] ?? null }) },
    "@/lib/proxima-evaluacion": calendario, "@/lib/retorno-vacacional": retorno, "@/lib/aptitud-contexto": contexto,
  };
  const api = {};
  Function("exports", "require", accion)(api, nombre => deps[nombre]);
  return { ...api, registros };
}

test("la fecha se propone al servicio médico, el plazo elegido prevalece y no duplica alertas", async () => {
  const app = entorno();
  const inicial = await app.prepararProximaEvaluacion("c");
  assert.equal(inicial.datos.propuesta, fecha);
  assert.equal(inicial.datos.motivoId, post.id);
  assert.equal(app.registros.length, 0);
  assert.doesNotMatch(JSON.stringify(inicial), /Texto reservado/);
  const plazo = calendario.fechaDeEvaluacion(base, "15");
  const res = await app.programarRetorno("c", base, plazo);
  assert.equal(res.ok, true);
  assert.deepEqual(calendario.proximaEvaluacion(res.alerta.texto, res.alerta.revisarAntes, [post]), { tipo: post.nombre, fecha: "2027-04-09" });
  assert.equal((await app.programarRetorno("c", base, plazo)).ok, false);
  assert.equal(app.registros.length, 1);
});

test("otra empresa, trabajador, organización, consulta, estado o motivo no aporta fechas", async () => {
  for (const cambios of [{ org_id: "x" }, { empresa_id: "otra" }, { trabajador_id: "y" }, { consulta_id: "z" }, { estado: "cancelada" }, { motivo_id: post.id }]) {
    const app = entorno({ cambios });
    assert.equal((await app.prepararProximaEvaluacion("c")).datos.propuesta, "");
  }
});

test("impide reemplazar una decisión anterior y rechaza perfil, motivo y fechas no autorizados", async () => {
  for (const config of [{ rol: "gerente_empresa" }, { rol: "enfermeria" }, { sinPost: true }, { motivo: post },
    ...["revisada", "descartada", "pendiente"].map(estado => ({ anterior: { estado } }))]) {
    const app = entorno(config);
    assert.equal((await app.programarRetorno("c", base, fecha)).ok, false);
    assert.equal(app.registros.length, 0);
  }
  const app = entorno();
  assert.equal((await app.programarRetorno("c", "2027-02-15", fecha)).ok, false);
  assert.equal((await app.programarRetorno("c", base, base)).ok, false);
  assert.equal(app.registros.length, 0);
});
