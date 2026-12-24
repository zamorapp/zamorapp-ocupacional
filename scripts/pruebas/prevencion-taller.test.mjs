import { test } from "node:test";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {createJiti} from "jiti";
const j=createJiti(import.meta.url,{alias:{"@/":fileURLToPath(new URL("../../src/",import.meta.url))}});
const {TALLER}=await j.import("../../src/lib/bienestar-taller.ts");
const {buscarBienestar}=await j.import("../../src/lib/buscar-bienestar.ts");
const {alternarTema}=await j.import("../../src/lib/recomendaciones-diagnostico.ts");
test("Cada riesgo del taller se encuentra por tarea y tiene referencias",()=>{
  const area=buscarBienestar("taller").find(a=>a.titulo==="Prevención en taller");
  assert.equal(new Set(area.claves).size,11);
  for(const {ficha,bibliografia} of TALLER){
    assert.ok(area.claves.includes(ficha.clave));
    assert.ok(bibliografia.length);
    assert.ok(ficha.grupos.length>=2);
  }
  for(const [texto,id] of Object.entries({esmeril:"esmeril",torno:"torno",soldadura:"soldadura",montacargas:"montacargas",camiones:"vehiculos",gruas:"izaje",escaleras:"altura",tubos:"golpes",punzocortantes:"filos"})){
    assert.ok(buscarBienestar(texto).some(a=>a.claves.includes("taller-"+id)),texto);
  }
});
test("Se pueden añadir y retirar fichas sin perder la selección previa",()=>{
  for(const {ficha} of TALLER){
    const inicial=["pausas"];
    const temas=alternarTema(inicial,ficha.clave);
    assert.ok(temas.includes(ficha.clave));
    assert.deepEqual(alternarTema(temas,ficha.clave),["pausas"]);
  }
});
