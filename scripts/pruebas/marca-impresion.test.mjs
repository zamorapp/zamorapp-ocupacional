import {test} from "node:test";
import assert from "node:assert/strict";
import {createJiti} from "jiti";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {fileURLToPath} from "node:url";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import {SearchParamsContext} from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
globalThis.React=React;
const j=createJiti(import.meta.url,{jsx:true,alias:{"server-only":fileURLToPath(new URL("./puerta-agentes.vacio.mjs",import.meta.url)),"@/":fileURLToPath(new URL("../../src/",import.meta.url))}});
const {documentoDePrueba}=await j.import("../../src/lib/documentos-prueba.ts");
const docs=await j.import("../../src/app/imprimir/documentos.tsx");
const {Bienestar}=await j.import("../../src/app/imprimir/bienestar.tsx");
const {Membrete}=await j.import("../../src/app/imprimir/componentes.tsx");
const {logoServicio}=await j.import("../../src/lib/marca-impresion.ts");
const nombre="OcupaVida Salud Ocupacional";
const render=(C,d)=>renderToStaticMarkup(React.createElement(SearchParamsContext.Provider,{value:new URLSearchParams()},React.createElement(AppRouterContext.Provider,{value:{}},React.createElement(C,{d,temas:["pausas"]}))));
for (const C of [docs.Recipe,docs.Informe,docs.Constancia,docs.Orden,docs.Referencia,docs.ConstanciaAtencion,Bienestar]){
  test("Logo vectorial incrustado en "+C.name,()=>{
    const d=documentoDePrueba("normal");
    d.org.nombre=nombre;
    d.org.logo="logo-anterior";
    const html=render(C,d);
    assert.ok(html.includes("data:image/svg+xml;charset=utf-8,"));
    assert.ok(!html.includes("logo-anterior"));
  });
}
test("Respeta otras marcas, la empresa y el papel membretado",()=>{
 const d=documentoDePrueba("normal");
 d.org.nombre=nombre;
 d.org.logo=null;
 d.empresa.logo="empresa-ficticia";
 assert.equal(logoServicio("Otra entidad","original"),"original");
 assert.ok(render(Membrete,d).includes("empresa-ficticia"));
 assert.ok(render(Membrete,d).includes("data:image/svg+xml;charset=utf-8,"));
 assert.ok(!render(Membrete,{...d,sin:["membrete"]}).includes("<img"));
});
