// Prueba local aislada de la vista del profesional. El archivo se crea en memoria, sin firmas reales.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const port=Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port>0 && port<65536);
const origin="http://127.0.0.1:"+port;
const original=await PDFDocument.create();
const hoja=original.addPage([612,792]);
hoja.drawText("Solo asistencia. Prueba ficticia.", {x:30,y:700,size:18});
hoja.drawText("Z", {x:35,y:100,size:42});
const bytes=Buffer.from(await original.save());
original.addPage([612,792]);
const dos=Buffer.from(await original.save());
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true,args:["--disable-background-networking","--disable-extensions","--disable-sync","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
try {
 for (const [width,modo] of [[1366,"ok"],[390,"ok"],[1366,"error"],[390,"doble"]]){
  const p=await b.newPage();
  await p.setViewport({width,height:900,isMobile:width===390,hasTouch:width===390});
  p.setDefaultTimeout(30000);
  const errores=[];
  p.on("pageerror",e=>errores.push(e.message.slice(0,100)));
  await p.setRequestInterception(true);
  p.on("request",r=>{
   if(r.url()===origin+"/acta-ficticia.pdf")return r.respond({status:modo==="error"?404:200,contentType:"application/pdf",body:modo==="doble"?dos:bytes});
   if(r.method()!=="GET"||!r.url().startsWith(origin+"/")&&!/^(data:|blob:)/.test(r.url()))return r.abort();
   return r.continue();
  });
  await p.goto(origin+"/imprimir/prueba/asistencia-original",{waitUntil:"networkidle0"});
  await p.waitForSelector("[data-asistencia-original], [role=alert]");
  assert.deepEqual(errores,[]);
  const activo=()=>p.evaluate(()=>[...document.querySelectorAll("button")].some(x=>/Imprimir o guardar PDF/.test(x.innerText)&&!x.disabled));
  assert.equal(await activo(),false);
  assert.equal(await p.$$eval("[data-firma-trabajador],[data-firma-anexo]",xs=>xs.length),0);
  if(modo==="ok"){
    await p.waitForSelector("[data-asistencia-original] img");
    assert.equal(await p.$eval("[data-asistencia-original] img",x=>x.naturalHeight),1980);
    await p.click("aside input[type=checkbox]");
    await p.waitForFunction(()=>[...document.querySelectorAll("button")].some(x=>/Imprimir o guardar PDF/.test(x.innerText)&&!x.disabled));
    const pdf=await getDocument({data:new Uint8Array(await p.pdf({preferCSSPageSize:true,printBackground:true}))}).promise;
    assert.ok(pdf.numPages>=2);
    const last=await pdf.getPage(pdf.numPages);
    const txt=(await last.getTextContent()).items.map(x=>x.str).join(" ");
    assert.match(txt.replace(/\s+/g," "),/Constancia original de asistencia/);
    await pdf.destroy();
    await p.click("aside input[type=checkbox]");
    assert.equal(await activo(),false);
  } else {
    assert.equal(await p.$$eval("[data-asistencia-original],aside input",xs=>xs.length),0);
    await p.waitForSelector("aside [role=alert]");
  }
  console.log(width,modo,"OK");
  await p.close();
 }
} finally {await b.close()}
