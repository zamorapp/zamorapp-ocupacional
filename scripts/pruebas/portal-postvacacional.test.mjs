import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { createJiti } from "jiti";

const cargar = createJiti(import.meta.url);
const retorno = await cargar.import("../../src/lib/retorno-vacacional.ts");
const calendario = await cargar.import("../../src/lib/proxima-evaluacion.ts");
const contexto = await cargar.import("../../src/lib/aptitud-contexto.ts");
const tsPortal = readFileSync(new URL("../../src/app/(app)/portal/acciones.ts", import.meta.url), "utf8");
const js = ts.transpileModule(tsPortal, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function aislar(citas, permiso = true, codigo = "PREV") {
  const enviadas = [];
  const supabase = {
    from(tabla) {
      const api = {
        select() { return api; },
        eq(k, v) {
          if (k === "org_id") assert.equal(v, "organizacion");
          return api;
        },
        async in(k, v) {
          assert.equal(tabla, "citas"); assert.equal(k, "id"); assert.ok(v.length <= 100);
          return { data: citas.filter(c => v.includes(c.id)) };
        },
        async maybeSingle() { assert.equal(tabla, "lista_items"); return { data: { codigo } }; },
      };
      return api;
    },
    async rpc(funcion, v) { assert.equal(funcion, "responder_propuesta"); enviadas.push(v); return {}; },
  };
  const deps = {
    "next/cache": { revalidatePath() {} },
    "@/lib/supabase/server": { crearClienteServidor: async () => supabase },
    "@/lib/sesion": { obtenerSesion: async () => ({ orgId: "organizacion", rol: "gerente_empresa" }) },
    "@/lib/sesion-roles": { empresaSoloLectura: () => false },
    "@/lib/permisos-portal": { puedePortal: () => permiso },
    "@/lib/fecha": { hoyCaracas: () => "2027-01-01" },
    "@/lib/proxima-evaluacion": calendario, "@/lib/retorno-vacacional": retorno, "@/lib/aptitud-contexto": contexto,
  };
  const portal = {};
  Function("exports", "require", js)(portal, id => deps[id] ?? {});
  return { ...portal, enviadas };
}

const citas = Array.from({ length: 200 }, (_, i) => ({
  id: "cita" + i, propuesta_fecha: "2027-01-12",
  nota_empresa: retorno.notaConRetorno("Anotación previa", i % 2 ? "2027-01-22" : "2027-01-23"),
}));

test("una respuesta por lote conserva la propuesta de cada persona y no mezcla fechas", async () => {
  const p = aislar(citas);
  assert.equal((await p.responderPropuesta(citas.map(c => c.id), { aceptar: true, nota: "Confirmo" })).ok, true);
  assert.equal(p.enviadas.length, citas.length);
  for (const [i, r] of p.enviadas.entries()) {
    assert.equal(r.p_cita, citas[i].id);
    assert.equal(r.p_nota, citas[i].nota_empresa.replace("Anotación previa", "Confirmo"));
  }
});

test("no queda una fecha de retorno anterior a una nueva propuesta ni se modifica un lote incompleto", async () => {
  const p = aislar(citas);
  assert.equal((await p.responderPropuesta(["cita0"], { aceptar: false, fecha: "2027-02-01", nota: "Cambio" })).ok, true);
  assert.equal(p.enviadas[0].p_nota, "Cambio");
  for (const ids of [["cita0", "otra"], ["cita0", "cita0"]]) {
    assert.equal((await p.responderPropuesta(ids, { aceptar: true, nota: "Aceptar" })).ok, false);
  }
  assert.equal(p.enviadas.length, 1);
  assert.equal((await aislar(citas, false).responderPropuesta(["cita1"], { aceptar: true })).ok, false);
});

test("antes de registrar cita o trabajador se exige motivo compatible y regreso posterior", async () => {
  for (const [codigo, fecha] of [["PREV", "2027-01-10"], ["PREV", "2027-02-29"], ["EGR", "2027-01-25"]]) {
    const p = aislar([], true, codigo);
    const form = new FormData();
    form.set("trabajador_id", "persona");
    form.set("motivo_id", "motivo");
    form.set("fecha", "2027-01-11");
    form.set("fecha_postvacacional", fecha);
    const r = await p.solicitarCita(null, form);
    assert.equal(r.ok, false);
    assert.match(r.mensaje, /vacacional/);
    assert.equal(p.enviadas.length, 0);
  }
});
