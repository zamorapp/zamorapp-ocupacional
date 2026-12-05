import fs from 'node:fs';
import path from 'node:path';
import Module, {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import react from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {compile} from '@tailwindcss/node';
import puppeteer from 'puppeteer-core';
const requireLocal=createRequire(import.meta.url);
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(__dirname,'..'), src=path.join(root,'src/app/imprimir/factura/[id]/factura-forma-libre.tsx'),cssFile=path.join(root,'src/app/globals.css');
const raw=fs.readFileSync(src,'utf8'), fake=()=>null;
function cargar(file){const m=new Module(file);m.paths=requireLocal.resolve.paths("react");const base=m.require.bind(m);m.require=id=>{
 if(id==='@/lib/escritorio')return {enEscritorio:()=>false};
 if(id.startsWith('@/lib/'))return cargar(path.join(root,'src',id.slice(2)+'.ts'));
 if(id==='next/navigation')return {useRouter:()=>({})};
 if(id.includes('acciones'))return {};
 if(id==='../../barra')return {BarraImpresion:fake};
 if(id==='next/link')return fake;
 if(id.includes('components/ui')||id==='lucide-react')return new Proxy({},{get:()=>fake});return base(id)};
 m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);return m.exports;}
const {FacturaFormaLibre}=cargar(src),{medirTalonario}=cargar(path.join(root,'src/lib/talonario.ts'));
(async()=>{const dir=process.argv[2];if(!dir)throw Error('Falta carpeta de salida');const info=process.argv[3]?fs.readFileSync(process.argv[3],'utf8').trim():'Titular de prueba · ID DEMO\nBanco de Venezuela, cta. cte. DEMO-A\nBanesco, cta. cte. DEMO-B\nPago móvil DEMO-C';
 const cc=await compile(fs.readFileSync(cssFile,'utf8'),{base:path.dirname(cssFile),onDependency:()=>{}});const css=cc.build(raw.match(/[^\s"'{}`<>]+/g)||[]);
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
 try {const pg=await browser.newPage();await pg.setViewport({width:1280,height:900});
 for(const variante of ['un-renglon','habitual','nombre-largo','larga','sin-cuentas']){const items=[[5,'Evaluación médica pre-empleo',30],[5,'Evaluación pre y post vacacional',30],[1,'Evaluación de egreso',30],[4,'Trabajadores del proyecto industrial de mantenimiento en la sede regional',35],[1,'Informe de vigilancia epidemiológica del primer trimestre de 2026 – Proyecto de mantenimiento industrial',220],[4,'Consulta de medicina general',30]].map(([cantidad,descripcion,precioUsd])=>({cantidad,descripcion,precioUsd,detalle:''}));
 if(variante==='un-renglon') items.splice(1);
 if(variante==='larga')for(let i=0;i<29;i++)items.push({cantidad:1,descripcion:'Servicio de prueba diferente '+i,precioUsd:20,detalle:''});
 const c={id:'prueba',numero:0,empresa:variante==='nombre-largo'?'COMPAÑÍA DE SERVICIOS INDUSTRIALES Y MANTENIMIENTO INTEGRAL DE PLANTAS DEL ORIENTE, C.A.':'EMPRESA DE PRUEBA',rif:'J-00000000-0',fecha:'2026-12-03',desde:'2026-11-01',hasta:'2026-12-03',numeroFacturaFiscal:'000000',estado:'emitida',ivaPct:0,igtfPct:0,tasaBcv:934.2954,items};
 const html=renderToStaticMarkup(react.createElement(FacturaFormaLibre,{cobro:c,direccion:'Domicilio de prueba',telefono:'',sugerido:'',editable:false,hoy:c.fecha,tasas:[{fecha:c.fecha,tasa:c.tasaBcv}],datosPago:variante==='sin-cuentas'?'':info,condiciones:'Los pagos en bolívares se calculan a la tasa oficial del Banco Central de Venezuela vigente el día del pago. Se acepta Binance Pay, pago móvil o transferencia bancaria. Si aplica retención de ISLR, envíe el comprobante.'}));
 await pg.setContent('<!doctype html><meta charset="utf-8"><style>'+css+'</style>'+html);await pg.emulateMediaType('print');await pg.evaluate(()=>document.fonts.ready);await pg.addScriptTag({content:'window.medirTalonario='+medirTalonario.toString()});
 const v=await pg.evaluate(()=>{const s=document.querySelector('.talonario-hoja'),e=s.querySelector('[data-compacto]');const referencia=s.getBoundingClientRect();const t=document.createElement('small');t.textContent='PRUEBA DE ALINEACIÓN · PAPEL COMÚN · SIN VALIDEZ FISCAL';t.style.cssText='display:block;font:bold 8pt Arial;line-height:1.15';const periodo=s.querySelector('.fl-empresa .col-span-2');periodo.style.cssText='display:flex;align-items:baseline;justify-content:space-between;column-gap:2mm;flex-wrap:wrap';periodo.append(t);const m=window.medirTalonario(e,93);const mm=x=>Math.round(x*25.4/96*10)/10;const título=s.querySelector('.fl-numero');const tabla=s.querySelector("table").getBoundingClientRect(), total=s.querySelector(".fl-totales").getBoundingClientRect(), notas=s.querySelector(".fl-notas").getBoundingClientRect();const razon=s.querySelector('.fl-razon').getBoundingClientRect(), rif=s.querySelector('.fl-rif').getBoundingClientRect(); const celdas=s.querySelectorAll('tbody tr td:nth-child(2)');const negrita=s.querySelector('.fl-notas strong em');if(!negrita||getComputedStyle(negrita).fontWeight!=='700'||getComputedStyle(negrita).fontStyle!=='italic'||negrita.textContent.includes('ISLR'))throw Error('Estilo de la condición de pago');const datos={rifBajo:rif.top>=razon.bottom-1,distanciaRif:mm(rif.left-razon.right),primeraFila:mm(parseFloat(getComputedStyle(celdas[0]).paddingTop)-(celdas[1]?parseFloat(getComputedStyle(celdas[1]).paddingTop):1)),ptTotal:parseFloat(getComputedStyle(s.querySelector('.fl-total')).fontSize)*.75,ptExento:parseFloat(getComputedStyle(s.querySelector('.fl-importe')).fontSize)*.75,separacionTotal:mm(total.top-tabla.bottom),separacionNotas:mm(notas.top-total.bottom),partes:[...e.children].map(el=>[el.tagName,mm(el.getBoundingClientRect().height),getComputedStyle(el).fontSize,getComputedStyle(el).lineHeight]),...m,ancho:mm(referencia.width),empresaY:mm(s.querySelector(".fl-empresa").getBoundingClientRect().top-referencia.top),tituloX:mm(título.getBoundingClientRect().left-referencia.left),tituloY:mm(título.getBoundingClientRect().top-referencia.top),fin:mm(e.getBoundingClientRect().bottom-referencia.top),bancos:s.querySelectorAll('.fl-cuentas span').length};s.dataset.desborde=m.desborde?'1':'0';datos.oculto=getComputedStyle(s).display==='none';return datos});
 console.log(variante,JSON.stringify(v));assert.equal(v.ancho,206);assert.equal(v.rifBajo,variante==="nombre-largo");if(!v.rifBajo)assert(Math.abs(v.distanciaRif-2)<.15);assert.equal(v.primeraFila,1);assert.equal(v.ptTotal,10.5);assert.equal(v.ptExento,9);assert(v.separacionTotal>=(v.compacto?1.85:5.35));if(variante==="un-renglon")assert(v.separacionTotal>25);assert(Math.abs(v.separacionNotas-1.7)<.15);assert(v.tituloX>12);assert.equal(v.empresaY,33);assert(Math.abs(v.tituloY-v.empresaY)<2);assert.equal(v.desborde,variante==='larga');assert.equal(v.oculto,variante==='larga');
 if(!v.desborde){assert(Math.abs(v.fin-126)<.15);assert.equal(v.bancos,variante==='sin-cuentas'?0:2);if(['un-renglon','habitual','nombre-largo'].includes(variante))await pg.pdf({path:path.join(dir,variante==='habitual'?'Prueba-talonario-A4.pdf':variante==='un-renglon'?'Prueba-talonario-un-renglon-A4.pdf':'Prueba-talonario-empresa-larga-A4.pdf'),preferCSSPageSize:true,displayHeaderFooter:false,printBackground:true})}
 if(variante==='habitual'){
   const medidas=await pg.evaluate(()=>{
     const hoja=document.querySelector('.talonario-hoja');
     const original=hoja.getBoundingClientRect();
     if(hoja.dataset.perfil!=='a4'||getComputedStyle(hoja).page!=='talonarioa4')throw Error('Perfil inicial incorrecto');
     hoja.dataset.perfil='normal';
     const hp=hoja.getBoundingClientRect();
     return [getComputedStyle(hoja).page,Math.round((hp.left-original.left)*25.4/96*10)/10,hp.width===original.width,hp.top===original.top];
   });
   assert.deepEqual(medidas,['formalibre',-2,true,true]);
   await pg.pdf({path:path.join(dir,'Prueba-talonario-original.pdf'),preferCSSPageSize:true,displayHeaderFooter:false,printBackground:true});
 }
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
