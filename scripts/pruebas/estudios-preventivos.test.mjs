import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { evaluar330, limpiar330, pendiente330 } = await jiti.import("../../src/lib/accidentes-330.ts");
const { APARTADOS, nivel, codigo, puntajes } = await jiti.import("../../src/lib/psicosocial.ts");
const { analizarPlan, protegerDesglose } = await jiti.import("../../src/lib/analisis-psicosocial.ts");
const registro = { fundamento: "Escenario simulado", verificacion: { acceso: "si", barreras: "si", energia: "na", metodo: "si" } };

test("NTP 330 · los 48 casos numéricos de los cuadros 5 a 7 y las cuatro prioridades", () => {
  const valores = [2, 4, 6, 8, 6, 12, 18, 24, 10, 20, 30, 40];
  // Columnas ND 2, 6 y 10, cada una con NE 1 a 4. Prioridades verificadas por intervalos.
  const intervenciones = {
    10: [4,3,3,3,3,3,2,2,3,2,2,2],
    25: [3,3,2,2,2,2,2,1,2,2,1,1],
    60: [3,2,2,2,2,1,1,1,1,1,1,1],
    100: [2,2,1,1,1,1,1,1,1,1,1,1],
  };
  for (const nc of [10,25,60,100]) {
    let i = 0;
    for (const nd of [2,6,10]) for (const ne of [1,2,3,4]) {
      const r = evaluar330({ ...registro, nd, ne, nc });
      assert.equal(r.estado, "valorado");
      assert.equal(r.np, valores[i]);
      assert.equal(r.nr, valores[i] * nc);
      assert.equal(r.nivel, "I II III IV".split(" ")[intervenciones[nc][i] - 1]);
      assert.equal(r.probabilidad, ["baja","baja","media","media","media","alta","alta","muy alta","alta","alta","muy alta","muy alta"][i++]);
    }
  }
});
test("NTP 330 · aceptable sin asignar cero, sin arrastrar puntuaciones y sin controles contradictorios", () => {
  const a = limpiar330({ ...registro, nd: "A", ne: 4, nc: 100 });
  assert.equal(a.ne, null);
  assert.equal(a.nc, null);
  assert.deepEqual(evaluar330(a), { estado: "aceptable" });
  assert.equal(evaluar330({ ...a, verificacion: { ...a.verificacion, acceso: "no" } }).estado, "pendiente");
});
test("NTP 330 · no acepta niveles arbitrarios ni un estudio incompleto", () => {
  const ejemplo = { ...registro, nd: 10, ne: 4, nc: 100 };
  for (const mal of [{nd:0},{nd:4},{nd:"10"},{nc:40},{ne:5},{ne:0},{fundamento:"  "},{verificacion:{}},{verificacion:{...registro.verificacion, energia:"xx"}}]) {
    const ntp330 = { ...ejemplo, ...mal };
    assert.equal(pendiente330({ grupo: "mecanico", ntp330 }), true);
    assert.equal(evaluar330(ntp330).nr, undefined);
  }
  assert.equal(pendiente330({ grupo: "mecanico" }), false);
  assert.equal(pendiente330({ grupo: "fisico", ntp330: {} }), false);
  assert.equal(limpiar330({ fundamento: "x".repeat(950) }).fundamento.length, 800);
});
test("CoPsoQ-istas21 2010 · 38 ítems, tres inversiones y cada entero de los seis intervalos originales", () => {
  const puntos = [[7,11,24],[18,25,40],[4,9,16],[24,31,40],[2,6,16],[9,12,16]];
  assert.deepEqual(APARTADOS.flatMap((a) => a.preguntas.map(q => q.n)), Array.from({ length:38 }, (_,i) => i+1));
  for (let i=1;i<=38;i++) for(let v=0;v<=4;v++) assert.equal(codigo(i,v),[3,27,37].includes(i)?v:4-v);
  for (const [i,[bajo,medio,max]] of puntos.entries()) {
    for(let v=0;v<=max;v++) {
      const grupo = v <= bajo ? 0 : v <= medio ? 1 : 2;
      assert.equal(nivel(i+1,v), i % 2 ? 2-grupo : grupo);
    }
  }
  assert.deepEqual(puntajes(Array(38).fill(0)), [20,40,16,36,16,12]);
  for(const x of [Array(38),Array(37).fill(1),Array(38).fill(1.5),Array(38).fill(null),Array(38).fill(-1),Array(38).fill(5)]) assert.equal(puntajes(x),null);
});
const dimensiones = (n, rojo) => Array.from({ length:6 }, (_,i)=>({ apartado:i+1,verde:n-rojo,amarillo:0,rojo,media:4 }));
const grupo = (id,n,rojo) => ({ id, nombre:id, n, dimensiones:dimensiones(n,rojo) });
const res = { total:12, minimo:5, suficiente:true, abierta:false, dimensiones:dimensiones(12,6), grupos:[grupo("A",6,4),grupo("B",6,2)] };
test("Anonimato · sin resultados durante la recogida ni por debajo del mínimo", () => {
  for (const dato of [{abierta:true},{suficiente:false},{minimo:13},{dimensiones:[]},{minimo:1},{abierta:undefined}]) {
    const r = protegerDesglose({ ...res,...dato });
    assert.equal(r.suficiente,false);
    assert.equal(r.dimensiones,undefined);
    assert.deepEqual(analizarPlan(r,[]),[]);
  }
});
test("Anonimato · se suprimen complementos y residuos que permiten inferir grupos pequeños", () => {
  for(const grupos of [[grupo("A",10,4)],[grupo("A",5,2),grupo("B",5,2)],[grupo("A",3,2),grupo("B",9,4)]]) {
    const r = protegerDesglose({ ...res,grupos });
    assert.deepEqual(r.grupos,[]);
    assert.equal(r.dimensiones.length,6);
  }
});
test("Análisis · diferencia con el conjunto y planes sin responsable o plazo", () => {
  const plan = analizarPlan(res,[{ apartado:1,medida:"Reorganizar",responsable:"Servicio",plazo:"15 días" },{apartado:2,medida:"Revisar",responsable:"",plazo:"20 días"}]);
  assert.equal(plan.length,6);
  assert.deepEqual(plan[0].comparar.map(x=>x.diferencia),[17,-17]);
  assert.deepEqual(plan.slice(0,3).map(x=>x.estado),["Plan definido","Falta responsable o plazo","Sin medida"]);
});

