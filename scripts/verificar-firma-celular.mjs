// node scripts/verificar-firma-celular.mjs <puerto de next start> [--solo-con-red]
// Sin cuentas ni cámara física. Solo se usa un navegador efímero, dos QR en memoria y una Z ficticia.
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import puppeteer from "puppeteer-core";
import QRCode from "qrcode";
import jsQR from "jsqr";
import sharp from "sharp";

const { pedirFirma, motivosFirma } = await createJiti(import.meta.url).import("../src/lib/firma-presencial.ts");
const puerto = Number(process.argv[2]);
assert(Number.isInteger(puerto) && puerto > 0 && puerto < 65536, "Indica un puerto de prueba local.");
const origen = "http://127.0.0.1:" + puerto;
const url = origen + "/firma-presencial";
const navegador = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--disable-extensions", "--disable-background-networking", "--disable-sync", "--no-first-run",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});

const firma = 'canvas[aria-label="Firma con el dedo"]';
const respuesta = 'canvas[data-qr="presencial"]';
const pantalla = (ancho, alto) => ({ width: ancho, height: alto, deviceScaleFactor: 1, isMobile: true, hasTouch: true });

async function boton(p, texto) {
  const elemento = await p.waitForFunction(t =>
    Array.from(document.querySelectorAll("button")).find(b => b.innerText.trim() === t), {}, texto);
  return elemento.asElement();
}

async function elegirResultados(p, autoriza) {
  await p.waitForSelector('[data-autoriza-resultados="si"]', { visible: true });
  assert(await p.$('[data-autoriza-resultados="no"]'));
  assert(!await p.$(firma), "Falta la decisión antes de trazar");
  assert(!await p.$('input[type="checkbox"]'));
  assert(await p.evaluate(() => document.body.innerText.includes("coordinación médica") &&
    !document.body.innerText.includes("Resultado ficticio")));
  await p.click(autoriza ? '[data-autoriza-resultados="si"]' : '[data-autoriza-resultados="no"]');
  await p.waitForSelector(firma, { visible: true });
  assert.equal(await p.$eval('input[type="checkbox"]', e => e.checked), false);
  await tinta(p, false);
}

async function escanear(p, solicitud, autoriza) {
  // Se ensaya la misma entrada de imagen del lector sin escribir ningún archivo en disco.
  const qr = await QRCode.toBuffer(url + "#" + solicitud.valor, { scale: 6, margin: 4 });
  await p.$eval('input[type="file"]', (input, base64) => {
    const dt = new DataTransfer();
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    dt.items.add(new File([bytes], "ensayo.png", { type: "image/png" }));
    input.files = dt.files;
  }, qr.toString("base64"));
  // La página inicial puede estar visible antes de que se haya enlazado el lector.
  // El evento se consume una sola vez porque el lector vacía el campo al recibirlo.
  await p.waitForFunction(() => {
    const input = document.querySelector('input[type="file"]');
    if (!input || input.disabled) return false;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return input.files.length === 0;
  }, { polling: 150 });
  await p.waitForSelector(firma + ', [data-autoriza-resultados], [role="alert"]', { visible: true });
  if (solicitud.decidirResultados) {
    assert.equal(typeof autoriza, "boolean");
    await elegirResultados(p, autoriza);
  }
  assert(await p.$(firma), "La pantalla rechazó el QR ficticio");
  assert(await p.evaluate((titulo, numero) =>
    document.querySelector("h1")?.textContent === titulo && document.querySelector("strong")?.textContent === numero &&
    !location.hash && !location.search, motivosFirma[solicitud.motivo], solicitud.numero), "Motivo o control incorrectos");
  assert.equal(await p.$eval('input[type="checkbox"]', e => e.checked), false);
  const alcance = await p.$eval("label", e => e.innerText);
  assert.match(alcance, /cada documento/);
  assert.equal(alcance.includes("consentimiento"), solicitud.motivo === "informeAnexosConsentimiento");
}

async function dibujar(p) {
  const c = await p.$(firma);
  await c.evaluate(e => e.scrollIntoView({ block: "center" }));
  const { x, y, width, height } = await c.boundingBox();
  assert(width >= 240 && height >= 150);
  const pos = (i, j) => [Math.round(x + width * i), Math.round(y + height * j)];
  const dedo = await p.touchscreen.touchStart(...pos(.08, .12));
  for (const [i, j] of [[.92, .12], [.08, .88], [.92, .88]]) await dedo.move(...pos(i, j));
  await dedo.end();
}

async function tinta(p, esperada) {
  await p.waitForFunction((selector, esperada) => {
    const c = document.querySelector(selector);
    const datos = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    return datos.some((v, i) => i % 4 === 3 && v > 0) === esperada;
  }, { polling: 120, timeout: 8000 }, firma, esperada);
}

