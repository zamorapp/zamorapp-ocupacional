import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const { autorizacionDeConsulta, verificarDuplicado } =
  await createJiti(import.meta.url).import("../../src/lib/autorizacion-consulta.ts");

const copia = {
  id: "nueva", estado: "borrador", revision: 1, duplicada_de: "origen",
  autoriza_paciente: true, creado_en: "demo1", actualizado_en: "demo1",
};

test("Abrir un clon no presupone permiso y volver a abrirlo conserva una decisión propia", () => {
  assert.equal(autorizacionDeConsulta(copia), false);
  for (const cambio of [{ actualizado_en: "demo2" }, { duplicada_de: null }, { estado: "firmada" }, { revision: 2 }]) {
    assert.equal(autorizacionDeConsulta({ ...copia, ...cambio }), true);
  }
  assert.equal(autorizacionDeConsulta({ ...copia, autoriza_paciente: false, actualizado_en: "demo2" }), false);
});

function simular(fila, resultado) {
  const pasos = [];
  const sb = { from(tabla) {
    assert.equal(tabla, "consultas");
    const filtros = {};
    pasos.push(filtros);
    return {
      select() { return this; },
      update(datos) { assert.deepEqual(datos, { autoriza_paciente: false }); return this; },
      eq(k, v) { filtros[k] = v; return this; },
      async maybeSingle() { return { data: pasos.length === 1 ? fila : resultado }; },
    };
  } };
  return { sb, pasos };
}

test("Solo se limpia el permiso heredado por el clon, acotado a organización, consulta y hora original", async () => {
  const { sb, pasos } = simular(copia, { id: copia.id, autoriza_paciente: false });
  assert.equal(await verificarDuplicado(sb, "equipo", "origen", "nueva"), true);
  assert.deepEqual(pasos[1], { org_id:"equipo", id:"nueva", duplicada_de:"origen", estado:"borrador", revision:1,
    creado_en:"demo1", actualizado_en:"demo1", autoriza_paciente:true });
  for (const dato of [null, { ...copia, actualizado_en:"demo2" }, { ...copia, autoriza_paciente:false }]) {
    const caso = simular(dato);
    assert.equal(await verificarDuplicado(caso.sb, "equipo", "origen", "nueva"), dato?.autoriza_paciente === false);
    assert.equal(caso.pasos.length, 1);
  }
  assert.equal(await verificarDuplicado(simular(copia, null).sb, "equipo", "origen", "nueva"), false);
  assert.equal(await verificarDuplicado(simular(copia).sb, "equipo", "origen", "origen"), false);
});