const { MEDICIONES, revisarMedicion, resumenAmbiente, ambientePendiente } = await jiti.import("../../src/lib/riesgos-puesto.ts");
test("Ambiente · la lectura puntual nunca se convierte en un promedio diario y el valor de referencia se incluye", () => {
  const ruido = MEDICIONES.find((m) => m.clave === "ruido");
  const mediciones = { ruido:85, lux:350, humedad:50 };
  assert.equal(revisarMedicion({ mediciones },ruido), "Sin promedio de 8 h");
  assert.equal(revisarMedicion({ mediciones, tipoRuido:"puntual" },ruido), "Sin promedio de 8 h");
  assert.equal(revisarMedicion({ mediciones, tipoRuido:"twa8" },ruido), "Revisar");
  const resumen = resumenAmbiente([{mediciones}, {mediciones,tipoRuido:"twa8"},{mediciones:{ruido:84},tipoRuido:"twa8"},{}]);
  const fila = resumen.find((m) => m.clave === "ruido");
  assert.deepEqual([fila.enBanda,fila.revisar,fila.sinComparar],[1,1,2]);
  assert.equal(resumen.find((m)=>m.clave==="temp").sinComparar,4);
});
test("Ambiente · detecta humedad imposible, iluminancia negativa y números no finitos", () => {
  for(const mediciones of [{humedad:101},{humedad:-2},{lux:-1},{temp:NaN}]) assert.ok(ambientePendiente({mediciones}));
  assert.equal(ambientePendiente({ mediciones:{humedad:100,lux:0} }),false);
  assert.equal(ambientePendiente({}),false);
});