async function recorrido(p, motivo, ancho, alto, autoriza) {
  const decidir = autoriza !== undefined;
  const texto = "Consulta ficticia. Informe y dos documentos de prueba." + (decidir ? " Resultado ficticio." : "");
  const pc = await pedirFirma(motivo, texto, undefined, decidir);
  await p.setViewport(pantalla(ancho, alto));
  await escanear(p, pc, !autoriza);
  if (decidir) {
    await p.click('input[type="checkbox"]');
    await p.waitForSelector('input[type="checkbox"]:checked');
    await dibujar(p);
    await tinta(p, true);
    await (await boton(p, "Cambiar decisión y borrar firma")).click();
    await elegirResultados(p, autoriza);
  }
  const confirmar = await boton(p, "Confirmar firma");
  await dibujar(p);
  await tinta(p, true);
  assert(await confirmar.evaluate(b => b.disabled), "No se permite firmar sin aceptar");
  await (await boton(p, "Borrar")).click();
  await tinta(p, false);
  await p.click('input[type="checkbox"]');
  await p.waitForSelector('input[type="checkbox"]:checked');
  assert(await confirmar.evaluate(b => b.disabled), "No se permite aceptar sin firmar");
  await dibujar(p);
  await p.setViewport(pantalla(alto, ancho));
  await p.waitForFunction(a => innerWidth === a, {}, alto);
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await tinta(p, true);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Desborde en horizontal");
  await confirmar.click();
  await p.waitForFunction(sel => document.querySelector(sel)?.width > 300, {}, respuesta);
  const datos = await p.$eval(respuesta, c => c.toDataURL().split(",")[1]);
  const qr = await sharp(Buffer.from(datos, "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const codigo = jsQR(new Uint8ClampedArray(qr.data), qr.info.width, qr.info.height)?.data;
  assert(codigo, "El QR de respuesta no se decodificó");
  await assert.rejects(pc.recibir(codigo, texto + " Modificado."));
  assert.equal(pc.autorizaResultados, undefined);
  const trazos = await pc.recibir(codigo, texto);
  assert.equal(pc.autorizaResultados, autoriza);
  assert.equal(trazos.length, 1);
  assert(trazos[0].length >= 4);
  await assert.rejects(pc.recibir(codigo, texto));
  const otra = await pedirFirma(motivo, texto, undefined, decidir);
  await assert.rejects(otra.recibir(codigo, texto));
  await (await boton(p, "Terminar y borrar")).click();
  await p.waitForSelector('input[type="file"]');
  assert(!await p.$(respuesta));
  await escanear(p, otra, autoriza);
  await p.click('input[type="checkbox"]');
  await p.waitForSelector('input[type="checkbox"]:checked');
  await dibujar(p);
  await (await boton(p, "Cancelar sin firmar")).click();
  otra.cancelar();
  await p.waitForSelector('input[type="file"]');
  assert(!await p.$("canvas"), "Todavía hay tinta o un QR después de cancelar");
  console.log(motivo, ancho + " × " + alto, decidir ? (autoriza ? "· autoriza" : "· rechaza") : "· sin resultados", "· aceptación, giro, lectura, rechazo de cambios y duplicados, borrado y cancelación correctos");
}

try {
  const ctx = await navegador.createBrowserContext();
  const p = await ctx.newPage();
  p.setDefaultTimeout(45000);
  await p.setRequestInterception(true);
  p.on("request", q => {
    const permitir = q.method() === "GET" && [origen + "/", "data:", "blob:"].some(base => q.url().startsWith(base));
    void (permitir ? q.continue() : q.abort()).catch(() => {});
  });
  await p.setViewport(pantalla(390, 844));
  const inicio = await p.goto(url, { waitUntil: "networkidle2", timeout: 120000 });
  assert(inicio?.ok() && p.url() === url, "La pantalla de firma no se pudo abrir");
  await p.waitForSelector('input[type="file"]');
  console.log("Pantalla pública abierta en el navegador de prueba");
  await recorrido(p, "informeAnexos", 390, 844);
  if (!process.argv.includes("--solo-con-red")) {
    await p.waitForFunction(() => document.body.innerText.includes("Disponible sin internet"), { timeout: 45000 });
    const rutas = await p.evaluate(async () => {
      const recursos = await (await caches.open("zamorapp-firma-v1")).keys();
      return recursos.map(r => new URL(r.url).pathname + new URL(r.url).search);
    });
    assert(rutas.includes("/firma-presencial") && rutas.length > 1 && rutas.every(r =>
      r === "/firma-presencial" || (r.startsWith("/_next/static/") && !r.includes("?"))));
    // Salir primero para que una limpieza tardía del fragmento del QR no se
    // interprete como navegación. La siguiente carga debe ser un documento nuevo.
    await p.goto("about:blank");
    const sw = await navegador.waitForTarget(t =>
      t.type() === "service_worker" && t.url().startsWith(origen + "/sw.js"));
    const sesion = await sw.createCDPSession();
    await sesion.send("Network.enable");
    await sesion.send("Network.emulateNetworkConditions", {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
    });
    await p.setOfflineMode(true);
    const recarga = await p.goto(url, { waitUntil: "domcontentloaded" });
    const estado = await p.evaluate(() => ({
      sinRed: !navigator.onLine,
      controlada: !!navigator.serviceWorker?.controller,
      documento: location.pathname === "/firma-presencial",
      worker: performance.getEntriesByType("navigation")[0]?.workerStart > 0,
    }));
    // Con la interceptación de Puppeteer una respuesta de caché puede carecer
    // de HTTPResponse. Comprobar la navegación del navegador y el aislamiento
    // de red del propio service worker, además de probar la firma completa.
    const sinServidor = await sesion.send("Runtime.evaluate", {
      expression: "fetch('/firma-presencial', {cache:'no-store'}).then(()=>false,()=>true)",
      awaitPromise: true, returnByValue: true,
    });
    assert(sinServidor.result.value === true && (!recarga || recarga.fromServiceWorker()) &&
      estado.sinRed && estado.controlada && estado.documento && estado.worker,
      JSON.stringify({ ...estado, respuesta: recarga?.status(), viaWorker: recarga?.fromServiceWorker() }));
    await p.waitForFunction(() => document.body.innerText.includes("Disponible sin internet"));
    console.log("Reapertura sin red en el mismo navegador con", rutas.length, "recursos públicos");
  } else console.log("Sin prueba de caché ni desconexión");
  await recorrido(p, "informeAnexosConsentimiento", 360, 800);
  await recorrido(p, "informeAnexos", 390, 844, false);
  await recorrido(p, "informeAnexosConsentimiento", 360, 800, true);
} finally {
  await navegador.close();
}
