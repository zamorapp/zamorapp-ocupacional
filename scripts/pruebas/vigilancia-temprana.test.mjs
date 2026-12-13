import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";
const api = {};
const codigo = readFileSync(new URL("../../src/lib/vigilancia-temprana.ts",import.meta.url),"utf8");
Function("exports", ts.transpileModule(codigo,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(api);
const semana = (n,casos) => ({ atendidos:n, respiratorio:casos });
const analizar = (s,...base) => api.comparar([s,...base],"respiratorio");
const historia = (n,k) => Array.from({length:4},()=>semana(n,k));
test("cuatro semanas completas de referencia, denominador ponderado y cinco puntos exactos",()=>{
  const r=analizar(semana(50,5),semana(10,5),semana(30,0),semana(30,0),semana(30,0));
  assert.equal(r.referencia,0.05);
  assert.equal(r.alerta,true);
  assert.equal(r.estado,"Revisar aumento");
});
test("la referencia cero se informa solo si se cumple el mínimo de personas y diferencia",()=>{
  assert.equal(analizar(semana(100,5),...historia(10,0)).estado,"Señal nueva");
  assert.equal(analizar(semana(101,5),...historia(10,0)).alerta,false);
  assert.equal(analizar(semana(10,4),...historia(10,0)).alerta,false);
  assert.equal(analizar(semana(10,7),...historia(10,4)).alerta,false);
});
test("los bloques pequeños o ausentes nunca confirman una señal",()=>{
  for(const s of [[],historia(10,0),[semana(9,9),...historia(100,0)],[semana(50,40),...historia(9,0)]]) {
    const r=api.comparar(s,"respiratorio");
    assert.equal(r.estado,"Historia insuficiente");
    assert.equal(r.alerta,false);
  }
  assert.equal(analizar(semana(0,0),...historia(0,0)).cambio,null);
});
test("mediciones con coma decimal y presión en dos componentes, sin convertir ausencias en ceros",()=>{
  for(const v of [null,undefined,"",false,0,"n/a","90 kg","3.4.1","-1"]) assert.equal(api.lectura({peso:v},"peso"),null);
  assert.equal(api.lectura({peso:" 77,2 "},"peso"),77.2);
  assert.equal(api.lectura({ta:"120 / 80"},"sistolica"),120);
  assert.equal(api.lectura({ta:"120 / 80"},"diastolica"),80);
  assert.equal(api.lectura({ta:"120"},"sistolica"),null);
  assert.equal(api.lectura({sat:"101"},"sat"),null);
});
test("cada medida conserva fecha, signo del cambio y huecos de registro",()=>{
  const visitas=[null,65,null,68].map((peso,i)=>({fecha:"d"+i,signos_vitales:{peso}}));
  const r=api.evolucion(visitas,"peso");
  assert.equal(r.diferencia,-3);
  assert.equal(r.ultima.fecha,"d1");
  assert.equal(r.anterior.fecha,"d3");
  assert.deepEqual(r.serie.map(x=>x.valor),[null,65,null,68]);
  assert.equal(api.evolucion(visitas,"fc").diferencia,null);
});
