// Service worker de zamorApp: permite instalarla como app, muestra un aviso si no hay conexión y guarda la pantalla
// «sin internet» del celular (/movil) para abrirla sin señal. Los datos de esa pantalla viven cifrados en el teléfono
// (IndexedDB, src/lib/movil); aquí solo se guardan archivos de la app, nunca datos de pacientes.
// También muestra los avisos al celular (push) cuando RR. HH. se registra, pide citas o hace solicitudes (lib/push.ts).
const CACHE = "zamorapp-v5";
// Caché aparte y estable para /movil: una versión nueva de la app no puede borrar los archivos de la pantalla que
// el teléfono necesita sin señal. Se renueva entera cada vez que /movil abre con internet.
const MOVIL = "zamorapp-movil-v1";
const FIRMA = "zamorapp-firma-v1";
const PANTALLA_FIRMA = "/firma-presencial";
const SIN_CONEXION = "/sin-conexion.html";
// El actualizador conserva MOVIL. También debe conservar el logo y la pantalla de recuperación.
const INTERFAZ = [SIN_CONEXION, "/icono.svg", "/zamorapp-marca.png", "/pulso-vital.js"];
const ESPERA_RED = 4000; // con señal débil, a los 4 s se abre lo guardado

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(MOVIL).then((c) => c.addAll(INTERFAZ)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== MOVIL && k !== FIRMA).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const conTiempo = (promesa, ms) => new Promise((ok, mal) => {
  const t = setTimeout(() => mal(new Error("lento")), ms);
  promesa.then((r) => { clearTimeout(t); ok(r); }, (e) => { clearTimeout(t); mal(e); });
});

// Guarda /movil y exactamente los archivos que nombra su HTML; borra los de versiones anteriores
// (salvo las fuentes, que las pide el CSS y no aparecen en el HTML)
async function guardarMovil(respuesta) {
  const html = await respuesta.clone().text();
  const archivos = [...new Set([...html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)].map((m) => m[0]))];
  const c = await caches.open(MOVIL);
  await Promise.all(archivos.map(async (u) => {
    if (await c.match(u)) return;
    const r = await fetch(u).catch(() => null);
    if (r && r.ok) await c.put(u, r);
  }));
  await c.put("/movil", respuesta);
  const quedan = new Set([...archivos, ...INTERFAZ]);
  for (const req of await c.keys()) {
    const p = new URL(req.url).pathname;
    if (p !== "/movil" && !quedan.has(p) && !p.startsWith("/_next/static/media/")) await c.delete(req);
  }
}

const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));
async function conReintentos(request) {
  // Solo GET (el manejador ya descarta el resto): un envío con cuerpo no se repite, se duplicaría
  if (request.method !== "GET") return fetch(request);
  for (const pausa of [0, 1500, 3000]) {
    if (pausa) await esperar(pausa);
    try { return await fetch(request); } catch (e) { if (pausa === 3000) throw e; }
  }
}

async function abrirMovil(request) {
  try {
    const r = await conTiempo(fetch(request), ESPERA_RED);
    // Solo la pantalla de verdad (con sesión); una redirección al ingreso no se guarda como /movil
    if (r.ok && !r.redirected && new URL(r.url).pathname === "/movil") guardarMovil(r.clone()).catch(() => {});
    return r;
  } catch {
    return (await caches.match("/movil", { cacheName: MOVIL })) ?? (await caches.match(SIN_CONEXION));
  }
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  // Recursos públicos de la interfaz, disponibles sin señal. No se guardan páginas ni enlaces privados aquí.
  if ((url.pathname === "/icono.svg" || url.pathname === "/zamorapp-marca.png" || url.pathname === "/pulso-vital.js") && !url.search) {
    e.respondWith(caches.match(request, { cacheName: MOVIL }).then((r) => r ?? fetch(request)));
    return;
  }
  if (request.mode === "navigate" && url.pathname === PANTALLA_FIRMA && !url.search) {
    e.respondWith(conTiempo(fetch(request), ESPERA_RED).catch(async () =>
      (await caches.match(PANTALLA_FIRMA, {cacheName:FIRMA})) ?? caches.match(SIN_CONEXION)));
    return;
  }
  if (request.mode === "navigate") {
    if (url.pathname === "/movil") { e.respondWith(abrirMovil(request)); return; }
    // Cualquier otra pantalla sin señal: si el teléfono tiene la pantalla sin internet, se va a ella.
    // Al abrir la app desde el bolsillo la red del teléfono tarda en despertar y el primer pedido falla aunque haya
    // señal (31-oct: «Reintentar» que al rato sí abría): se reintenta sola dos veces antes de rendirse.
    e.respondWith(conReintentos(request).catch(async () =>
      (await caches.match("/movil", { cacheName: MOVIL })) ? Response.redirect("/movil", 302) : caches.match(SIN_CONEXION)));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(
      caches.match(request).then((guardado) =>
        guardado ?? fetch(request).then((r) => {
          if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(request, copia)); }
          return r;
        }),
      ),
    );
  }
});

