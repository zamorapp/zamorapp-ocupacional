import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const jiti = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { BOTONES_BIENESTAR, temasBienestar, TEMAS } = await jiti.import("../../src/lib/bienestar.ts");
const { buscarBienestar } = await jiti.import("../../src/lib/buscar-bienestar.ts");
const { FUENTES_BIENESTAR } = await jiti.import("../../src/lib/fuentes-bienestar.ts");
const { conVersion, hojaEditable, alarmasQuitadas, soloDeLaHoja } = await jiti.import("../../src/lib/hojas-version.ts");
const claves = (t) => buscarBienestar(t).flatMap(a => a.claves);

test("cada ficha tiene área única, hoja editable y bibliografía con enlace y alcance", () => {
  const inventario = BOTONES_BIENESTAR.map(t => t.clave).sort();
  assert.deepEqual(claves("").sort(), inventario);
  assert.deepEqual(Object.keys(FUENTES_BIENESTAR).sort(), inventario);
  assert.ok(!buscarBienestar("").some(a => a.titulo === "Otros"));
  for (const clave of inventario) {
    assert.equal(hojaEditable("bienestar-" + clave)?.clave, clave);
    assert.deepEqual(temasBienestar(clave), [clave]);
    const fuentes = FUENTES_BIENESTAR[clave];
    assert.ok(fuentes.length > 0, clave);
    for (const f of fuentes) {
      assert.equal(new URL(f.url).protocol, "https:", clave);
      assert.ok(f.titulo && f.aporte && f.entidad, clave);
    }
  }
});

test("se encuentran los cuatro puestos y se conservan los atajos anteriores", () => {
  assert.equal(claves("higiene postural").length, 4);
  for (const [q, clave] of [
    ["OFICINA   higiene", "postura-oficina"], ["computadora", "postura-oficina"], ["banco de trabajo", "postura-taller"],
    ["almacen", "postura-almacen"], ["cajas", "postura-almacen"], ["trabajos en general", "postura-general"],
    ["sUeNo", "insomnio"], ["esguinse rodila", "esguince-rodilla"], ["pausas", "pausas"],
  ]) assert.ok(claves(q).includes(clave), q);
  assert.deepEqual(claves("ZZZ-nosuchtopic"), []);
});

test("cada escena conserva sus tres pasos editables y su alarma, sin cruzarlos entre puestos", () => {
  for (const t of TEMAS.filter(t => t.clave.startsWith("postura-"))) {
    const h = hojaEditable("bienestar-" + t.clave);
    assert.equal(t.grupos.length, 4);
    assert.equal(t.grupos[3].alarma, true);
    assert.ok(alarmasQuitadas(h, { [t.clave + "-3"]: [] }));
    const k = t.clave + "-1";
    const v = { [k]: ["ajuste de la organización"] };
    assert.deepEqual(soloDeLaHoja(h, { ...v, "cuello-1": ["otro tema"], saludo: "otro" }), v);
    assert.deepEqual(conVersion({ [h.codigo]: v }, { temas: [t.clave] }), v);
    const ajustes = { [k]: ["ajuste individual"] };
    assert.deepEqual(conVersion({ [h.codigo]: v }, { temas: [t.clave] }, ajustes), ajustes);
  }
});
