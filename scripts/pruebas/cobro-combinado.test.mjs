import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
const { combinar, opcionesCobro } = await createJiti(import.meta.url).import("../../src/lib/cobro-combinado.ts");
const a = { id:"a", paciente:"Prueba", cedula:"X", fecha:"2026-01-01", precioExternoUsd:null, motivoCodigo:"RVO", cura:null };
test("una sola vinculación para los servicios elegidos de revaloración", () => {
  for (const partes of [{Consulta:"30"},{Cura:"60"},{Consulta:"30",Cura:"60"},{Consulta:"30",Cura:"60",Vendaje:"5,50","Drenaje de lesión":"4.50"}]) {
    const item=combinar(a,partes);
    assert.equal(item.consultaId,"a");
    assert.equal(item.cantidad,1);
    assert.equal(item.precioUsd,Object.values(partes).reduce((x,v)=>x+Number(v.replace(",",".")),0));
    assert.equal(item.descripcion,Object.keys(partes).join(" + "));
  }
});
test("no supone importes ni duplica la tarifa externa",()=>{
  for (const partes of [{},{Cura:"",Consulta:"30"},{Vendaje:"-1"},{Consulta:"0.009"},{Otro:"5"}]) assert.equal(combinar(a,partes),null);
  assert.equal(combinar({...a,precioExternoUsd:0},{Consulta:"20"}),null);
  assert.equal(combinar(a,{Cura:"60",Vendaje:"0"}).precioUsd,60);
  assert.equal(combinar(a,{Cura:"0,1",Vendaje:"0.20"}).precioUsd,0.3);
  const lista=opcionesCobro(a,[{id:"c",nombre:"Realización de curas",codigo:"PROC-CURA",activo:true,precioUsd:60,motivos:""}]);
  assert.equal(lista.find(o=>o.nombre==="Cura").tarifa.precioUsd,60);
  assert.equal(lista.find(o=>o.nombre==="Vendaje").tarifa,undefined);
});