// Preparar exclusivamente la pantalla pública sin sesión. Las solicitudes y las firmas
// nunca entran en la caché. El QR inicial se lee del fragmento, que no viaja por HTTP.
self.addEventListener("message", e => {
  if (e.data !== "preparar-firma" || !e.source?.url || new URL(e.source.url).pathname !== PANTALLA_FIRMA) return;
  e.waitUntil((async () => {
    const cache = await caches.open(FIRMA);
    try {
      const r = await fetch(PANTALLA_FIRMA, {credentials:"omit",redirect:"error",cache:"no-cache"});
      if (!r.ok || !r.headers.get("content-type")?.includes("text/html")) return;
      const html=await r.clone().text();
      const archivos=[...new Set([...html.matchAll(/\/_next\/static\/[a-zA-Z0-9._%()[\]\/-]+\.(?:js|css|woff2?|ttf)/g)].map(m=>m[0]))];
      if (!archivos.length || !html.includes("Firma presencial")) return;
      await Promise.all(archivos.map(async p=>{
        if (!await cache.match(p)) await cache.add(new Request(p,{credentials:"omit",redirect:"error"}));
      }));
      await cache.put(PANTALLA_FIRMA,r);
      const guardar=new Set([PANTALLA_FIRMA,...archivos]);
      for (const a of await cache.keys()) if (!guardar.has(new URL(a.url).pathname)) await cache.delete(a);
    } catch { /* Sin red, comprobar la copia ya instalada. */ }
    if (await cache.match(PANTALLA_FIRMA)) e.source.postMessage("firma-lista");
  })());
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { cuerpo: e.data ? e.data.text() : "" }; }
  const mostrar = self.registration.showNotification(d.titulo || "ZamorApp", {
    body: d.cuerpo || "",
    icon: "/icono-192.png",
    badge: "/insignia-aviso.png", // símbolo monocromo para los avisos del sistema
    data: { url: typeof d.url === "string" && /^\/(?!\/)/.test(d.url) ? d.url : "/panel" }, // solo rutas propias, nunca «//sitio-ajeno»
    tag: d.url || "zamorapp",
    renotify: true,
  });
  // Aviso de prueba (Mi perfil): le cuenta a la pantalla abierta si llegó al celular y si Android lo pudo mostrar
  const contar = (mostrado, error) => typeof d.prueba === "string"
    ? self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => l.forEach((c) => c.postMessage({ tipo: "aviso-recibido", prueba: d.prueba, mostrado, error })))
    : Promise.resolve();
  // Acuse a la nube (20261030932000): «me llegó» y si se pudo mostrar. Si un aparato deja de confirmar, la campana lo dice.
  const acuse = (mostrado) => self.registration.pushManager.getSubscription()
    .then((sub) => sub && fetch("/api/avisos/acuse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, mostrado }) }))
    .catch(() => {});
  e.waitUntil(mostrar.then(() => contar(true), (err) => contar(false, String(err && err.message || err)))
    .then(() => Notification.permission === "granted" || contar(false, "permiso " + Notification.permission))
    .then(() => acuse(Notification.permission === "granted"), () => acuse(false)));
});

// Al tocar el aviso: abre zamorApp en la pantalla del aviso (reusa una pestaña abierta si la hay)
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/panel", location.origin);
  const destino = url.origin === location.origin ? url.href : new URL("/panel", location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
    const abierta = lista.find((c) => c.url.startsWith(location.origin));
    if (abierta) return abierta.navigate(destino).then((c) => (c || abierta).focus()).catch(() => self.clients.openWindow(destino));
    return self.clients.openWindow(destino);
  }));
});
