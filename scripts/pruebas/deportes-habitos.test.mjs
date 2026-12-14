import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
const { campoVisible, conDetalle, detalleDe, editarHabito, esDeporte, estadoDeporte, formaDe, habitosNormales, resumenHabitos, todosNormales } =
  await createJiti(import.meta.url).import("../../src/lib/habitos.ts");

const deporte = { clave: "actividad_fisica", nombre: "Actividad física", valor: "" };
const otros = { clave: "cafe", nombre: "Café", valor: "" };

test("hay frecuencias desde el inicio, al practicar y cuando la actividad es regular", () => {
  for (const h of [deporte, { ...deporte, clave: "deporte" }, { ...deporte, clave: "deportes", nombre: "Deportes" },
    { ...deporte, clave: "propia", nombre: "DEPORTES" }]) {
    const forma = formaDe(h.clave, h.nombre);
    const campo = forma.campos.find(c => c.campo === "frecuencia");
    for (const detalle of [{}, { estado: "si" }, { estado: "regular" }]) assert.ok(campoVisible(campo, detalle));
    assert.equal(campo.opciones.length, new Set(campo.opciones).size);
    for (const frecuencia of ["1 vez por semana", "3 veces por semana", "6 veces por semana", "Interdiaria",
      "Todos los días", "Semanal", "Fines de semana", "Eventual", "Quincenal", "Mensual"]) {
      assert.ok(campo.opciones.includes(frecuencia));
      const resultado = editarHabito(h, { frecuencia });
      assert.equal(resultado.clave, h.clave);
      assert.equal(estadoDeporte(resultado.detalle), "si");
      assert.ok(resultado.valor.includes(frecuencia.toLowerCase()));
    }
  }
});

test("el detalle añadido sobre Regular no se pierde al resumir ni al reabrir", () => {
  const normales = habitosNormales([deporte, otros]);
  assert.ok(todosNormales(normales));
  const cambio = editarHabito(normales[0], { disciplina: "Natación", frecuencia: "3 veces por semana" });
  const guardados = JSON.parse(JSON.stringify([cambio, normales[1]]));
  assert.equal(guardados[0].detalle.estado, "regular");
  assert.equal(todosNormales(guardados), false);
  assert.match(resumenHabitos(guardados), /Natación, 3 veces por semana/);
  assert.equal(detalleDe(guardados[0]).frecuencia, "3 veces por semana");
  assert.equal(normales[0].valor, "Actividad física regular");
});

test("Sedentario y quitar el estado descartan los datos deportivos incompatibles y conservan la nota", () => {
  const activo = conDetalle(deporte, { estado: "si", disciplina: "Caminata", frecuencia: "Semanal", nota: "Nota previa" });
  for (const estado of ["no", undefined]) {
    const editado = editarHabito(activo, { estado });
    assert.equal(editado.detalle.frecuencia, undefined);
    assert.equal(editado.detalle.disciplina, undefined);
    assert.equal(editado.detalle.nota, "Nota previa");
    assert.equal(editado.valor, estado === "no" ? "Sedentario. Nota previa" : "Nota previa");
  }
});

test("las listas personalizadas conservan su identificación y el texto anterior", () => {
  const anterior = { clave: "x_53", nombre: "Deportes", valor: "Dato previo" };
  const nuevo = editarHabito(anterior, { frecuencia: "Mensual" });
  assert.equal(nuevo.clave, anterior.clave);
  assert.match(nuevo.valor, /mensual\. Dato previo$/);
  assert.equal(esDeporte(otros), false);
  assert.equal(formaDe("otra", "Aficiones"), undefined);
  assert.equal(editarHabito(otros, { estado: "si", cantidad: "1 taza" }).valor, "Consume 1 taza al día");
});

test("no recupera campos ocultos de consultas anteriores ni pierde texto libre con detalle vacío", () => {
  const viejo = { ...deporte, detalle: { estado: "regular", disciplina: "Fútbol", frecuencia: "Semanal" },
    valor: "Actividad física regular" };
  assert.deepEqual(detalleDe(viejo), { estado: "regular" });
  assert.ok(todosNormales([viejo]));
  assert.equal(editarHabito(viejo, { nota: "Prueba" }).valor, "Actividad física regular. Prueba");
  assert.equal(viejo.detalle.disciplina, "Fútbol");
  const libre = { clave: "otra", nombre: "Deportes", valor: "Dato anterior", detalle: {} };
  assert.match(editarHabito(libre, { frecuencia: "Mensual" }).valor, /mensual\. Dato anterior$/);
});

test("borrar el único dato no declara que practica si no lo indicó el profesional", () => {
  for (const cambio of [{ frecuencia: "Mensual" }, { disciplina: "Caminata" }]) {
    const directo = editarHabito(deporte, cambio);
    const borrar = { [Object.keys(cambio)[0]]: undefined };
    assert.equal(editarHabito(directo, borrar).valor, "");
    const explicito = editarHabito({ ...deporte, detalle: { estado: "si" } }, cambio);
    assert.equal(editarHabito(explicito, borrar).valor, "Practica actividad física");
  }
});
