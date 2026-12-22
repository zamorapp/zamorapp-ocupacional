// Prueba sintética, sin conexión a servicios de pacientes. Servidor en modo ZAMORAPP_PRUEBA_IMPRESION.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { createJiti } from "jiti";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const j = createJiti(import.meta.url);
const { FICHAS_PREVENCION } = await j.import("../src/lib/prevencion-salud.ts");
const { ORIENTACIONES, CODIGOS_ORIENTACION } = await j.import("../src/lib/orientaciones-contextuales.ts");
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
    // El banco no usa sesiones reales. El cambio de edad o motivo debe
    // cerrar la revisión sin borrar los textos que ya decidió el profesional.
    await p.goto(origin + "/imprimir/prueba/prevencion", { waitUntil: "networkidle0" });
    await p.evaluate(oscuro => {
      document.querySelector("main")?.closest(".tema-claro")?.classList.remove("tema-claro");
      document.documentElement.classList.toggle("dark", oscuro);
    }, ancho === 390);
    const abrirCaso = async k => {
      const boton = '[data-revision="' + k + '"] button[aria-expanded]';
      await p.waitForSelector(boton);
      assert.equal(await p.$eval(boton, b => b.getAttribute("aria-expanded")), "false");
      await p.$eval(boton, b => b.click());
      await p.waitForSelector('[data-prevencion="' + k + '"]');
      await esperar();
    };
    await p.setOfflineMode(true);
    const inicial = await resultado();
    for (const k of ["F100", "I80", "H261", "R69", "Y535", "Z032", "Z302", "Z711", "P508", "P835", "Z001", "Z582"]) {
      const edad = k === "P508" ? "0" : ["P835", "Z001"].includes(k) ? "6" : "39";
      await entrada("#edad", edad);
      await entrada("#dx", k.length === 4 ? k.slice(0, 3) + "." + k[3] : k);
      await abrirCaso(k);
      assert.deepEqual(await resultado(), inicial);
      const caso = '[data-revision="' + k + '"]';
      const texto = await p.$eval(caso, x => x.innerText);
      if (edad !== "39") {
        assert.match(texto, /Familia o representante/);
        assert.doesNotMatch(texto, /Empresa|En el trabajo|Fuera del trabajo|Preempleo/);
      } else assert.match(texto, /Solo medidas funcionales|solo medidas funcionales/);
      assert.ok(await p.$$eval(caso + " a", xs => xs.length >= 2 && xs.every(x => x.href.startsWith("https://"))));
      await desborde();
    }
    // El mismo ejemplo y la misma selección deben servir en los dos temas.
    const cambiarTema = async oscuro => {
      await p.evaluate(x => document.documentElement.classList.toggle("dark", x), oscuro);
      await esperar();
      const fondo = await p.$eval("main", n => getComputedStyle(n).getPropertyValue("--background").trim());
      assert.equal(fondo.toLowerCase(), oscuro ? "#091421" : "#f3f7fa");
      await desborde();
      assert.deepEqual(await resultado(), inicial);
    };
    for (const alterno of [false, true]) {
      await cambiarTema(alterno ? ancho !== 390 : ancho === 390);
      if (process.env.CAPTURAR_PREVENCION === "1") {
        await p.screenshot({ path: ".next-build/contexto-" + ancho + (alterno ? "-alterno" : "") + ".png", fullPage: true });
      }
    }
    await cambiarTema(ancho === 390);
    await boton("Añadir cuidados personales", '[data-prevencion="Z582"]');
    const persona = await resultado();
    assert.equal(persona.empresa, "");
    assert.match(persona.trabajador, /agua de una fuente segura/);
    assert.doesNotMatch(persona.trabajador, /Comprueba la fuente|Verifica el aviso|Z58/);
    await boton("Agua segura tras una posible exposición", '[data-prevencion="Z582"]');
    assert.deepEqual((await resultado()).temas, ["salud-agua-segura"]);
    await p.$eval('[data-prevencion="Z582"] [data-destino="empresa"] label input', n => n.click());
    await esperar();
    const conEmpresa = await resultado();
    assert.match(conEmpresa.empresa, /fuente insegura/);
    assert.doesNotMatch(conEmpresa.empresa, /Z58|exposición|orina|ingestión|diagnóstico|emergencia|enferm/i);
    assert.equal(conEmpresa.trabajador, persona.trabajador);
    await p.select("#evaluacion", "POSV");
    await esperar();
    await abrirCaso("Z582");
    await boton("Evaluación · Postvacacional", '[data-revision="Z582"]');
    assert.match(await p.$eval('[data-prevencion="evaluacion"]', x => x.innerText), /regreso de vacaciones/);
    await boton("Cuidados personales", '[data-revision="Z582"]');
    assert.deepEqual(await resultado(), conEmpresa);
    await p.$eval('[data-prevencion="Z582"] [data-destino="empresa"] label input', n => n.click());
    await esperar();
    assert.equal((await resultado()).empresa, "");
    await p.$eval("#laboral", n => n.click());
    await esperar();
    await abrirCaso("Z582");
    assert.equal(await p.$('[data-prevencion="evaluacion"]'), null);
    assert.doesNotMatch(await p.$eval('[data-revision="Z582"]', x => x.innerText), /Empresa/);
    await entrada("#edad", "");
    assert.equal(await p.$('[data-revision="Z582"] button'), null);
    assert.match(await p.$eval('[data-revision="Z582"]', x => x.innerText), /Verifica la edad/);
    await entrada("#dx", "R95");
    assert.equal(await p.$$eval("[data-prevencion]", xs => xs.length), 0);
    assert.equal(await p.$('[data-revision="R95"] button'), null);
    assert.match(await p.$eval('[data-revision="R95"]', x => x.innerText), /exclusivamente médica/);
    assert.equal((await resultado()).trabajador, persona.trabajador);
    await desborde();
    await p.setOfflineMode(false);
    console.log("Revisión de los 13 códigos, edad, motivo, privacidad y selección sin red OK", ancho);
  }
  await p.setViewport({ width: 1250, height: 940 });
  for (const tema of FICHAS_PREVENCION) {
    await p.goto(origin + "/imprimir/prueba/bienestar?tema=" + tema.clave, { waitUntil: "load" });
    await p.waitForFunction(() => document.body.innerText.includes("Cuándo pedir ayuda"));
    await p.evaluate(() => document.fonts.ready);
    const bytes = await p.pdf({ format: "letter", preferCSSPageSize: true, printBackground: true });
    const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 }).promise;
    if (tema.clave === "salud-facial") {
      assert.equal(await p.$$eval('img[src="/gestos-faciales.png"]', imgs => imgs.filter(im => im.complete && im.naturalWidth > 0).length), 6);
      const guia = await pdf.getPage(2);
      const texto = (await guia.getTextContent()).items.map(x => x.str).join(" ").replace(/\s+/g, " ");
      for (const titulo of ["Sonrisa suave", "Labios en «u»", "Cierre suave de ojos", "Cuándo detenerse"])
        assert.ok(texto.includes(titulo), titulo);
    }
    assert.equal(pdf.numPages, tema.clave === "salud-facial" ? 2 : 1, tema.clave);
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
  console.log(FICHAS_PREVENCION.length, "fichas con texto y referencias íntegros y paginación verificada.");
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
  // El texto personal se ve en el informe y nunca en la copia laboral.
  const normalizar = s => s.normalize("NFC").toLowerCase().replace(/\s/g, "");
  let documentos = 0;
  for (const k of CODIGOS_ORIENTACION) {
    const pauta = ORIENTACIONES[k];
    if (pauta.publico === "soloMedico") continue;
    const rutas = pauta.publico === "adulto" ? ["particular", "informe", "empresa"] : ["particular"];
    for (const rol of rutas) {
      const id = k + " " + rol;
      const ruta = rol === "empresa" ? "prevencion-empresa" : "prevencion-informe";
      const respuesta = await p.goto(origin + "/imprimir/prueba/" + ruta + "?caso=" + k +
        (rol === "particular" ? "&tema=particular" : ""), { waitUntil: "load" });
      assert.equal(respuesta.status(), 200, id);
      await p.evaluate(() => document.fonts.ready);
      const bytes = await p.pdf({ format: "letter", preferCSSPageSize: true, printBackground: true });
      const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 }).promise;
      try {
        assert.equal(pdf.numPages, 1, id);
        const hoja = await pdf.getPage(1);
        const impreso = normalizar((await hoja.getTextContent()).items.map(i => i.str).join(""));
        const incluye = s => impreso.includes(normalizar(s));
        assert.ok(!incluye(pauta.revisar.slice(0, 35)), id + " incluye una instrucción interna");
        for (const frase of [pauta.inicio, pauta.casa, pauta.alarma]) {
          if (rol === "empresa") assert.ok(!incluye(frase.slice(0, 30)), id + " incluye texto personal");
          else assert.ok(incluye(frase), id + " falta texto personal");
        }
        if (pauta.publico === "adulto") assert.equal(incluye(pauta.empresa), rol !== "particular", id + " ajuste funcional");
        if (rol === "empresa") {
          assert.ok(!incluye(pauta.nombresCie[0]) && !incluye(k), id + " dato clínico");
        } else {
          assert.ok(incluye(pauta.nombresCie[0]), id + " falta el diagnóstico");
          assert.ok(incluye(rol === "particular" ? "Recomendaciones al paciente" : "Recomendaciones al trabajador"), id);
          if (rol === "particular") assert.ok(!incluye("Recomendaciones a la empresa"), id);
        }
        documentos++;
      } finally {
        await pdf.destroy();
      }
    }
  }
  assert.equal(documentos, 30);
  console.log(documentos, "PDF de orientación en una hoja, contenido separado por destinatario.");
  assert.deepEqual(errores, []);
} finally {
  await browser.close();
}
