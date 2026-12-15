// node scripts/verificar-envio-trabajador.mjs <puerto> con ZAMORAPP_PRUEBA_IMPRESION=1.
// Sólo la interfaz es real. El navegador responde a las acciones con datos sintéticos.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const puerto = Number(process.argv[2]);
assert.ok(Number.isInteger(puerto) && puerto > 0 && puerto < 65536);
const origen = "http://127.0.0.1:" + puerto;
const ruta = origen + "/imprimir/prueba/tras-firma?caso=contacto";
const navegador = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--disable-extensions", "--disable-background-networking", "--no-first-run", "--disable-sync",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});

async function ensayar(width, height, movil) {
  const p = await navegador.newPage();
  p.setDefaultTimeout(20000);
  await p.setViewport({width, height, isMobile:movil, hasTouch:movil});
  await p.setBypassServiceWorker(true);
  const preparados = [], anulados = [], errores = [];
  const fichas = {
    "ensayo-a": {trabajadorId:"persona-a", nombre:"Alfa Ficticia", fecha:"2026-12-14", telefono:"584140000000"},
    "ensayo-b": {trabajadorId:"persona-b", nombre:"Beta Ficticia", fecha:"2026-12-13", telefono:null},
  };
  function simular(argumento) {
    if (typeof argumento === "string" && Object.hasOwn(fichas, argumento)) {
      return { ...fichas[argumento], consultaId:argumento, firmada:true, revision:1, anterior:false,
        enCorreccion:false, versiones:[], noDisponibles:{}, opciones:{orden:[],referencia:[]}, envios:[],
        frases: argumento === "ensayo-a" ? [{texto:"Ejemplo de Alfa"}] : [] };
    }
    if (typeof argumento === "object" && argumento?.documentos) {
      preparados.push(argumento);
      const telefono = argumento.telefonoConfirmado;
      if (argumento.guardarTelefono) fichas[argumento.consultaId].telefono = telefono;
      return {ok:true, paquete:"paquete-" + preparados.length, telefono, whatsapp:"https://wa.me/" + telefono + "?text=prueba"};
    }
    if (typeof argumento === "string" && /^paquete-\d+$/.test(argumento)) {
      anulados.push(argumento);
      return {ok:true};
    }
    throw Error("Acción de prueba inesperada");
  }

  // Ningún POST sale del navegador, ni siquiera hacia el servidor de pruebas.
  await p.setRequestInterception(true);
  p.on("request", async r => {
    try {
      const u = new URL(r.url());
      if (u.origin === origen && r.method()==="POST" && r.headers()["next-action"]) {
        const [arg] = JSON.parse(r.postData() ?? await r.fetchPostData());
        const respuesta = simular(arg);
        await r.respond({status:200, contentType:"text/x-component", body:"0:" + JSON.stringify({a:respuesta,f:[]}) + "\n"});
      } else if (r.method()==="GET" && u.origin === origen &&
          (u.href===ruta || u.pathname.startsWith("/_next/") || ["image","font","manifest"].includes(r.resourceType()))) {
        await r.continue();
      } else {
        if (u.origin !== origen && !["blob:", "data:"].includes(u.protocol)) errores.push("Petición fuera del servidor local");
        await r.abort();
      }
    } catch (e) {
      errores.push(e.message);
      if (!r.isInterceptResolutionHandled()) await r.abort();
    }
  });
  await p.evaluateOnNewDocument(() => {
    window.intentosExternos = 0;
    window.open = () => { window.intentosExternos++; return null; };
    document.addEventListener("click", e => {
      if (e.target.closest("a[href]")) { e.preventDefault(); window.intentosExternos++; }
    }, true);
  });
  p.on("pageerror", e => errores.push(e.message));
  p.on("popup", () => errores.push("Se intentó abrir otra ventana"));
  const respuesta = await p.goto(ruta,{waitUntil:"networkidle2",timeout:120000});
  assert.equal(respuesta.status(),200);

  const control = async (texto, clase="button") => (await p.waitForFunction((texto,clase) =>
    Array.from(document.querySelectorAll(clase)).find(el=> el.offsetWidth && el.textContent.trim().startsWith(texto)),
    {},texto,clase)).asElement();
  // No hacer clic mientras el diálogo se abre o el confirmador anterior aún
  // devuelve el foco. El centro debe recibir realmente el toque y estar visible.
  const activar = async elemento => {
    await elemento.evaluate(async el=>{
      const dialogo = el.closest('[role="dialog"]');
      await Promise.allSettled((dialogo?.getAnimations() ?? []).map(a=>a.finished));
      el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
    });
    await p.waitForFunction(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },{},elemento);
    if (movil) await elemento.tap();
    else await elemento.click();
  };
  const pulsar = async texto => {
    const boton = await control(texto);
    assert.equal(await boton.evaluate(el=>el.disabled),false,texto);
    await activar(boton);
  };
  const marcar = async texto => {
    const etiqueta=await control(texto,"label");
    const casilla=await etiqueta.$('input[type="checkbox"]');
    assert.equal(await casilla.evaluate(el=>el.checked),false,texto);
    await activar(casilla);
    assert.ok(await casilla.evaluate(el=>el.checked), "No se activó la casilla «" + texto + "»");
  };
  const escribir = async texto => {
    await p.$eval("#tel-trabajador",(el,valor)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,valor);
      el.dispatchEvent(new Event("input",{bubbles:true}));
    },texto);
  };
  const comprobarFicha = async (nombre, telefono) => {
    await p.waitForFunction((nombre,tel) =>
      document.querySelector("#tel-trabajador")?.value === tel &&
      document.querySelector("#msg-trabajador")?.value.includes(nombre),{},nombre,telefono);
    assert.equal(await p.$$eval('[role="dialog"] input:checked', xs=>xs.length),0);
    assert.equal(await p.$('a[href^="https://wa.me/"]'),null);
  };
  const sinDesborde = async () => {
    assert.ok(await p.$eval('[role="dialog"]', d=> d.scrollWidth <= d.clientWidth+2 && d.clientWidth <= window.innerWidth),
      "Desborde horizontal en " + width);
  };
  const asistencia = "Constancia de atención";
  const guardar = "Guardar también este celular en la ficha";
  const confirmar = "Confirmo que";
  await p.click("[data-accion=whatsapp-trabajador]");
  await comprobarFicha("Alfa","0414-0000000");
  await p.waitForSelector("#frase-trabajador");
  await p.type("#frase-trabajador"," anotación privada ficticia");
  assert.match(await p.$eval("#frase-trabajador",e=>e.value), /privada ficticia/);
  await marcar(asistencia);
  await marcar(confirmar);
  await p.select('[role="dialog"] select',"ensayo-b");
  await comprobarFicha("Beta","");
  assert.equal(await p.$("#frase-trabajador"), null, "Una frase privada quedó en otra consulta");
  await sinDesborde();
  await marcar(asistencia);
  await escribir("0414 000 0001");
  await marcar(guardar);
  await marcar(confirmar);
  // Incluso un dígito distinto debe exigir confirmación nueva y borrar el guardado.
  await escribir("0414 000 0002");
  assert.ok(await (await control("Confirma el celular")).evaluate(el=>el.disabled));
  assert.equal(await (await control(guardar,"label")).evaluate(el=>el.querySelector("input").checked), false);
  assert.equal(preparados.length,0);

  for (const guardarTelefono of [false,true]) {
    if (guardarTelefono) {
      await escribir("0414 000 0002");
      await marcar(guardar);
    }
    const texto = await (await control(confirmar,"label")).evaluate(el=>el.textContent);
    assert.ok(texto.includes("+584140000002") && texto.includes("Beta Ficticia"));
    await marcar(confirmar);
    await pulsar("Preparar enlace · 1 documento");
    const selector = 'section[aria-label="Enlace preparado"]';
    await p.waitForSelector(selector + " a[target=_blank]");
    const enlace = await p.$eval(selector, el=>({texto:el.textContent,href:el.querySelector("a").href}));
    assert.equal(enlace.href,"https://wa.me/584140000002?text=prueba");
    assert.ok(enlace.texto.includes("Beta Ficticia") && enlace.texto.includes("+584140000002"));
    assert.equal(preparados.length,guardarTelefono?2:1);
    const datos = preparados.at(-1);
    assert.equal(datos.consultaId,"ensayo-b");
    assert.equal(datos.trabajadorId,"persona-b");
    assert.equal(datos.frase,"");
    assert.equal(datos.telefono,"0414 000 0002");
    assert.equal(datos.telefonoConfirmado,"584140000002");
    assert.equal(datos.guardarTelefono,guardarTelefono);
    assert.deepEqual(datos.documentos.map(d=>d.tipo),["atencion"]);
    await sinDesborde();
    // No seguir el enlace. Probar su anulación o la siguiente captura.
    if (!guardarTelefono) {
      await pulsar("Anular este enlace");
      await pulsar("Anular enlace");
      await p.waitForFunction(()=>document.querySelector("#tel-trabajador")?.value==="" &&
        !document.querySelector('[role="dialog"][data-state="closed"]'));
      assert.deepEqual(anulados,["paquete-1"]);
      assert.equal(await p.$(selector),null);
    } else {
      await pulsar("Preparar otro envío");
      await comprobarFicha("Beta","0414-0000002");
      await p.select('[role="dialog"] select',"ensayo-a");
      await comprobarFicha("Alfa","0414-0000000");
    }
  }
  assert.equal(p.url(),ruta);
  assert.equal(await p.evaluate(()=>window.intentosExternos),0);
  assert.deepEqual(errores,[]);
  await p.close();
  console.log(width + " px. Cambio de consulta, confirmación, guardado opcional y enlace ficticio comprobados.");
}

try {
  await ensayar(1366,800,false);
  await ensayar(390,844,true);
} finally {
  await navegador.close();
}
