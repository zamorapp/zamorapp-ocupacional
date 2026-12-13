import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

function banco(datos, fallo = false) {
  const server={from(tabla){
    assert.equal(tabla,"ordenes_evaluacion");
    let filas=datos.slice();
    return {
      select(){return this;},
      eq(k,v){filas=filas.filter(f=>f[k]===v);return this;},
      gte(k,v){filas=filas.filter(f=>Date.parse(f[k])>=Date.parse(v));return this;},
      lt(k,v){filas=filas.filter(f=>Date.parse(f[k])<Date.parse(v));return this;},
      order(){return this;},
      range(inicio,fin){return fallo?{error:{message:"Fallo de ensayo"}}:{data:filas.slice(inicio,fin+1)};},
    };
  }};
  const dependencias=new Map([["server-only",{}],["@/lib/config",{supabaseConfigurado:true}],
    ["@/lib/supabase/server",{crearClienteServidor:async()=>server}]]);
  for(const nombre of ["fecha","ordenes"]){
    const codigo=readFileSync(new URL("../../src/lib/"+nombre+".ts",import.meta.url),"utf8");
    const js=ts.transpileModule(codigo,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const salida={};
    Function("exports","require",js)(salida,k=>{assert.ok(dependencias.has(k));return dependencias.get(k);});
    dependencias.set("@/lib/"+nombre,salida);
  }
  return dependencias.get("@/lib/ordenes");
}

test("el listado de órdenes incluye más de 300 y la última fracción del día sin mezclar empresas",async()=>{
  const filas=Array.from({length:501},(_,i)=>({numero:i,id:String(i),empresa_id:"A",creado_en:"2026-03-31T23:59:59.500-04:00",citas:[]}));
  filas.push({...filas[0],empresa_id:"B"},{...filas[0],creado_en:"2026-04-01T00:00:00-04:00"});
  const ordenes=await banco(filas).listarOrdenes("A","2026-03-01","2026-03-31");
  assert.equal(ordenes.length,501);
  assert.equal(new Set(ordenes.map(o=>o.id)).size,501);
});
test("una lectura fallida no produce una lista vacía",async()=>{
  await assert.rejects(banco([],true).listarOrdenes("A","2026-03-01","2026-03-31"),/órdenes/);
});
test("relación semanal entre años y febrero bisiesto",()=>{
  const {rangoRelacion}=banco([]);
  const semana=rangoRelacion({periodo:"semana",fecha:"2026-12-31"});
  assert.equal(semana.desde,"2026-12-28");assert.equal(semana.hasta,"2027-01-03");
  assert.equal(rangoRelacion({mes:"2028-02"}).hasta,"2028-02-29");
});
