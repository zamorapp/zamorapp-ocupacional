// Ejecutar solo con la prueba local habilitada. Todo es ficticio y solo vive en memoria.
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import puppeteer from "puppeteer-core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { createRequire } from "node:module";

const port = Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
const origen = "http://127.0.0.1:" + port;
const ruta = "/imprimir/prueba/conjunto?clinica=1";
const { sellarRespuesta, solicitudDe } = await createJiti(import.meta.url).import("../src/lib/firma-presencial.ts");
const { rotuloDecision } = await createJiti(import.meta.url).import("../src/lib/resultados-firma.ts");
const ejemplo = [[[5, 20], [150, 20], [15, 89], [156, 89]]];
const copias = [];
const textoResultados = "Resultado ficticio Delta para control";
const normalizar = texto => texto.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

// Revisar el PDF real. Chromium puede partir palabras en fragmentos de texto.
async function leerPdf(bytes) {
  const pdf = await getDocument({data: new Uint8Array(bytes), isEvalSupported: false}).promise;
  try {
    const partes = [];
    for (let i=1; i<=pdf.numPages; i++) {
      const contenido = await (await pdf.getPage(i)).getTextContent();
      partes.push(...contenido.items.map(item=>item.str));
    }
    const texto = normalizar(partes.join(""));
    return { paginas: pdf.numPages, incluye: frase => texto.includes(normalizar(frase)) };
  } finally {
    await pdf.destroy();
  }
}
function verificarInforme(pdf, resultados) {
  assert.ok(pdf.incluye("Próxima evaluación"));
  assert.ok(pdf.incluye("Revaloración ocupacional"));
  assert.ok(pdf.incluye("17/12/2026"));
  assert.ok(pdf.incluye("evaluación del 14/12/2026"));
  assert.equal(pdf.incluye(textoResultados), !!resultados);
  for (const opcion of [true, false, undefined]) {
    assert.equal(pdf.incluye(rotuloDecision(opcion)), !!resultados && resultados.autoriza === opcion, rotuloDecision(opcion));
  }
}
const navegador = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--disable-extensions", "--disable-background-networking", "--no-first-run", "--disable-sync",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});
try {
  const p = await navegador.newPage();
  p.setDefaultTimeout(40000);
  await p.setViewport({width: 1366, height: 800});
  p.on("pageerror", e => console.error(e.message.slice(0,150)));
  const boton = async rotulo => {
    const btn = await p.waitForFunction(t => Array.from(document.querySelectorAll("button")).find(b => b.innerText.trim()===t && !b.disabled && b.offsetWidth), {}, rotulo);
    await btn.asElement().click();
  };
  const esperar = async sel => { await p.waitForSelector(sel); };
  const cargar = async url => {
    const resp=await p.goto(url,{waitUntil:"domcontentloaded",timeout:120000});
    assert.equal(resp.status(),200);
    await esperar("[data-ejemplar]");
  };
  const anexos = ".hoja [data-firma-trabajador]";
  await cargar(origen + ruta);
  assert.equal(await p.$("[data-salida-firma]"), null);
  console.log("Informe de prueba disponible.");
  await boton("Elegir documentos");
  for (const titulo of ["Constancia de atención médica", "Historia clínica de esta atención", "Récipe e indicaciones"]) {
    const ok=await p.evaluate(t=>{
      const l=Array.from(document.querySelectorAll("dialog[open] label")).find(x=>x.innerText.includes(t));
      l?.querySelector("input")?.click(); return !!l;
    }, titulo);
    assert.ok(ok, titulo);
  }
  await Promise.all([p.waitForNavigation({waitUntil:"domcontentloaded",timeout:90000}),boton("Revisar 4 documentos")]);
  await esperar("[data-ejemplar]");
  await esperar("[data-lista-documentos] p");
  const docs = await p.$$eval("[data-firma-anexo]", lista => lista.map(a=>a.dataset.firmaAnexo));
  assert.deepEqual(docs,["atencion","historia-consulta","recipe"]);
  const casillas=await p.$$(anexos);assert.ok(casillas.length>=4);
  console.log("Selector y líneas de firma comprobados.",casillas.length);
  const imprimir = async salida => {
    assert.deepEqual(await p.select("[data-salida-firma]", salida), [salida]);
    await p.waitForFunction(tipo => tipo === "todo" ? !document.querySelector("[data-copia-individual]") :
      document.querySelector("[data-copia-individual]")?.dataset.copiaIndividual === tipo, {}, salida);
    const pdf = await leerPdf(await p.pdf({preferCSSPageSize:true,printBackground:true,timeout:85000}));
    const visibles = await p.$$eval(anexos+" img", imgs=>imgs.filter(i=>i.offsetWidth && i.offsetHeight).length);
    assert.equal(visibles, casillas.length, "Cambiar de copia debe conservar todas las firmas en la vista");
    return pdf;
  };
  for (const autoriza of [true, false, undefined]) {
    const resultados = autoriza === undefined ? undefined : {texto:textoResultados, autoriza};
    const conjunto = !!resultados;
    if (autoriza !== true) await cargar(p.url());
    await esperar("[data-lista-documentos] p");
    assert.equal(await p.$eval("[data-salida-firma]", el=>el.value), "");
    const proxima = await p.$eval("[data-proxima-evaluacion]", el=>el.textContent);
    assert.match(proxima, /Revaloración ocupacional/);
    assert.match(proxima, /17\/12\/2026/);
    assert.equal(await p.$("[data-integrado]"), null, "El consentimiento requiere una decisión explícita");
    if (conjunto) {
      await p.evaluate(()=>Array.from(document.querySelectorAll("label")).find(l=>l.innerText.includes("Incluir el consentimiento"))?.querySelector("input")?.click());
      assert.equal(await p.$$eval("textarea[required]", list => list.length), 0);
      if (autoriza === true) await p.type("[data-nota-examen]", "Precisiones de prueba");
      await esperar("[data-integrado]");
      assert.ok(await p.evaluate(()=>document.querySelector("[data-integrado]").getBoundingClientRect().top>document.querySelector(".hoja [data-firma-trabajador]").getBoundingClientRect().bottom));
    }
    await esperar("[data-texto-resultados]");
    assert.equal(await p.$eval("[data-texto-resultados]", el=>el.value), "");
    if (resultados) {
      await p.type("[data-texto-resultados]", resultados.texto);
      await p.waitForFunction(t=>document.querySelector("[data-espacio-resultados]").textContent.includes(t),{},resultados.texto);
      assert.ok(!decodeURIComponent(p.url()).includes(resultados.texto));
    }
    await boton("Firmar documentos seleccionados");
    await esperar("dialog[open] input[type=radio]");
    if(conjunto)await p.click("dialog[open] input[value=trabajador]");
    const checks=await p.$$("dialog[open] input[type=checkbox]");
    assert.equal(checks.length,2);
    for(const campo of checks)await campo.click();
    await boton("Activar firma en celular");
    await p.waitForFunction(()=>document.querySelector("canvas[data-qr=presencial]")?.width>300);
    const data = await p.$eval("canvas[data-qr=presencial]", c=>c.toDataURL().split(",")[1]);
    const {data:pixels,info}=await sharp(Buffer.from(data,"base64")).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const s = solicitudDe(jsQR(new Uint8ClampedArray(pixels),info.width,info.height).data);
    assert.equal(s.motivo,conjunto?"informeAnexosConsentimiento":"informeAnexos");
    assert.equal(s.decidirResultados, !!resultados);
    const respuesta=await sellarRespuesta(s.valor,ejemplo,true,autoriza);
    const salida=await QRCode.toDataURL(respuesta,{scale:6,errorCorrectionLevel:"M"});
    await p.$eval('dialog[open] input[type=file]',async (f,data)=>{
      const temp=new DataTransfer();
      temp.items.add(new File([await (await fetch(data)).blob()],"ejemplo.png",{type:"image/png"}));
      f.files=temp.files;f.dispatchEvent(new Event("change",{bubbles:true}));
    },salida);
    if (resultados) await esperar(`dialog[open] [data-decision-resultados="${autoriza ? "si" : "no"}"]`);
    await boton("Colocar firma en el documento");
    await p.waitForFunction((sel,total)=>document.querySelectorAll(sel+" img").length===total,{},anexos,casillas.length);
    const visibles = await p.$$eval(anexos+" img", imgs => imgs.every(i=>i.complete&&i.naturalWidth>0&&i.offsetWidth>0&&i.offsetHeight>0));
    assert.ok(visibles);
    if (resultados) {
      await p.waitForFunction(t=>document.querySelector("[data-decision-impresa]")?.textContent.includes(t),{},rotuloDecision(autoriza));
    } else {
      assert.equal(await p.$("[data-decision-impresa]"), null);
    }
    const historia = await imprimir("historia-consulta");
    assert.ok(historia.incluye("Historia clínica de esta atención"));
    assert.equal(historia.incluye("Consentimiento informado"), conjunto);
    assert.equal(historia.incluye("Precisiones de prueba"), autoriza === true);
    assert.ok(!historia.incluye(textoResultados));
    const asistencia = await imprimir("atencion");
    assert.equal(asistencia.paginas, 1);
    assert.ok(asistencia.incluye("Constancia de atención médica"));
    assert.ok(asistencia.incluye("14/12/2026"));
    for (const privado of ["Seguimiento de ejemplo", "Consentimiento informado", "Alcance de ejemplo", "Imagen de prueba",
      "Próxima evaluación", "17/12/2026", "Indicación ficticia", textoResultados, rotuloDecision(true), rotuloDecision(false)]) {
      assert.ok(!asistencia.incluye(privado), "La constancia incluye contenido de otra hoja: " + privado);
    }
    if (autoriza === true) {
      const informe = await imprimir("informe");
      verificarInforme(informe, resultados);
      assert.ok(!informe.incluye("A quien pueda interesar"));
      const tratamiento = await imprimir("recipe");
      assert.ok(tratamiento.incluye("Indicación ficticia"));
      assert.ok(!tratamiento.incluye(textoResultados) && !tratamiento.incluye("Próxima evaluación"));
    }
    const salidaPdf = await imprimir("todo");
    verificarInforme(salidaPdf, resultados);
    console.log("Firma en pantalla y PDF",s.motivo, resultados ? rotuloDecision(autoriza) : "Sin resultados", salidaPdf.paginas,"páginas");
    assert.ok(salidaPdf.paginas>=3);
    assert.ok(salidaPdf.incluye("Indicación ficticia"));
    await esperar("[data-ejemplar]");
    copias.push({ resultados, ...await p.evaluate(() => ({
      ruta: location.pathname+location.search,
      resumen: document.querySelector("[data-ejemplar]").dataset.ejemplar,
      imagen: document.querySelector("[data-firma-trabajador] img").src,
      fotos: Array.from(document.querySelectorAll("[data-foto]"), f => ({id:f.dataset.foto,nota:f.querySelector("[data-pie-foto]").textContent})),
      consentimiento: document.querySelector("[data-integrado]") ? Array.from(document.querySelectorAll("[data-apartado]"), el => el.textContent) : undefined,
    })) });
    await p.$eval("[data-firma-anexo=atencion] .hoja", el=>el.append("Cambio ficticio"));
    await p.waitForFunction(sel=>document.querySelectorAll(sel+" img").length===0,{},anexos);
    console.log("Cambio en anexo invalida todas las firmas.");
  }
} finally {
  await navegador.close();
}

// Volver a montar el ejemplar desde cero con el mismo motor de archivo que usa la sesión clínica.
process.env.ZAMORAPP_URL_INTERNA=origen;
delete process.env.VERCEL;
const cargarServidor=createJiti(import.meta.url,{alias:{"server-only":createRequire(import.meta.url).resolve("next/dist/compiled/server-only/empty.js")}});
const {pdfConNavegador}=await cargarServidor.import("../src/lib/pdf-navegador.ts");
for(const {ruta,...ejemplar} of copias){
  const [pdf]=await pdfConNavegador([ruta],[],ejemplar);
  const reconstruido=await leerPdf(pdf);
  assert.ok(reconstruido.paginas>=3);
  verificarInforme(reconstruido, ejemplar.resultados);
  assert.ok(reconstruido.incluye("Indicación ficticia"));
  assert.ok(reconstruido.incluye("Constancia de atención médica"));
  assert.ok(reconstruido.incluye("Historia clínica de esta atención"));
  assert.equal(reconstruido.incluye("Consentimiento informado"), !!ejemplar.consentimiento);
  console.log("Reconstrucción privada comprobada con datos ficticios.",reconstruido.paginas,"páginas");
}
