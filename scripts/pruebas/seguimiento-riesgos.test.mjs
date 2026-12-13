import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {test} from "node:test";
import ts from "typescript";

const librerias=new Map();
for(const nombre of ["accidentes-330","seguimiento-riesgos"]){
  const codigo=readFileSync(new URL("../../src/lib/"+nombre+".ts",import.meta.url),"utf8");
  const js=ts.transpileModule(codigo,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const api={};
  Function("exports","require",js)(api,n=>librerias.get(n));
  librerias.set("./"+nombre,api);
}
const {balance330,prioridadMecanica,estadoMedida,indicadorEficacia,faltaAccion}=librerias.get("./seguimiento-riesgos");
const ntp330={nd:6,ne:3,nc:25,verificacion:{acceso:"no",barreras:"si",energia:"si",metodo:"si"},fundamento:"Observación de práctica"};
const fila={id:"m1",p:1,s:1,grupo:"mecanico",ntp330,agente:"Paso de vehículos",puesto:"Ensayo"};
const evento=(version,etapa,extras)=>({version,etapa,origen:fila,fila_id:fila.id,plazo:"2026-11-10",...extras});
const etapa=(...registros)=>estadoMedida(fila,registros,"2026-11-10");
test("una matriz baja conserva las prioridades I y II independientes de la NTP 330",()=>{
  const urgente={...fila,ntp330:{...ntp330,nd:10}};
  assert.equal(prioridadMecanica(fila),"II");
  assert.equal(prioridadMecanica(urgente),"I");
  assert.match(balance330([fila,urgente]),/nivel I\..*nivel II\./);
  assert.equal(prioridadMecanica({...fila,grupo:"fisico"}),"");
  assert.equal(prioridadMecanica({...fila,ntp330:{...ntp330,fundamento:""}}),"");
});
test("el control de cierre exige medida, jerarquía, responsable y plazo para prioridades de ambos métodos",()=>{
  const lista={...fila,medida:"Separar recorridos",tipoMedida:"ingenieria",responsable:"sst",plazo:"Inmediato"};
  for(const k of ["medida","tipoMedida","responsable","plazo"])assert.equal(faltaAccion({...lista,[k]:""}),true);
  assert.equal(faltaAccion(lista),false);
  assert.equal(faltaAccion({...fila,grupo:"fisico",p:5,s:2}),true);
  assert.equal(faltaAccion({...fila,grupo:"fisico",p:3,s:3}),false);
});
test("el plazo incluye su último día y una ejecución sigue pendiente de verificación",()=>{
  assert.equal(etapa().estado,"Sin plan");
  const plan=evento(1,"plan"), ejecucion=evento(2,"ejecucion");
  assert.equal(etapa(plan).vencida,false);
  assert.equal(etapa(plan,ejecucion).estado,"Por verificar");
  assert.equal(etapa(ejecucion,plan).siguiente,"verificacion");
  assert.equal(estadoMedida(fila,[ejecucion],"2026-11-11").vencida,true);
});
test("la eficacia solo se calcula sobre verificaciones vigentes y deja abiertos los ajustes",()=>{
  const eficacia=resultado=>etapa(evento(3,"verificacion",{resultado}));
  const buena=eficacia("eficaz");
  const incompletas=["parcial","ineficaz","inconcluso"].map(eficacia);
  assert.equal(indicadorEficacia([etapa(),etapa(evento(2,"ejecucion"))]).porcentaje,null);
  assert.ok(incompletas.every(i=>!i.eficaz && i.estado==="Requiere ajuste"));
  assert.deepEqual(indicadorEficacia([buena,...incompletas,etapa()]),{verificados:4,eficaces:1,porcentaje:25});
  assert.equal(buena.plazo,null);
});
test("la revisión de un hallazgo exige otro plan sin perder su historia ni mezclar otros riesgos",()=>{
  const bien=evento(3,"verificacion",{resultado:"eficaz"});
  const nuevo={...fila,puesto:"Otra zona"};
  const estado=estadoMedida(nuevo,[bien,evento(17,"ejecucion",{fila_id:"ajeno"})],"2026-11-11");
  assert.equal(estado.cambio,true);
  assert.equal(estado.eficaz,false);
  assert.equal(estado.version,4);
  assert.equal(estado.historial.length,1);
  assert.equal(estadoMedida(Object.fromEntries(Object.entries(fila).reverse()),[bien],"2026-11-11").eficaz,true);
});
