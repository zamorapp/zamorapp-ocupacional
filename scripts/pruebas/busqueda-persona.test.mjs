import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import { createClient } from "@supabase/supabase-js";
const jiti = createJiti(import.meta.url);
const { prepararBusquedaPersona, indicePersona, coincidePersona, filtroPersona } = await jiti.import("../../src/lib/busqueda-persona.ts");
const { consultarTrabajadores } = await jiti.import("../../src/lib/busqueda-trabajadores.ts");
const { buscarPacientes } = await jiti.import("../../src/lib/movil/datos.ts");

test("nombres y apellidos parciales, en distinto orden y con o sin tildes", () => {
  const indice = indicePersona("Nicolás José", "Núñez Rivera", "V-00.000.123");
  for (const q of ["Nicolás", "nicolas nunez", "RIV   nico", "José, Núñez", "V-00 000 123", "00000123"]) {
    assert.ok(coincidePersona(indice, prepararBusquedaPersona(q)), q);
  }
  for (const q of ["nicolas Pérez", "%.*", "0000124"]) assert.equal(coincidePersona(indice, prepararBusquedaPersona(q)), false);
});

test("la consulta al servidor aplica empresa y todas las palabras antes de paginar y conserva homónimos", async () => {
  const llamadas = [];
  const supabase = createClient("https://prueba.invalid", "demo", { global: { fetch: async (url) => {
    const p = new URL(url).searchParams;
    llamadas.push(p);
    const inicio = Number(p.get("offset"));
    const filas = Array.from({ length: 26 }, (_, i) => ({ id: String(i), nombres: "Nicolás José", apellidos: "Núñez", estado: "activo", empresas: null }));
    return Response.json(filas.slice(inicio, inicio + Number(p.get("limit"))));
  } } });
  const ids = [];
  for (let i = 0; i < 3; i++) {
    const r = await consultarTrabajadores(supabase, "nicolas nunez", "prueba", i);
    assert.equal(r.hayMas, i !== 2);
    ids.push(...r.resultados.map((t) => t.id));
    const p = llamadas[i];
    assert.equal(p.get("empresa_id"), "eq.prueba");
    assert.equal(p.get("order"), "apellidos.asc,nombres.asc,id.asc");
    assert.equal(p.get("limit"), "13");
    assert.match(p.get("or"), /^\(and\(or\(nombres\.imatch\..+,apellidos\.imatch\..+\),or\(nombres\.imatch\..+,apellidos\.imatch\..+\)\)\)$/);
  }
  assert.equal(ids.length, 26);
  assert.equal(new Set(ids).size, 26);
  for (const q of ["", ".", "%%%***", "12", "a".repeat(121)]) assert.equal(filtroPersona(q), null);
  assert.equal(filtroPersona("V-00.000.123").cedula, filtroPersona("00000123").cedula);
  assert.doesNotMatch(filtroPersona("Ana%.*(\")").nombres, /[%*"]/);
});

test("móvil encuentra una coincidencia exacta al final del lote y la descarta al salir de la copia", () => {
  const personas = new Map();
  for (let i = 0; i < 121; i++) personas.set(String(i), { id: String(i), nombres: "Nicolás José", apellidos: "Núñez", cedula: "V-1234" + i });
  const m = { tabla: nombre => nombre === "public.trabajadores" ? personas : new Map() };
  assert.equal(buscarPacientes(m, "nunez nico").length, 121);
  assert.equal(buscarPacientes(m, "V-1234", 1).length, 1);
  assert.equal(buscarPacientes(m, "V-1234 120")[0].id, "120");
  personas.delete("120");
  assert.equal(buscarPacientes(m, "1234120").length, 0);
});
