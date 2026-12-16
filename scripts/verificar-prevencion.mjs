// Prueba sintética, sin conexión a servicios de pacientes. Servidor en modo ZAMORAPP_PRUEBA_IMPRESION.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { createJiti } from "jiti";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const j = createJiti(import.meta.url);
const { FICHAS_PREVENCION } = await j.import("../src/lib/prevencion-salud.ts");
const port = Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
const origin = "http://127.0.0.1:" + port;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--disable-background-networking", "--disable-extensions", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});
const errores = [];
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", e => errores.push(e.message.slice(0, 200)));
  await p.setRequestInterception(true);
  p.on("request", r => r.method() === "GET" && (r.url().startsWith(origin + "/") || /^(data:|blob:)/.test(r.url())) ? r.continue() : r.abort());
  const esperar = () => p.evaluate(() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res()))));
  const boton = async (titulo, alcance = "main") => {
    const ok = await p.evaluate((nombre, selector) => {
      const b = [...document.querySelectorAll(selector + " button")].find(n => n.innerText.trim() === nombre && n.getBoundingClientRect().height);
      if (!b || b.disabled) return false;
      b.click();
      return true;
    }, titulo, alcance);
    assert.ok(ok, "No se pudo elegir " + titulo);
    await esperar();
  };
  const entrada = async (selector, valor) => {
    await p.$eval(selector, (el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, valor);
    await esperar();
  };
  const resultado = () => p.$eval("#resultado", n => JSON.parse(n.textContent));
  const desborde = async () => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  for (const ancho of [1366, 390, 320]) {
    await p.setViewport({ width: ancho, height: 930, isMobile: ancho < 600, hasTouch: ancho < 600 });
    await p.goto(origin + "/imprimir/prueba/prevencion", { waitUntil: "networkidle0" });
    await p.evaluate(oscuro => {
      // La ruta de prueba es de impresión y fuerza papel claro. La consulta real hereda el tema de la aplicación.
      document.querySelector("main")?.closest(".tema-claro")?.classList.remove("tema-claro");
      document.documentElement.classList.toggle("dark", oscuro);
    }, ancho === 390);
    const fondo = await p.$eval("main", n => getComputedStyle(n).getPropertyValue("--background").trim());
    assert.equal(fondo.toLowerCase(), ancho === 390 ? "#091421" : "#f3f7fa", "Identidad visual incorrecta");
    await p.waitForSelector('[data-prevencion="pared"]');
    await desborde();
    if (process.env.CAPTURAR_PREVENCION === "1") await p.screenshot({ path: ".next-build/prevencion-" + ancho + ".png", fullPage: true });
    assert.deepEqual(await resultado(), { empresa: "", trabajador: "Indicación ficticia.", temas: [] });
    await boton("Añadir los textos de este grupo");
    const aplicado = await resultado();
    assert.match(aplicado.empresa, /ayudas mecánicas/);
    assert.doesNotMatch(aplicado.empresa, /hernia|bulto|tos persistente|dolor/i);
    assert.match(aplicado.trabajador, /Indicación ficticia\.\nAntes de mover/);
    assert.match(aplicado.trabajador, /en casa/);
    assert.match(aplicado.trabajador, /urgencias/);
    await boton("Hernia de pared abdominal", "[data-prevencion]"); // ficha
    assert.deepEqual((await resultado()).temas, ["salud-pared"]);
    await boton("Evaluación · Preempleo");
    await boton("Añadir los textos de este grupo");
    await p.select("#evaluacion", "POSV");
    await esperar();
    assert.match(await p.$eval("[data-prevencion]", x => x.innerText), /regreso de vacaciones/);
    assert.match(await p.$eval("section", x => x.innerText), /elecciones adicionales/);
    await p.click("#varios");
    await esperar();
    await boton("Presión arterial alta");
    await boton("Hernia de pared abdominal", '[role="group"][aria-label="Grupos sugeridos"]');
    await p.setOfflineMode(true);
    await boton("Ver otras recomendaciones");
    await entrada('input[aria-label="Buscar otros cuidados"]', "sueño");
    await boton("Sueño y fatiga");
    await boton("Añadir los textos de este grupo", '[data-prevencion="sueno"]');
    assert.match((await resultado()).trabajador, /somnolencia/);
    await desborde();
    await entrada("#dx", "K42.0");
    await p.waitForSelector('[data-prevencion="paredUrgente"]');
    assert.equal(await p.$$eval("[data-prevencion]", xs => xs.length), 1);
    assert.equal(await p.$('[data-prevencion="sueno"]'), null);
    assert.match(await p.$eval('[role="alert"]', x => x.innerText), /urgente/);
    assert.match((await resultado()).trabajador, /en casa/);
    assert.ok(await p.$("details[open]"));
    await desborde();
    await p.setOfflineMode(false);
    await p.click("#varios");
    await p.click("#laboral");
    await entrada("#dx", "HERNIA PARAUMBILICAL sin obstrucción ni gangrena");
    await p.waitForSelector('[data-prevencion="pared"]');
    assert.doesNotMatch(await p.$eval("[data-prevencion]", x => x.innerText), /Empresa|ayudas mecánicas/);
    await entrada("#dx", "Antecedente de hernia umbilical");
    assert.equal(await p.$('[data-prevencion="pared"]'), null);
    await entrada('input[aria-label="Buscar en recomendaciones para el trabajador"]', "frase ingreso");
    assert.match(await p.$eval("main", n => n.innerText), /Frase de ingreso/i);
    assert.match(await p.$eval("main", n => n.innerText), /incluye otros motivos/);
    assert.deepEqual(errores, []);
    console.log("Interacción, selección, revisión, ámbito y cálculo local OK", ancho);
  }
  await p.setViewport({ width: 1250, height: 940 });
  for (const tema of FICHAS_PREVENCION) {
    await p.goto(origin + "/imprimir/prueba/bienestar?tema=" + tema.clave, { waitUntil: "load" });
    await p.waitForFunction(() => document.body.innerText.includes("Cuándo pedir ayuda"));
    await p.evaluate(() => document.fonts.ready);
    const bytes = await p.pdf({ format: "letter", preferCSSPageSize: true, printBackground: true });
    const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 }).promise;
    assert.equal(pdf.numPages, 1, tema.clave);
    const page = await pdf.getPage(1);
    const items = (await page.getTextContent()).items;
    const normal = s => s.replace(/\s+/g, "").toLowerCase();
    const impreso = normal(items.map(x => x.str).join(" "));
    for (const g of tema.grupos) for (const item of g.items) assert.ok(impreso.includes(normal(item)), tema.clave + " texto cortado en " + g.titulo);
    assert.ok(impreso.includes("referenciasdeltextobase"), tema.clave);
    assert.ok((await page.getAnnotations()).some(x => x.url?.startsWith("https://")), tema.clave + " sin referencias enlazadas");
    await pdf.destroy();
  }
  assert.deepEqual(errores, []);
  console.log(FICHAS_PREVENCION.length, "fichas con texto y referencias íntegros en una hoja.");
  for (const tipo of ["prevencion-informe", "prevencion-empresa"]) {
    await p.goto(origin + "/imprimir/prueba/" + tipo, { waitUntil: "networkidle0" });
    await p.evaluate(() => document.fonts.ready);
    const bytes = await p.pdf({ format: "letter", preferCSSPageSize: true, printBackground: true });
    const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 }).promise;
    let impreso = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      impreso += (await page.getTextContent()).items.map(x => x.str).join("");
    }
    impreso = impreso.toLowerCase().replace(/\s/g, "");
    assert.ok(impreso.includes("ayudasmecánicas") && impreso.includes("revisarconsaludocupacional"), tipo);
    if (tipo === "prevencion-empresa") {
      assert.doesNotMatch(impreso, /hernia|k42|bulto|vómitos|estreñimiento|urgencias|antesdemoverunacarga/);
    } else {
      for (const frase of ["herniaumbilical", "antesdemoverunacarga", "encasa", "noexpulsagases", "revaloración"])
        assert.ok(impreso.includes(frase), tipo + " sin " + frase);
    }
    console.log(tipo, "destinatario y contenido correctos en", pdf.numPages, "página(s).");
    await pdf.destroy();
  }
  assert.deepEqual(errores, []);
} finally {
  await browser.close();
}
