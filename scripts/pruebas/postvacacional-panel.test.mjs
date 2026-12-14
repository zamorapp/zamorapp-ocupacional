import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
const { armarSeguimientos, fechaPermitida } = await createJiti(import.meta.url).import("../../src/lib/postvacacional-panel.ts");

const persona = { trabajador_id: "uno", empresa_id: "A" };
const previa = { ...persona, id: "pre3", trabajadores: { nombres: "Caso", apellidos: "Ficticio", empresa_id: "A", estado: "activo" },
  empresas: { razon_social: "Prueba", activa: true, avisos_apagados: [] } };
const vis = (id, fecha, codigo = "PREV") => ({ ...persona, id, fecha, codigo });
const visitas = [vis("pre1", "2024-12-14"), vis("post1", "2025-01-03", "POSV"),
  vis("pre2", "2025-12-14"), vis("post2", "2026-01-07", "POSV"), vis("pre3", "2026-12-14")];
const preferencia = { ...persona, usuario_id: "medico", consulta_id: "pre3", apagada: false, fecha_manual: "2027-01-08" };
const regreso = { ...persona, desde: "2026-12-15", regreso: "2027-01-06" };
const panel = (agenda = visitas, vacaciones = [], ajustes = []) => armarSeguimientos("medico", [previa], agenda, vacaciones, ajustes);

test("sin historia suficiente indica que falta confirmar, sin inventar un día", () => {
  for (const historia of [[visitas.at(-1)], visitas.slice(2)]) {
    assert.equal(panel(historia)[0].fuente, "pendiente");
    assert.equal(panel(historia)[0].fecha, null);
  }
});

test("22 días de promedio, regreso y preferencia propia se distinguen por prioridad", () => {
  const [a] = panel();
  assert.equal(a.promedio, 22);
  assert.equal(a.fecha, "2027-01-05");
  assert.equal(a.fuente, "promedio");
  const [b] = panel(visitas, [regreso]);
  assert.equal(b.fecha, "2027-01-06");
  assert.equal(b.fuente, "regreso");
  const [c] = panel(visitas, [regreso], [preferencia]);
  assert.equal(c.fuente, "indicada");
  assert.equal(c.fecha, "2027-01-08");
  assert.equal(fechaPermitida("2027-01-05", c), false);
  assert.equal(fechaPermitida("2027-01-06", c), true);
  assert.equal(fechaPermitida("2027-02-29", c), false);
  assert.equal(fechaPermitida("2026-12-14", a), false);
  assert.equal(panel(visitas, [regreso], [{ ...preferencia, fecha_manual: "2027-01-01" }])[0].fuente, "regreso");
});

test("la postvacacional firmada no apaga la alerta, solo lo hace el propio usuario en ese ciclo", () => {
  const conPost = [...visitas, vis("post3", "2027-01-08", "POSV")];
  const apagada = { ...preferencia, apagada: true };
  assert.equal(panel(conPost)[0].post, "2027-01-08");
  assert.equal(panel(conPost, [], [apagada]).length, 0);
  assert.equal(panel(conPost, [], [{ ...apagada, usuario_id: "otro" }]).length, 1);
  assert.equal(panel(conPost, [], [{ ...apagada, consulta_id: "pre1" }]).length, 1);
});

test("no mezclar empresas, trabajadores, bajas o empresas con avisos suspendidos", () => {
  for (const cambio of [{ trabajador_id: "dos" }, { empresa_id: "B" }]) {
    const otro = visitas.slice(0, 4).map(c => ({ ...c, ...cambio }));
    const [a] = panel([...otro, visitas.at(-1)], [{ ...regreso, ...cambio }]);
    assert.equal(a.fecha, null);
  }
  for (const p of [{ ...previa, trabajadores: { ...previa.trabajadores, estado: "inactivo" } },
    { ...previa, empresas: { ...previa.empresas, avisos_apagados: ["post_vacacional"] } },
    { ...previa, empresas: { ...previa.empresas, activa: false } }]) {
    assert.deepEqual(armarSeguimientos("medico", [p], visitas, [], []), []);
  }
});

test("una copia importada del mismo día no reemplaza a la prevacacional gestionable", () => {
  const [caso] = panel([vis("00-importada", "2026-12-14", "PREV"), ...visitas]);
  assert.equal(caso.id, "pre3");
  assert.equal(caso.fecha, "2027-01-05");
});
