// Prueba integral de la puerta local: base local real (PostgreSQL), nube simulada sobre la base de prueba
// con las migraciones reales. Requiere: PG_BIN (initdb/pg_ctl), NUBE_DB (base de supabase/pruebas/correr.sh)
// y no correr como root (PostgreSQL no lo permite). En Windows, ZAMORAPP_POSTGREST apunta al PostgREST real.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { serieLibre, simularNube } from "./simulador-nube.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../..");
const NUBE_DB = process.env.NUBE_DB;
const postgrestReal = !!process.env.ZAMORAPP_POSTGREST; // en Windows el CI usa el real (no simula caídas)
const omitir = !NUBE_DB || !process.env.PG_BIN ? "Faltan NUBE_DB o PG_BIN" : false;

const datos = fs.mkdtempSync(path.join(os.tmpdir(), "zamorapp-"));
let nube, puerta, motor, estado, replicaObj, nubeObj, bandejaObj, bloquesObj, respaldoObj, urlPuerta, CONFIG;
const lineas = []; // lo que la puerta anota en puerta.log
const lineasBandeja = []; // lo que anota la bandeja
const lineasReplica = []; // lo que anota la réplica (también va a puerta.log)
// En el CI de Windows (o con DIAGNOSTICO=1) todo lo que anotan la puerta, la nube, la réplica y la bandeja sale también
// por la consola, con el reloj de cada prueba: el registro en memoria se pierde al fallar
const diag = !!(process.env.GITHUB_ACTIONS || process.env.DIAGNOSTICO);
const anotar = (origen) => (l) => { if (origen === "puerta") lineas.push(l); if (origen === "bandeja") lineasBandeja.push(l); if (origen === "réplica") lineasReplica.push(l); if (diag) console.log(`[diag ${origen} ${(performance.now() / 1000).toFixed(1)}] ${l}`); };
const CONTROL = crypto.randomBytes(24).toString("hex"); // la clave de control que el programa da a la puerta

async function pedir(ruta, { metodo = "GET", token, cuerpo, cabeceras = {} } = {}) {
  const r = await fetch(`${urlPuerta}${ruta}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...cabeceras },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const texto = await r.text();
  return { status: r.status, json: texto ? JSON.parse(texto) : null };
}

before(async () => {
  if (omitir) return;
  // Datos propios: la consulta borrador del médico A. En Linux la dejaba supabase/pruebas/85 (correr.sh corre todas
  // las pruebas de la base); el CI de Windows solo carga 10_datos.sql y no existía: «dos equipos» y las que siguen fallaban
  await enBase(NUBE_DB, `insert into clinico.consultas (id, org_id, empresa_id, trabajador_id, estado)
    values ($1, '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-00000000000a', 'borrador')
    on conflict (id) do nothing`, ["40000000-0000-0000-0000-0000000000d2"]); // CONSULTA_MED (se declara más abajo)
  const simuladorPostgrest = path.join(datos, process.platform === "win32" ? "postgrest.cmd" : "postgrest.sh");
  if (!process.env.ZAMORAPP_POSTGREST) {
    fs.writeFileSync(simuladorPostgrest, `#!/bin/sh\nexec "${process.execPath}" "${path.join(aqui, "simulador-postgrest.mjs")}" "$1"\n`, { mode: 0o755 });
  }
  nube = simularNube({ baseUrl: NUBE_DB, usuarios: {
    "admin@x": { id: "00000000-0000-0000-0000-0000000000a1", clave: "clave-admin" },
    "meda@x": { id: "00000000-0000-0000-0000-0000000000a2", clave: "clave-med", usuario: "richard" },
  } });
  await new Promise((ok) => nube.servidor.listen(0, "127.0.0.1", ok));
  Object.assign(process.env, {
    ZAMORAPP_DATOS: datos,
    ZAMORAPP_NUBE_URL: `http://127.0.0.1:${nube.servidor.address().port}`,
    ZAMORAPP_NUBE_ANON: "anon-prueba",
    ZAMORAPP_LLAVE: crypto.randomBytes(32).toString("hex"),
    ZAMORAPP_PG_BIN: process.env.PG_BIN,
    ZAMORAPP_POSTGREST: process.env.ZAMORAPP_POSTGREST || simuladorPostgrest,
    ZAMORAPP_MIGRACIONES: path.join(raiz, "supabase/migrations"),
    ZAMORAPP_BASE_EXTRA: path.join(raiz, "escritorio/base"),
    ZAMORAPP_STUBS: path.join(raiz, "supabase/pruebas/00_stubs_supabase.sql"),
    PUERTO_BASE: "55329", PUERTO_POSTGREST: "55330",
  });
  const { Estado } = await import("../puerta/estado.mjs");
  const { Motor } = await import("../puerta/motor.mjs");
  const { Nube } = await import("../puerta/nube.mjs");
  const { Replica } = await import("../puerta/replica.mjs");
  const { Bandeja } = await import("../puerta/bandeja.mjs");
  const { Bloques } = await import("../puerta/bloques.mjs");
  const { Respaldo } = await import("../puerta/respaldo.mjs");
  const { crearPuerta } = await import("../puerta/servidor.mjs");
  ({ CONFIG } = await import("../puerta/config.mjs"));
  estado = new Estado(datos, CONFIG.llave);
  motor = new Motor(estado);
  await motor.iniciar();
  nubeObj = new Nube(estado, anotar("nube"));
  await nubeObj.comprobar();
  replicaObj = new Replica(estado, nubeObj, motor, anotar("réplica"));
  bandejaObj = new Bandeja(estado, nubeObj, motor, replicaObj, anotar("bandeja"));
  bloquesObj = new Bloques(estado, nubeObj, motor, replicaObj);
  respaldoObj = new Respaldo({ estado, nube: nubeObj, motor, replica: replicaObj, sincronizar: async () => { await nubeObj.comprobar(); await bandejaObj.subir(); await replicaObj.ciclo(); } });
  puerta = crearPuerta({ estado, nube: nubeObj, motor, replica: replicaObj, bandeja: bandejaObj, bloques: bloquesObj, respaldo: respaldoObj, origen: "http://127.0.0.1:54332", control: CONTROL, registro: anotar("puerta") });
  await new Promise((ok) => puerta.listen(0, "127.0.0.1", ok));
  urlPuerta = `http://127.0.0.1:${puerta.address().port}`;
}, { timeout: 240_000 });

afterEach(async (t) => {
  if (!diag || !nubeObj) return;
  try { console.log(`[diag bandeja] ${JSON.stringify(await enLocal("select tabla, fila_id, op, estado, version_base, motivo from local.bandeja order by orden"))}`); } catch {}
  const r = nubeObj.reloj;
  console.log(`[diag reloj] ${t.name.slice(0, 60)}: ahora=${new Date(r.ahora()).toISOString()} windows=${new Date(r.fecha()).toISOString()} ancla=${r.ancla ? new Date(r.ancla.nube).toISOString() + "@" + Math.round(r.ancla.mono) : "no"} mono=${Math.round(r.mono())} piso=${r.estado.d.reloj?.piso ? new Date(r.estado.d.reloj.piso).toISOString() : 0} enLinea=${nubeObj.enLinea}`);
});

after(async () => {
  puerta?.closeAllConnections?.();
  puerta?.close();
  motor?.detener();
  await nube?.cerrar();
  fs.rmSync(datos, { recursive: true, force: true });
});

let tokenAdmin, tokenMed;

test("entrar con internet y registrar la PC", { skip: omitir }, async () => {
  const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } });
  assert.equal(r.status, 200);
  tokenAdmin = r.json.access_token;
  assert.equal((await pedir("/auth/v1/user", { token: tokenAdmin })).json.id, "00000000-0000-0000-0000-0000000000a1");
  // Una serie que ninguna PC tiene: la base de prueba conserva los equipos de las pruebas anteriores (CI #263)
  const serie = await serieLibre(NUBE_DB);
  const eq = await pedir("/zamorapp/equipo", { metodo: "POST", token: tokenAdmin, cuerpo: { nombre: "PC de prueba", serie } });
  assert.equal(eq.status, 200, JSON.stringify(eq.json));
  assert.ok(estado.d.equipo.secreto.length === 64);
  // Pedir una serie que ya tiene otra PC: 409 con mensaje claro (antes, 500 «Error interno de la puerta local»)
  const equipoAntes = estado.d.equipo.id;
  const repetida = await pedir("/zamorapp/equipo", { metodo: "POST", token: tokenAdmin, cuerpo: { nombre: "Otra", serie } });
  assert.equal(repetida.status, 409, JSON.stringify(repetida.json));
  assert.equal(repetida.json.code, "serie_usada");
  assert.equal(estado.d.equipo.id, equipoAntes, "la PC no pierde su registro");
});

test("las gestiones del agente se consultan en la nube y su aprobación no se encola sin internet", {skip: omitir}, async () => {
  const tabla = "/rest/v1/agentes_gestiones";
  const r = await pedir(tabla + "?select=id&limit=1", {token: tokenAdmin});
  assert.equal(r.status, 200);
  assert.ok(nube.estado.rest.includes(tabla));
  nube.estado.caida = true;
  try {
    await nubeObj.comprobar();
    const lectura = await pedir(tabla + "?select=id", {token: tokenAdmin});
    assert.equal(lectura.status, 503);
    const decision = await pedir("/rest/v1/rpc/decidir_gestion_agente", {metodo: "POST", token: tokenAdmin,
      cuerpo: { p_id: "28900000-0000-4000-8000-000000000099", p_decision: "aprobada" }});
    assert.equal(decision.status, 503);
    assert.match(decision.json.message, /requiere internet/);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
  }
});

test("clave equivocada con internet: la nube la rechaza", { skip: omitir }, async () => {
  const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "otra" } });
  assert.equal(r.status, 400);
});

test("primera copia completa a la PC", { skip: omitir }, async () => {
  await replicaObj.ciclo();
  assert.equal(replicaObj.error, null);
  assert.ok(estado.d.copiaCompleta);
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  const { rows } = await c.query("select count(*)::int n from public.trabajadores");
  const cats = await c.query("select count(*)::int n from public.listas");
  await c.end();
  assert.ok(rows[0].n >= 2, `trabajadores locales: ${rows[0].n}`);
  assert.ok(cats.rows[0].n > 0);
});

test("facturación sin internet: conserva el borrador y sincroniza sus renglones sin duplicar el cobro", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  assert.equal(replicaObj.usuarioSincronia(), "00000000-0000-0000-0000-0000000000a1", "la sesión de copia tiene permiso de facturación");
  const org = "10000000-0000-0000-0000-000000000001";
  const empresa = "20000000-0000-0000-0000-00000000000a";
  const nota = crypto.randomUUID(), consulta = crypto.randomUUID(), anterior = crypto.randomUUID();
  const ruta = "/rest/v1/rpc/reemplazar_renglones_cobro";
  await enNube("insert into public.cobros (id, org_id, empresa_id) values ($1,$2,$3)", [nota, org, empresa]);
  await enNube(`insert into clinico.consultas (id, org_id, empresa_id, trabajador_id, profesional_externo, precio_externo_usd)
    values ($1,$2,$3,$4,'Profesional de prueba',30)`, [consulta, org, empresa, TRAB]);
  await enNube(`insert into clinico.adjuntos (org_id, trabajador_id, consulta_id, nombre, ruta, tipo_mime, tamano)
    values ($1,$2,$3,'Prueba de facturación.pdf',$4,'application/pdf',120)`, [org, TRAB, consulta, `${org}/${TRAB}/${consulta}.pdf`]);
  await enNube(`insert into public.cobro_items (id, cobro_id, org_id, consulta_id, descripcion, precio_usd)
    values ($1,$2,$3,$4,'Evaluación inicial ficticia',30)`, [anterior, nota, org, consulta]);

  await replicaObj.cicloTrasEscritura();
  assert.equal(replicaObj.error, null, "se completó una copia posterior a la creación del borrador");
  const items = "select id, consulta_id, descripcion, cantidad::int, precio_usd::int from public.cobro_items where cobro_id=$1 order by orden";
  const [original] = await enLocal(items, [nota]);
  assert.equal(original?.id, anterior, "el renglón original bajó a Escritorio antes de desconectar");

  const externo = { consulta_id: consulta, descripcion: "Evaluación externa ficticia", cantidad: 1, precio_usd: 30, orden: 0 };
  const adicional = { descripcion: "Servicio de prueba", cantidad: 2, precio_usd: 15, orden: 1 };
  const guardar = (renglones) => pedir(ruta, { metodo: "POST", token: tokenAdmin, cuerpo: { p_cobro: nota, p_items: renglones } });
  nube.estado.rest = [];
  nube.estado.caida = true;
  try {
    await nubeObj.comprobar();
    assert.equal(nubeObj.enLinea, false);
    const cabecera = await pedir(`/rest/v1/cobros?id=eq.${nota}`, {
      metodo: "PATCH", token: tokenAdmin, cuerpo: { observacion: "Borrador editado sin internet" },
    });
    assert.ok([200, 204].includes(cabecera.status), JSON.stringify(cabecera.json));
    const cambio = await guardar([externo, adicional]);
    assert.ok([200, 204].includes(cambio.status), JSON.stringify(cambio.json));
    assert.ok(!nube.estado.rest.includes(ruta), "la edición se resuelve en la copia local");
    const local = await enLocal(items, [nota]);
    assert.deepEqual(local.map(({ descripcion, cantidad, precio_usd }) => ({ descripcion, cantidad, precio_usd })),
      [externo, adicional].map(({ descripcion, cantidad, precio_usd }) => ({ descripcion, cantidad, precio_usd })));
    assert.equal(local.reduce((total, fila) => total + fila.cantidad * fila.precio_usd, 0), 60);
    assert.equal(local[0].consulta_id, consulta);

    const rechazo = await guardar([{ ...externo, precio_usd: 31 }, adicional]);
    assert.equal(rechazo.status, 400, JSON.stringify(rechazo.json));
    assert.equal(rechazo.json.code, "22023");
    assert.deepEqual(await enLocal(items, [nota]), local, "el fallo conserva el borrador completo");
    assert.deepEqual(await enNube(items, [nota]), [original], "sin conexión la nube conserva la versión previa");

    nube.estado.caida = false;
    await nubeObj.comprobar();
    await bandejaObj.subir();
    await bandejaObj.subir();
    assert.deepEqual(await enNube(items, [nota]), local, "la nube conserva el total y ninguna línea queda duplicada");
    assert.deepEqual(await enNube("select estado, observacion from public.cobros where id=$1", [nota]),
      [{ estado: "borrador", observacion: "Borrador editado sin internet" }]);
    const ids = [anterior, ...local.map(fila => fila.id)];
    assert.deepEqual(await enLocal("select estado from local.bandeja where tabla='public.cobro_items' and fila_id=any($1::uuid[])", [ids]), []);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
  }
});

test("C13: el avance de la copia llega al total y /zamorapp/estado lo da sin nombres de tabla", { skip: omitir }, async () => {
  const p = replicaObj.progreso;
  assert.ok(p && p.total > 0, "hay progreso");
  assert.equal(p.hechas, p.total);
  assert.ok(p.filas >= 2);
  const r = await pedir("/zamorapp/estado");
  assert.deepEqual(Object.keys(r.json.copia).sort(), ["filas", "hechas", "total"]);
});

test("catálogos al día: la firma y el sello cargados después de la copia y los ajustes de la organización llegan a la PC", { skip: omitir }, async () => {
  // 04-nov-2026: «Firmar y cerrar» en el escritorio imprimía sin firma ni sello. La copia de perfiles no traía firma_url
  // (columna privada) y los catálogos bajaban solo en la copia completa. Desde 20261030951000 solo baja la firma de quien
  // sincroniza (aquí el administrador a1): la de otro médico no llega a esta PC.
  const marca = `data:image/png;base64,F${Date.now()}`;
  const lema = `Lema ${Date.now()}`;
  await enBase(NUBE_DB, "update public.perfiles set firma_url = $1, sello_url = $1 where id = '00000000-0000-0000-0000-0000000000a1'", [marca]);
  await enBase(NUBE_DB, "update public.perfiles set firma_url = $1 where id = '00000000-0000-0000-0000-0000000000a2'", [`${marca}ajena`]);
  await enBase(NUBE_DB, "update public.organizaciones set ajustes = coalesce(ajustes, '{}') || jsonb_build_object('membrete_lema', $1::text) where id = '10000000-0000-0000-0000-000000000001'", [lema]);
  replicaObj.revisarCatalogos();
  await replicaObj.ciclo();
  assert.equal(replicaObj.error, null);
  const [p] = await enLocal("select firma_url, sello_url from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'");
  assert.equal(p.firma_url, marca, "la firma llegó a la copia");
  assert.equal(p.sello_url, marca, "el sello llegó a la copia");
  const [ajena] = await enLocal("select firma_url from public.perfiles where id = '00000000-0000-0000-0000-0000000000a2'");
  assert.notEqual(ajena?.firma_url, `${marca}ajena`, "la firma de otro médico no baja a esta PC");
  const [o] = await enLocal("select ajustes->>'membrete_lema' lema from public.organizaciones where id = '10000000-0000-0000-0000-000000000001'");
  assert.equal(o.lema, lema, "los ajustes de la organización llegaron a la copia");
  assert.ok(lineasReplica.some((l) => /catálogo public\.perfiles al día/.test(l)));
  // Sin cambios en la nube, la revisión siguiente no vuelve a bajar nada
  const antes = lineasReplica.length;
  replicaObj.revisarCatalogos();
  await replicaObj.ciclo();
  assert.ok(!lineasReplica.slice(antes).some((l) => /catálogo .* al día/.test(l)), "sin cambios no se baja de nuevo");
});

test("un catálogo que falla al bajar no frena a los demás ni al ciclo, y se reintenta en el ciclo siguiente", { skip: omitir }, async () => {
  const marca = `data:image/png;base64,R${Date.now()}`;
  const lema = `Reintento ${Date.now()}`;
  await enBase(NUBE_DB, "update public.perfiles set firma_url = $1 where id = '00000000-0000-0000-0000-0000000000a1'", [marca]);
  await enBase(NUBE_DB, "update public.organizaciones set ajustes = coalesce(ajustes, '{}') || jsonb_build_object('membrete_lema', $1::text) where id = '10000000-0000-0000-0000-000000000001'", [lema]);
  const rpc = nubeObj.rpc.bind(nubeObj);
  let cortes = 0;
  nubeObj.rpc = async (uid, f, args, op) => {
    if (f === "instantanea" && args?.p_tabla === "public.perfiles" && cortes === 0) { cortes++; throw Object.assign(new Error("corte simulado"), { status: 503 }); }
    return rpc(uid, f, args, op);
  };
  try {
    replicaObj.revisarCatalogos();
    await replicaObj.ciclo();
    assert.equal(replicaObj.error, null, "el ciclo no falla por un catálogo");
    assert.equal(cortes, 1);
    const [o] = await enLocal("select ajustes->>'membrete_lema' lema from public.organizaciones where id = '10000000-0000-0000-0000-000000000001'");
    assert.equal(o.lema, lema, "los demás catálogos sí bajaron");
    const [p1] = await enLocal("select firma_url from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'");
    assert.notEqual(p1.firma_url, marca, "el que falló quedó como estaba");
    assert.ok(lineasReplica.some((l) => /catálogo public\.perfiles no se pudo bajar \(HTTP 503\)/.test(l)));
    assert.ok(!lineasReplica.some((l) => /corte simulado/.test(l)), "el texto del error no va al registro");
    await replicaObj.ciclo(); // sin revisarCatalogos ni esperar 2 min: el fallo pide reintento
    const [p2] = await enLocal("select firma_url from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'");
    assert.equal(p2.firma_url, marca, "en el ciclo siguiente llegó");
  } finally { nubeObj.rpc = rpc; }
});

test("con internet, la app lee de la nube", { skip: omitir }, async () => {
  const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(r.status, 200);
  tokenMed = r.json.access_token;
  const t = await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenMed });
  assert.equal(t.status, 200);
  assert.ok(t.json.every((f) => f.empresa_id === "20000000-0000-0000-0000-00000000000a"));
});

test("solo la cuenta titular puede consultar los detalles de la PC, aun con otro rol administrativo en caché", { skip: omitir }, async () => {
  const verBasico = async (token) => {
    const { status, json } = await pedir("/zamorapp/estado", { token });
    assert.equal(status, 200);
    assert.equal(typeof json.enLinea, "boolean");
    for (const campo of ["bandeja", "respaldo", "adjuntos", "numerosLibres", "error", "motivo", "incompatible"]) {
      assert.ok(!(campo in json), campo);
    }
  };
  await verBasico();
  const med = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  const rol = med.rol;
  try {
    for (const otro of [rol, "enfermeria", "rrhh", "administrador", "gerente_medico"]) {
      med.rol = otro;
      await verBasico(tokenMed);
      for (const ruta of ["/zamorapp/bandeja", "/zamorapp/bandeja/resumen", "/zamorapp/respaldo"]) {
        assert.equal((await pedir(ruta, { token: tokenMed })).status, 403, otro + " " + ruta);
      }
    }
  } finally { med.rol = rol; }
  const completo = await pedir("/zamorapp/estado", { token: tokenAdmin });
  assert.ok(completo.json.bandeja && completo.json.respaldo);
});

test("con internet y la copia al día: las lecturas salen de la copia local, sin ir a la nube", { skip: omitir }, async () => {
  await replicaObj.ciclo();
  assert.equal(replicaObj.error, null);
  const e = await pedir("/zamorapp/estado");
  assert.equal(e.json.lecturaLocal, true);
  nube.estado.rest = [];
  const t = await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenMed });
  assert.equal(t.status, 200);
  assert.ok(t.json.length >= 1);
  assert.ok(t.json.every((f) => f.empresa_id === "20000000-0000-0000-0000-00000000000a"), "la copia aplica las mismas reglas de acceso");
  assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), `fue a la nube: ${nube.estado.rest.join(", ")}`);
  // Una función de lectura (stable) también sale de la copia
  const f = await pedir("/rest/v1/rpc/trabajadores_por_empresa", { metodo: "POST", token: tokenMed, cuerpo: {} });
  assert.equal(f.status, 200);
  assert.ok(!nube.estado.rest.includes("/rest/v1/rpc/trabajadores_por_empresa"));
});

test("lo que la copia no trae se lee de la nube aunque la copia esté al día (accesos, embebidos)", { skip: omitir }, async () => {
  nube.estado.rest = [];
  const a = await pedir("/rest/v1/accesos?select=id&limit=1", { token: tokenAdmin });
  assert.notEqual(a.status, 404);
  assert.ok(nube.estado.rest.includes("/rest/v1/accesos"), "accesos no está en la copia: va a la nube");
  nube.estado.rest = [];
  await pedir("/rest/v1/trabajadores?select=id,accesos(id)&limit=1", { token: tokenAdmin });
  assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "un embebido que la copia no trae manda toda la lectura a la nube");
  nube.estado.rest = [];
  await pedir("/rest/v1/trabajadores?select=id,empresa:empresas(nombre)&limit=1", { token: tokenAdmin });
  assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), "con todo en la copia, sigue en local");
  nube.estado.rest = [];
  await pedir("/rest/v1/trabajadores?select=id,...accesos(id)&limit=1", { token: tokenAdmin });
  assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "un embebido con ... (spread) también se ve");
  nube.estado.rest = [];
  await pedir("/rest/v1/rpc/miembros_con_correo", { metodo: "POST", token: tokenAdmin, cuerpo: {} });
  assert.ok(nube.estado.rest.includes("/rest/v1/rpc/miembros_con_correo"), "una función de lectura que usa datos fuera de la copia va a la nube");
  nube.estado.rest = [];
  await pedir("/rest/v1/rpc/estado_respaldo", { metodo: "POST", token: tokenAdmin, cuerpo: {} });
  assert.ok(nube.estado.rest.includes("/rest/v1/rpc/estado_respaldo"), "el estado del respaldo se lee de la nube (la copia no trae public.respaldos)");
  nube.estado.rest = [];
  await pedir("/rest/v1/ultima_aptitud?select=trabajador_id&limit=1", { token: tokenAdmin });
  assert.ok(!nube.estado.rest.includes("/rest/v1/ultima_aptitud"), "una vista sobre tablas de la copia se lee en local");
});

test("tras guardar en la nube se lee de la nube hasta que el cambio baja; luego otra vez de la copia", { skip: omitir }, async () => {
  nube.estado.rest = [];
  // Una escritura en algo que la copia trae (un catálogo: no se guarda en la PC), aunque la nube la rechace por datos
  // incompletos, va a la nube y marca «hay cambios por bajar»
  const w = await pedir("/rest/v1/organizaciones", { metodo: "POST", token: tokenAdmin, cuerpo: { nombre: null } });
  assert.notEqual(w.status, 503);
  assert.ok(nube.estado.rest.includes("/rest/v1/organizaciones"));
  await replicaObj.enCurso; // la escritura disparó una sincronía
  // Mientras una sincronía posterior no termine, la lectura va a la nube
  const ciclo = replicaObj.inicioCiclo;
  replicaObj.inicioCiclo = 0;
  nube.estado.rest = [];
  const r1 = await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin });
  assert.equal(r1.status, 200);
  assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "con una escritura en la nube pendiente de bajar se lee de la nube");
  assert.equal((await pedir("/zamorapp/estado")).json.lecturaLocal, false);
  replicaObj.inicioCiclo = ciclo;
  await replicaObj.ciclo();
  nube.estado.rest = [];
  const r2 = await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin });
  assert.equal(r2.status, 200);
  assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), "tras la sincronía se vuelve a leer de la copia");
});

test("copia vieja (más de 1 min) o con error: se lee de la nube", { skip: omitir }, async () => {
  const guardada = replicaObj.ultimaMs;
  replicaObj.ultimaMs = performance.now() - 120_000;
  nube.estado.rest = [];
  const r = await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin });
  assert.equal(r.status, 200);
  assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "copia vieja: va a la nube");
  replicaObj.ultimaMs = guardada;
  replicaObj.error = "prueba";
  nube.estado.rest = [];
  await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin });
  assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "sincronía con error: va a la nube");
  replicaObj.error = null;
});

// Medido en la PC de Cesar el 6-nov: el Inicio llamaba recordar_alertas (aviso de la campana) en cada visita y eso
// mandaba TODAS las lecturas a la nube hasta la sincronía siguiente: 1 s por pantalla en vez de 0,1 s
test("avisos y escrituras que la copia no trae no mandan las lecturas a la nube", { skip: omitir }, async () => {
  await replicaObj.ciclo();
  for (const [ruta, cuerpo] of [["/rest/v1/rpc/recordar_alertas", {}], ["/rest/v1/rpc/purgar_solicitudes_paciente", {}], ["/rest/v1/accesos", { motivo: "x" }]]) {
    nube.estado.rest = [];
    await pedir(ruta, { metodo: "POST", token: tokenAdmin, cuerpo });
    assert.ok(nube.estado.rest.includes(ruta), `${ruta} va a la nube`);
    nube.estado.rest = [];
    assert.equal((await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin })).status, 200);
    assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), `tras ${ruta} se sigue leyendo de la copia`);
  }
});

test("una escritura durante una sincronía en curso encadena otra al terminar (no espera 30 s)", { skip: omitir }, async () => {
  await replicaObj.ciclo();
  nube.estado.latenciaMs = 150; // la sincronía tarda: la escritura llega con una en curso
  const enCurso = replicaObj.ciclo();
  await pedir("/rest/v1/organizaciones", { metodo: "POST", token: tokenAdmin, cuerpo: { nombre: null } });
  await enCurso;
  nube.estado.latenciaMs = 0;
  // La que estaba en curso empezó antes de la escritura: sin la vuelta encadenada se leería de la nube hasta la próxima
  const espera = performance.now();
  while (!(await pedir("/zamorapp/estado")).json.lecturaLocal && performance.now() - espera < 20_000) await new Promise((r) => setTimeout(r, 100));
  assert.equal((await pedir("/zamorapp/estado")).json.lecturaLocal, true, "la vuelta encadenada bajó la escritura");
});

test("al abrir, antes de la primera sincronía, se lee la copia que quedó en disco", { skip: omitir }, async () => {
  const { crearPuerta } = await import("../puerta/servidor.mjs");
  // Una puerta recién abierta con la copia completa en disco y la sincronía aún sin terminar
  const replicaNueva = Object.assign(Object.create(Object.getPrototypeOf(replicaObj)), replicaObj, { ultimaMs: null, inicioCiclo: 0, error: null, enCurso: null });
  const otra = crearPuerta({ estado, nube: nubeObj, motor, replica: replicaNueva, bandeja: bandejaObj, bloques: bloquesObj, origen: "http://127.0.0.1:54332", control: CONTROL, registro: () => {} });
  await new Promise((ok) => otra.listen(0, "127.0.0.1", ok));
  try {
    const leer = (url) => fetch(`http://127.0.0.1:${otra.address().port}${url}`, { headers: { Authorization: `Bearer ${tokenAdmin}` } });
    nube.estado.rest = [];
    assert.equal((await leer("/rest/v1/trabajadores?select=id")).status, 200);
    assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), "al abrir se lee de la copia");
    // Pasado el tope sin una sincronía buena, vuelve la regla de siempre
    const tope = CONFIG.lecturaAlAbrirMs; CONFIG.lecturaAlAbrirMs = 0;
    nube.estado.rest = [];
    await leer("/rest/v1/trabajadores?select=id");
    assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "pasado el tope, a la nube");
    CONFIG.lecturaAlAbrirMs = tope;
  } finally { otra.closeAllConnections?.(); otra.close(); }
});

test("sin internet, una lectura sale de la copia sin esperar a que la nube conteste", { skip: omitir }, async () => {
  nubeObj.marcarCaida("prueba");
  nubeObj.revisadaEn = performance.now() - 60_000; // toca volver a preguntar
  nube.estado.latenciaMs = 3000; // la nube tarda en contestar
  try {
    const a = performance.now();
    assert.equal((await pedir("/rest/v1/trabajadores?select=id", { token: tokenAdmin })).status, 200);
    assert.ok(performance.now() - a < 1500, `la lectura esperó ${Math.round(performance.now() - a)} ms a la nube`);
  } finally {
    nube.estado.latenciaMs = 0;
    await nubeObj.comprobar();
  }
  assert.equal(nubeObj.enLinea, true);
});

// ─── Fase A: local primero ───
const TRAB = "30000000-0000-0000-0000-00000000000a";
const CONSULTA_MED = "40000000-0000-0000-0000-0000000000d2"; // borrador del médico A
async function enBase(url, sql, params = []) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try { return (await c.query(sql, params)).rows; } finally { await c.end(); }
}
const enLocal = (sql, params) => enBase(motor.url(), sql, params);
// Escribe en la copia como lo hace la réplica (sin disparadores: no pasa por la bandeja)
// La restauración en caliente (solo en las pruebas: en la PC corre al arrancar, antes de PostgREST) corta la conexión
// que PostgREST local tenía con la base. Hasta que la rehace responde 57P01 (Linux) o un error vacío y PGRST001
// (Windows): se espera a que lea de nuevo antes de seguir
async function postgrestLocalListo() {
  // En Windows su conexión de escucha (los avisos «reload schema») no vuelve sola tras la restauración en caliente:
  // se relanza PostgREST (la puerta lo vuelve a lanzar sola, como cuando se cae). En la PC la restauración corre al
  // arrancar, antes de lanzarlo.
  motor.hijos.find((h) => h.spawnargs.some((a) => /postgrest/.test(a)))?.kill();
  await new Promise((ok) => setTimeout(ok, 500));
  await motor.relanzando;
  for (let i = 0; i < 60; i++) {
    const r = await fetch(`http://127.0.0.1:${CONFIG.puertoPostgrest}/trabajadores?select=id&limit=1`, { headers: { Authorization: `Bearer ${tokenAdmin}` } }).catch(() => null);
    if (r?.status === 200) return;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  assert.fail("PostgREST local no volvió a leer tras restaurar");
}

async function enLocalReplica(sql, params = []) {
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  try { await c.query("set session_replication_role = replica"); return (await c.query(sql, params)).rows; } finally { await c.end(); }
}
const enNube = (sql, params) => enBase(NUBE_DB, sql, params);

test("agenda por lote en la copia: un reintento conserva la cita y dos operadores no pisan el estado", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  await replicaObj.ciclo();
  const medico = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(medico.status, 200);
  const id = "b91fad38-6e3a-8ba4-8e96-c04684a33339";
  const fecha = "2026-12-07";
  const cuerpo = [{ id, fecha, org_id: "10000000-0000-0000-0000-000000000001", empresa_id: "20000000-0000-0000-0000-00000000000a", trabajador_id: TRAB, origen: "lote" }];
  const ruta = "/rest/v1/citas?on_conflict=id&select=id";
  const cabeceras = { Prefer: "resolution=ignore-duplicates,return=representation" };
  nube.estado.caida = true;
  try {
    await nubeObj.comprobar();
    const insertar = () => pedir(ruta, { metodo: "POST", token: tokenAdmin, cuerpo, cabeceras });
    assert.deepEqual((await insertar()).json, [{ id }]);
    assert.deepEqual((await insertar()).json, []);
    const cambiar = (estado, token) => pedir(`/rest/v1/citas?id=eq.${id}&estado=eq.citado&fecha=eq.${fecha}&hora=is.null&select=id`,
      { metodo: "PATCH", token, cuerpo: { estado }, cabeceras: { Prefer: "return=representation" } });
    const cambios = await Promise.all([cambiar("cancelada", tokenAdmin), cambiar("no_asistio", medico.json.access_token)]);
    for (const r of cambios) assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.deepEqual(cambios.map(r => r.json.length).sort(), [0, 1]);
    const esperada = cambios[0].json.length ? "cancelada" : "no_asistio";
    nube.estado.caida = false;
    await nubeObj.comprobar();
    await bandejaObj.subir();
    assert.deepEqual(await enNube("select estado from public.citas where id=$1", [id]), [{ estado: esperada }]);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
  }
});

test("guardar en la PC: la base local responde al instante, queda en la bandeja y sube a la nube con la sesión del autor", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  nube.estado.rest = [];
  const r = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { telefono: "0414-0000001" } });
  assert.ok([200, 204].includes(r.status), JSON.stringify(r.json));
  assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), "la escritura no fue a la nube");
  const [local] = await enLocal("select telefono, version from public.trabajadores where id = $1", [TRAB]);
  assert.equal(local.telefono, "0414-0000001");
  await bandejaObj.enCurso; // la puerta disparó la subida al guardar
  if (process.env.DEPURAR_BANDEJA) console.error("bandeja:", JSON.stringify(await enLocal("select * from local.bandeja")));
  await bandejaObj.subir();
  const e = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
  assert.deepEqual({ p: e.json.bandeja.pendientes, c: e.json.bandeja.conflictos }, { p: 0, c: 0 }, JSON.stringify(e.json.bandeja));
  // puerta.log dice qué subió, por tabla, sin los datos
  assert.ok(lineasBandeja.some((l) => /^\[bandeja\] subidos: .*public\.trabajadores \d/.test(l)), lineasBandeja.join("\n"));
  assert.ok(!lineasBandeja.some((l) => l.includes("0414-0000001")), "sin datos en el registro");
  const [nubeFila] = await enNube("select telefono, version from public.trabajadores where id = $1", [TRAB]);
  assert.equal(nubeFila.telefono, "0414-0000001", "llegó a la nube");
  const [ap] = await enNube("select autor, equipo_id from sync.aplicados order by en desc limit 1");
  assert.equal(ap.autor, "00000000-0000-0000-0000-0000000000a1", "subió con la sesión de quien guardó");
  assert.equal(ap.equipo_id, estado.d.equipo.id);
  const [tras] = await enLocal("select version from public.trabajadores where id = $1", [TRAB]);
  assert.equal(Number(tras.version), Number(nubeFila.version), "la versión de la nube bajó a la copia");
});

test("sin internet: guardar en la PC queda pendiente y sube al volver la conexión", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const r = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { telefono: "0414-0000002" } });
  assert.ok([200, 204].includes(r.status), JSON.stringify(r.json));
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja.pendientes, 1);
  // Un segundo cambio de la misma fila se funde con el pendiente (una sola subida, con la versión que la PC vio)
  await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { correo: "t@x.com" } });
  const [b] = await enLocal("select datos, version_base from local.bandeja where estado = 'pendiente'");
  assert.deepEqual(b.datos, { telefono: "0414-0000002", correo: "t@x.com" });
  nube.estado.caida = false;
  await nubeObj.comprobar();
  await bandejaObj.subir();
  const [f] = await enNube("select telefono, correo from public.trabajadores where id = $1", [TRAB]);
  assert.deepEqual(f, { telefono: "0414-0000002", correo: "t@x.com" });
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja.pendientes, 0);
});


// 16-nov (la cita de un paciente quedó «en consulta» sin su consulta): «Atender» guarda la cita, crea la consulta y
// vuelve a guardar la cita con su consulta_id. Ese segundo guardado se funde en el cambio pendiente de la cita; si
// conservaba su lugar, la cita subía antes que la consulta y la nube la rechazaba por llave foránea.
test("atender sin internet: la cita fundida con su consulta_id sube después de la consulta, sin rechazos", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const cita = crypto.randomUUID(), consulta = crypto.randomUUID();
  await enNube("insert into public.citas (id, org_id, empresa_id, trabajador_id, fecha, estado) values ($1, '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000000a', $2, '2026-11-16', 'en_espera')", [cita, TRAB]);
  await replicaObj.ciclo();
  assert.equal((await enLocal("select count(*)::int n from public.citas where id = $1", [cita]))[0].n, 1, "la cita bajó a la PC");
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const a = await pedir(`/rest/v1/citas?id=eq.${cita}`, { metodo: "PATCH", token: tokenMed, cuerpo: { estado: "en_consulta" } });
  assert.ok([200, 204].includes(a.status), JSON.stringify(a.json));
  const b = await pedir("/rest/v1/consultas", { metodo: "POST", token: tokenMed, cuerpo: { id: consulta, org_id: "10000000-0000-0000-0000-000000000001", empresa_id: "20000000-0000-0000-0000-00000000000a", trabajador_id: TRAB } });
  assert.ok([200, 201, 204].includes(b.status), JSON.stringify(b.json));
  const d = await pedir(`/rest/v1/citas?id=eq.${cita}`, { metodo: "PATCH", token: tokenMed, cuerpo: { consulta_id: consulta } });
  assert.ok([200, 204].includes(d.status), JSON.stringify(d.json));
  const fila = await enLocal("select tabla from local.bandeja where estado = 'pendiente' and fila_id = any($1::uuid[]) order by orden", [[cita, consulta]]);
  assert.deepEqual(fila.map((x) => x.tabla), ["clinico.consultas", "public.citas"], "la cita fundida va después de la consulta");
  nube.estado.caida = false;
  await nubeObj.comprobar();
  await bandejaObj.subir();
  const [n] = await enNube("select estado, consulta_id::text from public.citas where id = $1", [cita]);
  assert.deepEqual(n, { estado: "en_consulta", consulta_id: consulta }, "la nube tiene la cita con su consulta");
  const [r] = await enLocal("select count(*)::int n from local.bandeja where fila_id = any($1::uuid[])", [[cita, consulta]]);
  assert.equal(r.n, 0, "nada quedó rechazado ni pendiente");
});

test("borrador del agente: el médico lo emite sin internet y la marca sube a la nube con su sesión", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const B = crypto.randomUUID();
  const I = crypto.randomUUID();
  // Lo deja el agente en la nube (solo la puerta crea borradores: se simula su marca) y baja a la PC
  await enNube(`with marca as (select set_config('zamorapp.agente_borrador', '1', true))
    insert into clinico.agentes_borradores (id, org_id, trabajador_id, tipo, examenes, adjuntar, llave_nombre)
    select $1, '10000000-0000-0000-0000-000000000001', $2, 'examenes', '["Glicemia"]', 'suelto', 'Claude' from marca`, [B, TRAB]);
  await replicaObj.ciclo();
  const visto = await pedir(`/rest/v1/agentes_borradores?id=eq.${B}&select=estado`, { token: tokenMed });
  assert.deepEqual(visto.json, [{ estado: "por_revisar" }], JSON.stringify(visto.json));
  nube.estado.caida = true;
  await nubeObj.comprobar();
  // Sin internet: emite la orden (suya, con su firma) y marca el borrador emitido
  const ind = await pedir("/rest/v1/indicaciones", { metodo: "POST", token: tokenMed, cuerpo: { id: I, org_id: "10000000-0000-0000-0000-000000000001", trabajador_id: TRAB, tipo: "examenes", examenes: ["Glicemia"] } });
  assert.ok([200, 201].includes(ind.status), JSON.stringify(ind.json));
  const m = await pedir(`/rest/v1/agentes_borradores?id=eq.${B}`, { metodo: "PATCH", token: tokenMed, cuerpo: { estado: "emitido", indicacion_id: I } });
  assert.ok([200, 204].includes(m.status), JSON.stringify(m.json));
  nube.estado.caida = false;
  await nubeObj.comprobar();
  await bandejaObj.subir();
  const [n] = await enNube("select estado, indicacion_id, revisado_por from clinico.agentes_borradores where id = $1", [B]);
  assert.deepEqual(n, { estado: "emitido", indicacion_id: I, revisado_por: "00000000-0000-0000-0000-0000000000a2" }, "subió con la sesión del médico");
  const [e] = await enNube("select tipo, estado, medico_id from clinico.indicaciones where id = $1", [I]);
  assert.deepEqual(e, { tipo: "examenes", estado: "emitida", medico_id: "00000000-0000-0000-0000-0000000000a2" });
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja.conflictos, 0);
});

test("dos equipos sin conexión editan la misma consulta: la nube no pisa nada y queda en Conflictos", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  await replicaObj.ciclo();
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const r = await pedir(`/rest/v1/consultas?id=eq.${CONSULTA_MED}`, { metodo: "PATCH", token: tokenMed, cuerpo: { motivo_texto: "cambiado en la PC" } });
  assert.ok([200, 204].includes(r.status), JSON.stringify(r.json));
  // Mientras tanto, otro equipo (o la web) cambió la misma ficha en la nube
  await enNube("update clinico.consultas set motivo_texto = 'cambiado en la nube' where id = $1", [CONSULTA_MED]);
  nube.estado.caida = false;
  await nubeObj.comprobar();
  await bandejaObj.subir();
  const [k] = await enLocal("select estado, motivo from local.bandeja where fila_id = $1 order by orden desc limit 1", [CONSULTA_MED]);
  assert.equal(k.estado, "conflicto", JSON.stringify(k));
  const [n] = await enNube("select motivo_texto from clinico.consultas where id = $1", [CONSULTA_MED]);
  assert.equal(n.motivo_texto, "cambiado en la nube", "la nube no se pisó");
  const [c] = await enNube("select count(*)::int n from sync.conflictos where fila_id = $1 and resuelto_en is null", [CONSULTA_MED]);
  assert.equal(c.n, 1, "la nube guardó lo que la PC quiso escribir");
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja.conflictos, 1);
  // La copia local vuelve a mostrar lo que hay en la nube; lo que escribió la PC queda en la lista para revisarlo
  const [l] = await enLocal("select motivo_texto from clinico.consultas where id = $1", [CONSULTA_MED]);
  assert.equal(l.motivo_texto, "cambiado en la nube", "la fila en conflicto volvió a bajar de la nube");
  const lista = await pedir("/zamorapp/bandeja", { token: tokenAdmin });
  assert.equal(lista.status, 200);
  const item = lista.json.revisar.find((x) => x.fila_id === CONSULTA_MED);
  assert.ok(item && item.estado === "conflicto" && item.datos.motivo_texto === "cambiado en la PC" && item.motivo, JSON.stringify(lista.json));
  // Lado a lado: la versión de la nube, solo de los campos que cambió la PC
  assert.deepEqual(item.nube, { motivo_texto: "cambiado en la nube" }, JSON.stringify(item));
  assert.equal((await pedir("/zamorapp/bandeja")).status, 401, "la lista exige sesión");
  // Ser autor del cambio no convierte la cuenta clínica en titular.
  assert.equal((await pedir("/zamorapp/bandeja", { token: tokenMed })).status, 403);
  const autor = await pedir("/zamorapp/bandeja/resolver", { metodo: "POST", token: tokenMed, cuerpo: { id: item.id, accion: "descartar" } });
  assert.equal(autor.status, 403);
  const admin = estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"];
  const rolAdmin = admin.rol; admin.rol = "rrhh"; // alguien que no es el autor ni administra
  const ajenaLista = await pedir("/zamorapp/bandeja", { token: tokenAdmin });
  assert.equal(ajenaLista.status, 403);
  const ajeno = await pedir("/zamorapp/bandeja/resolver", { metodo: "POST", token: tokenAdmin, cuerpo: { id: item.id, accion: "descartar" } });
  admin.rol = rolAdmin;
  assert.equal(ajeno.status, 403, JSON.stringify(ajeno.json));
  // Un administrador sin acceso clínico no ve ni resuelve el conflicto de la consulta de otro médico; el gerente médico sí
  const A1 = "00000000-0000-0000-0000-0000000000a1";
  const sinDisparar = (sql) => enLocal(`begin; set local session_replication_role = replica; ${sql}; commit`);
  const [m1] = await enLocal("select rol::text, acceso_clinico from public.miembros where usuario_id = $1", [A1]);
  await sinDisparar(`update public.miembros set rol = 'administrador', acceso_clinico = false where usuario_id = '${A1}'`);
  admin.rol = "administrador";
  const sinClinico = await pedir("/zamorapp/bandeja", { token: tokenAdmin });
  assert.ok(!sinClinico.json.revisar.some((x) => x.id === item.id), "admin sin acceso clínico no ve el caso clínico de otro");
  const noResuelve = await pedir("/zamorapp/bandeja/resolver", { metodo: "POST", token: tokenAdmin, cuerpo: { id: item.id, accion: "descartar" } });
  assert.equal(noResuelve.status, 400, JSON.stringify(noResuelve.json));
  await sinDisparar(`update public.miembros set rol = 'gerente_medico' where usuario_id = '${A1}'`);
  admin.rol = "gerente_medico";
  const gerente = await pedir("/zamorapp/bandeja", { token: tokenAdmin });
  const visto = gerente.json.revisar.find((x) => x.id === item.id);
  assert.deepEqual(visto?.nube, { motivo_texto: "cambiado en la nube" }, JSON.stringify(gerente.json));
  await sinDisparar(`update public.miembros set rol = '${m1.rol}', acceso_clinico = ${m1.acceso_clinico} where usuario_id = '${A1}'`);
  admin.rol = rolAdmin;
  const ok = await pedir("/zamorapp/bandeja/resolver", { metodo: "POST", token: tokenAdmin, cuerpo: { id: item.id, accion: "descartar" } });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja.conflictos, 0);
});

// 30/10/2026 (hilo del celular): «reintentar» con el mismo id volvía de la nube como «duplicado» y la bandeja lo
// borraba como si hubiera subido: lo que el médico quiso conservar se perdía sin aviso.
test("reintentar un conflicto sube lo escrito en la PC sobre la versión de la nube; no se pierde", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  await replicaObj.ciclo();
  nube.estado.caida = true; await nubeObj.comprobar();
  const r = await pedir(`/rest/v1/consultas?id=eq.${CONSULTA_MED}`, { metodo: "PATCH", token: tokenMed, cuerpo: { motivo_texto: "reintento desde la PC" } });
  assert.ok([200, 204].includes(r.status), JSON.stringify(r.json));
  await enNube("update clinico.consultas set motivo_texto = 'otro cambio en la nube' where id = $1", [CONSULTA_MED]);
  nube.estado.caida = false; await nubeObj.comprobar();
  await bandejaObj.subir();
  const item = (await pedir("/zamorapp/bandeja", { token: tokenAdmin })).json.revisar.find((x) => x.fila_id === CONSULTA_MED);
  assert.equal(item?.estado, "conflicto", JSON.stringify(item));
  const ok = await pedir("/zamorapp/bandeja/resolver", { metodo: "POST", token: tokenAdmin, cuerpo: { id: item.id, accion: "reintentar" } });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  await bandejaObj.enCurso;
  await bandejaObj.subir();
  const [n] = await enNube("select motivo_texto from clinico.consultas where id = $1", [CONSULTA_MED]);
  assert.equal(n.motivo_texto, "reintento desde la PC", "lo reintentado llegó a la nube");
  const b = (await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.bandeja;
  assert.deepEqual({ p: b.pendientes, c: b.conflictos }, { p: 0, c: 0 }, JSON.stringify(b));
});

test("el informe de vigilancia hecho sin internet y también en la web se funde en uno: la PC pasa al id de la nube", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const EMP = "20000000-0000-0000-0000-00000000000a", ENPC = crypto.randomUUID(), WEB = crypto.randomUUID();
  const clave = { org_id: "10000000-0000-0000-0000-000000000001", empresa_id: EMP, desde: "2031-01-01", hasta: "2031-03-31" };
  try {
    nube.estado.caida = true;
    await nubeObj.comprobar();
    const r = await pedir("/rest/v1/informes_vigilancia", { metodo: "POST", token: tokenMed, cuerpo: { id: ENPC, ...clave, conclusiones: "Conclusiones de la PC", analisis: { sexo: "60 % mujeres" } } });
    assert.ok([200, 201].includes(r.status), JSON.stringify(r.json));
    // Mientras tanto, en la web hicieron el mismo informe (otro id)
    await enNube("insert into public.informes_vigilancia (id, org_id, empresa_id, desde, hasta, resumen, analisis) values ($1, $2, $3, $4, $5, 'Resumen de la web', '{\"edad\":\"30 a 40\"}')",
      [WEB, clave.org_id, EMP, clave.desde, clave.hasta]);
    nube.estado.caida = false;
    await nubeObj.comprobar();
    await bandejaObj.subir();
    const [n] = await enNube("select count(*)::int n, max(resumen) resumen, max(conclusiones) conclusiones, (array_agg(analisis))[1] analisis from public.informes_vigilancia where empresa_id = $1 and desde = $2", [EMP, clave.desde]);
    assert.deepEqual(n, { n: 1, resumen: "Resumen de la web", conclusiones: "Conclusiones de la PC", analisis: { edad: "30 a 40", sexo: "60 % mujeres" } }, "uno solo en la nube, con lo de los dos");
    const l = await enLocal("select id, resumen, conclusiones from public.informes_vigilancia where empresa_id = $1 and desde = $2", [EMP, clave.desde]);
    assert.deepEqual(l, [{ id: WEB, resumen: "Resumen de la web", conclusiones: "Conclusiones de la PC" }], "la PC pasó al id de la nube y tiene la fila completa");
    const [b] = await enLocal("select count(*)::int n from local.bandeja where fila_id in ($1, $2)", [ENPC, WEB]);
    assert.equal(b.n, 0, "nada queda en la bandeja ni en Conflictos");
  } finally {
    nube.estado.caida = false;
    await enNube("delete from public.informes_vigilancia where id in ($1, $2)", [ENPC, WEB]);
    await enLocalReplica("delete from public.informes_vigilancia where id in ($1, $2)", [ENPC, WEB]);
    await enLocal("delete from local.bandeja where fila_id in ($1, $2)", [ENPC, WEB]);
  }
});

test("un autor sin sesión en la nube no frena a los demás: sus cambios esperan y los otros suben", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  await replicaObj.ciclo();
  // El médico guarda sin internet; luego «pierde» su sesión en la nube (p. ej. entró solo sin conexión)
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const r1 = await pedir(`/rest/v1/consultas?id=eq.${CONSULTA_MED}`, { metodo: "PATCH", token: tokenMed, cuerpo: { motivo_texto: "del médico" } });
  assert.ok([200, 204].includes(r1.status), JSON.stringify(r1.json));
  const r2 = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { telefono: "0414-0000009" } });
  assert.ok([200, 204].includes(r2.status), JSON.stringify(r2.json));
  // La nube rechaza la sesión del médico (clave cambiada o sesión revocada): token() no la renueva
  const med = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  med.nube = { ...med.nube, access_token: "x", refresh_token: "rota", expires_at: 0 };
  nube.estado.caida = false;
  await nubeObj.comprobar();
  await bandejaObj.subir();
  const [t] = await enNube("select telefono from public.trabajadores where id = $1", [TRAB]);
  assert.equal(t.telefono, "0414-0000009", "lo del administrador subió");
  const [p] = await enLocal("select count(*)::int n from local.bandeja where estado = 'pendiente' and autor = $1", [med.user?.id || "00000000-0000-0000-0000-0000000000a2"]);
  assert.equal(p.n, 1, "lo del médico espera");
  assert.match(bandejaObj.ultimoError || "", /sesión/);
  // El médico vuelve a entrar con internet: su sesión se recupera y sus cambios suben
  const entra = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(entra.status, 200, JSON.stringify(entra.json));
  tokenMed = entra.json.access_token;
  await bandejaObj.subir();
  assert.equal((await bandejaObj.resumen()).pendientes, 0);
  const [n] = await enNube("select motivo_texto from clinico.consultas where id = $1", [CONSULTA_MED]);
  assert.equal(n.motivo_texto, "del médico");
});

test("fase B: con un bloque reservado, el alta de un paciente sin internet lleva su número definitivo y sube igual", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  nube.estado.caida = false; await nubeObj.comprobar();
  assert.equal(await bloquesObj.reponer(), true, bloquesObj.ultimoError || "");
  const [b] = await enLocal("select desde, hasta from local.bloques order by id desc limit 1");
  assert.equal(Number(b.hasta) - Number(b.desde), 99);
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.numerosLibres, 100);
  assert.equal(await bloquesObj.reponer(), false, "con números de sobra no pide otro bloque");
  // Sin internet: alta en la PC con el primer número del bloque
  nube.estado.caida = true; await nubeObj.comprobar();
  const id = "30000000-0000-0000-0000-0000000000fb";
  const alta = await pedir("/rest/v1/trabajadores", { metodo: "POST", token: tokenMed, cuerpo: { id, org_id: "10000000-0000-0000-0000-000000000001", empresa_id: "20000000-0000-0000-0000-00000000000a", cedula: "7001", nombres: "Nuevo", apellidos: "Sin internet", numero_historia: 5 } });
  assert.ok([200, 201].includes(alta.status), JSON.stringify(alta.json));
  const [t] = await enLocal("select numero_historia from public.trabajadores where id = $1", [id]);
  assert.equal(Number(t.numero_historia), Number(b.desde), "el número es del bloque, no el que mandó el cliente ni uno provisional");
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.numerosLibres, 99);
  // Vuelve internet: sube con ese mismo número y la nube lo acepta
  nube.estado.caida = false; await nubeObj.comprobar();
  await bandejaObj.subir();
  const [n] = await enNube("select numero_historia from public.trabajadores where id = $1", [id]);
  assert.equal(Number(n.numero_historia), Number(b.desde));
  // Un respaldo viejo restaurado deja «siguiente» atrasado: el próximo alta no repite el número ya usado
  await enLocal("update local.bloques set siguiente = desde");
  nube.estado.caida = true; await nubeObj.comprobar();
  const id2 = "30000000-0000-0000-0000-0000000000fc";
  const alta2 = await pedir("/rest/v1/trabajadores", { metodo: "POST", token: tokenMed, cuerpo: { id: id2, org_id: "10000000-0000-0000-0000-000000000001", empresa_id: "20000000-0000-0000-0000-00000000000a", cedula: "7003", nombres: "Tras", apellidos: "Restaurar" } });
  assert.ok([200, 201].includes(alta2.status), JSON.stringify(alta2.json));
  const [t2] = await enLocal("select numero_historia from public.trabajadores where id = $1", [id2]);
  assert.equal(Number(t2.numero_historia), Number(b.desde) + 1, "salta el número ya usado");
  nube.estado.caida = false; await nubeObj.comprobar();
  await bandejaObj.subir();
  assert.equal((await bandejaObj.resumen()).conflictos, 0);
  // La web, mientras tanto, numera por encima del bloque
  const [w] = await enNube("insert into public.trabajadores (org_id, empresa_id, cedula, nombres, apellidos) values ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','7002','Web','Numera') returning numero_historia");
  assert.ok(Number(w.numero_historia) > Number(b.hasta), `${w.numero_historia} > ${b.hasta}`);
});

test("fase C: «Respaldar ahora» sincroniza y deja la copia local y la copia cifrada en la carpeta externa; restaurar la trae de vuelta", { skip: omitir || !postgrestReal, timeout: 180_000 }, async () => {
  const { descifrarArchivo } = await import("../puerta/respaldo.mjs");
  nube.estado.caida = false; await nubeObj.comprobar();
  const externa = fs.mkdtempSync(path.join(os.tmpdir(), "drive-"));
  // Configurar: solo administrador o gerente; carpeta inexistente o clave corta se rechazan
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenMed, cuerpo: { carpeta: externa } })).status, 403);
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { carpeta: path.join(externa, "no-existe") } })).status, 400);
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { clave: "corta-corta", confirmacion: "corta-corta" } })).status, 400, "menos de 12 caracteres");
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { clave: "clave-de-respaldo", confirmacion: "clave-de-respaldO" } })).status, 400, "las dos escrituras no coinciden");
  // El estado del respaldo está reservado al titular.
  assert.equal((await pedir("/zamorapp/respaldo", { token: tokenMed })).status, 403);
  // Con carpeta pero sin clave, la copia no sale de la PC
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { carpeta: externa } })).status, 200);
  let r = await fetch(`${urlPuerta}/zamorapp/respaldar`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } });
  let j = await r.json();
  assert.equal(r.status, 500); assert.match(j.error, /clave de respaldo/);
  assert.ok(j.archivo && fs.existsSync(j.archivo), "la copia local sí se hizo");
  assert.equal(fs.readdirSync(externa).length, 0);
  const conf = await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { clave: "clave-de-respaldo", confirmacion: "clave-de-respaldo" } });
  assert.equal(conf.status, 200); assert.match(conf.json.aviso, /anótala en papel/); assert.equal(conf.json.clave, undefined, "la clave nunca vuelve");
  // Un dato nuevo en la PC antes del respaldo
  await enLocalReplica("update public.trabajadores set telefono = '0414-RESPALDO' where id = $1", [TRAB]);
  r = await fetch(`${urlPuerta}/zamorapp/respaldar`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } });
  j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.ok(j.ok && j.sincronizado && j.externo?.endsWith(".zamorapp") && fs.existsSync(j.externo), JSON.stringify(j));
  assert.ok(j.bytes > 1000);
  const est = (await pedir("/zamorapp/respaldo", { token: tokenAdmin })).json;
  assert.equal(est.cifrado, true); assert.equal(est.ultimo.ok, true); assert.ok(est.copias.length >= 2);
  assert.ok(est.hora && typeof est.horaSinAncla === "boolean" && est.pasos.length === 4, "hora anclada y pasos fijos para la pantalla");
  // Prueba de descifrado automática: quedó registrada en la PC y anotada en la nube (public.respaldos, #116)
  assert.equal(est.restauracionProbada?.ok, true, JSON.stringify(est.restauracionProbada));
  assert.equal(est.restauracionProbada.anotadaEnNube, true);
  const [anot] = await enNube("select count(*)::int as n from public.respaldos where tipo = 'restauracion' and estado = 'ok' and equipo = 'PC de prueba'");
  assert.ok(anot.n >= 1, "la prueba de restauración está en la nube");
  const [anot2] = await enNube("select estado, destinos from public.respaldos where tipo = 'respaldo' order by id desc limit 1");
  assert.deepEqual(anot2, { estado: "ok", destinos: 2 });
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.respaldo.ultimo.ok, true);
  // La copia externa está cifrada: con otra clave no se abre; con la buena es el volcado de pg_dump
  const tmp = path.join(externa, "prueba.dump");
  await assert.rejects(descifrarArchivo(j.externo, tmp, "otra-clave"), /clave de respaldo/);
  await descifrarArchivo(j.externo, tmp, "clave-de-respaldo");
  assert.equal(fs.readFileSync(tmp).subarray(0, 5).toString(), "PGDMP");
  assert.ok(!fs.readFileSync(j.externo).includes("0414-RESPALDO"), "nada legible en la copia externa");
  // Restaurar: se pide desde la app y se aplica al arrancar (aquí se aplica directo)
  await enLocalReplica("update public.trabajadores set telefono = '0414-DESPUES' where id = $1", [TRAB]);
  let pr = await pedir("/zamorapp/restaurar", { metodo: "POST", token: tokenAdmin, cuerpo: { archivo: j.externo, clave: "clave-de-respaldo" } });
  assert.equal(pr.status, 200, JSON.stringify(pr.json));
  assert.ok(estado.d.restaurar?.archivo);
  // Se puede cancelar antes de reabrir el programa
  assert.equal((await pedir("/zamorapp/respaldo", { token: tokenAdmin })).json.restauracionPendiente?.origen, j.externo);
  assert.equal((await pedir("/zamorapp/restaurar/cancelar", { metodo: "POST", token: tokenAdmin })).json.cancelada, true);
  assert.equal(estado.d.restaurar, null); assert.equal(fs.existsSync(path.join(respaldoObj.carpetaLocal, "restaurar.dump")), false);
  // Un archivo dañado NO deja al programa sin abrir: sigue con la base actual y el error queda a la vista
  const danado = path.join(respaldoObj.carpetaLocal, "restaurar.dump");
  fs.writeFileSync(danado, Buffer.concat([Buffer.from("PGDMP"), crypto.randomBytes(4096)]));
  estado.d.restaurar = { archivo: danado, origen: "copia-danada.zamorapp", pedido: nubeObj.reloj.iso() };
  assert.equal(await motor.restaurarSiPedida(), false);
  assert.equal(estado.d.restaurar, null);
  assert.match(estado.d.respaldo.restauracionFallida.mensaje, /No se pudo restaurar/);
  assert.equal((await pedir("/zamorapp/respaldo", { token: tokenAdmin })).json.restauracionFallida.origen, "copia-danada.zamorapp");
  assert.equal(fs.existsSync(danado), false, "el volcado dañado se borra");
  assert.equal((await enLocal("select count(*)::int as n from pg_database where datname = 'zamorapp_restaurada'"))[0].n, 0, "la base a medias se borra");
  const [sigue] = await enLocal("select telefono from public.trabajadores where id = $1", [TRAB]);
  assert.equal(sigue.telefono, "0414-DESPUES", "la base actual sigue intacta");
  // Los bloques de números de historia que traiga un respaldo de OTRA PC se borran al restaurar (condición 7)
  await enLocalReplica("insert into local.bloques (desde, hasta, siguiente, equipo_id) values (900000, 900099, 900000, '00000000-0000-0000-0000-00000000dead')");
  pr = await pedir("/zamorapp/restaurar", { metodo: "POST", token: tokenAdmin, cuerpo: { archivo: j.externo, clave: "clave-de-respaldo" } });
  assert.equal(pr.status, 200, JSON.stringify(pr.json));
  assert.equal(await motor.aplicarRestauracion(), true);
  await postgrestLocalListo();
  const [bl] = await enLocal("select count(*) filter (where equipo_id = '00000000-0000-0000-0000-00000000dead')::int as ajenos, count(*) filter (where equipo_id = $1)::int as propios from local.bloques", [estado.d.equipo.id]);
  assert.deepEqual(bl, { ajenos: 0, propios: 1 }, "quedan solo los bloques de este equipo");
  const [t] = await enLocal("select telefono from public.trabajadores where id = $1", [TRAB]);
  assert.equal(t.telefono, "0414-RESPALDO", "la base volvió al respaldo");
  assert.equal(estado.d.cursor, null, "la nube vuelve a bajar completa");
  await replicaObj.ciclo();
  assert.ok(estado.d.copiaCompleta, replicaObj.error || "");
  const [n] = await enNube("select telefono from public.trabajadores where id = $1", [TRAB]);
  const [l] = await enLocal("select telefono from public.trabajadores where id = $1", [TRAB]);
  assert.equal(l.telefono, n.telefono, "tras restaurar, manda la nube");
  const propias = await enLocal("select count(*)::int as total from public.miembros where activo and usuario_id in ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2')");
  assert.equal(propias[0].total, 2, "la copia de una sesión conserva las otras cuentas activas de la PC");
  assert.ok((await pedir("/zamorapp/estado", { token: tokenAdmin })).json.bandeja);
  assert.ok(!("bandeja" in (await pedir("/zamorapp/estado", { token: tokenMed })).json));
  fs.rmSync(externa, { recursive: true, force: true });
});

test("hora anclada: la puerta pone X-Zamorapp-Ahora con la hora de la nube y tira la del navegador; sin ancla avisa", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  await enLocal(`create or replace function public.prueba_cabecera_ahora() returns text language sql stable security definer
    as $$ select current_setting('request.headers', true)::json ->> 'x-zamorapp-ahora' $$;
    grant execute on function public.prueba_cabecera_ahora() to authenticated; notify pgrst, 'reload schema'`);
  // PostgREST lee el esquema al arrancar. En Windows su aviso «reload schema» no llega (en la PC no hace falta: las
  // migraciones locales corren antes de lanzarlo), así que se relanza para que vea la función de prueba
  motor.hijos.find((h) => h.spawnargs.some((a) => /postgrest/.test(a)))?.kill();
  await new Promise((r) => setTimeout(r, 500));
  await motor.relanzando;
  for (let i = 0; i < 40; i++) {
    const p = await fetch(`http://127.0.0.1:${CONFIG.puertoPostgrest}/rpc/prueba_cabecera_ahora`, { method: "POST", headers: { Authorization: `Bearer ${tokenMed}`, "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    if (p?.status === 200) break;
    if (i === 39) assert.fail(`PostgREST local no ve la función de prueba: ${p?.status} ${await p?.text().catch(() => "")}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  await new Promise((r) => setTimeout(r, 3000)); // la puerta vuelve a mirar el catálogo
  const est = (await pedir("/zamorapp/estado")).json;
  // Con ancla, un cambio guardado queda marcado con hora verificada. La puerta dispara la subida al guardar (con
  // internet) y esa subida borra la fila de la bandeja: si gana la carrera, el select no la encuentra (06-nov, Windows
  // 42161940033). Se pausa la subida automática mientras se mira la fila y después se sube a mano.
  const subirReal = bandejaObj.subir;
  let pedidas = 0;
  bandejaObj.subir = () => { pedidas++; return Promise.resolve(); };
  let hv;
  try {
    await bandejaObj.enCurso; await bandejaObj.otraVez; // una subida en curso (o encadenada) no se lleva la fila nueva
    pedidas = 0; // desde aquí solo cuenta lo que pide la puerta al guardar
    const g = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { telefono: "0414-0000013" } });
    assert.ok([200, 204].includes(g.status), JSON.stringify(g.json));
    [hv] = await enLocal("select hora_verificada from local.bandeja where fila_id = $1 and estado = 'pendiente'", [TRAB]);
  } finally {
    delete bandejaObj.subir; // vuelve el método de la clase
  }
  assert.equal(bandejaObj.subir, subirReal);
  assert.ok(pedidas >= 1, "la puerta pidió subir al guardar con internet");
  assert.equal(hv?.hora_verificada, true);
  await bandejaObj.subir();
  assert.equal(est.horaSinAncla, false, "con internet la hora está verificada");
  assert.ok(Math.abs(Date.parse(est.hora) - Date.now()) < 60e3);
  // Windows se atrasa un mes: la hora de la app no cambia (manda la nube)
  const fecha = nubeObj.reloj.fecha;
  try {
    nubeObj.reloj.fecha = () => Date.now() - 30 * 864e5;
    nube.estado.caida = true; await nubeObj.comprobar(); // sin internet: la lectura stable sale de la copia local
    const r = await fetch(`${urlPuerta}/rest/v1/rpc/prueba_cabecera_ahora`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenMed}`, "X-Zamorapp-Ahora": "1999-01-01T00:00:00.000Z" }, body: "{}" });
    const textoR = await r.text();
    assert.equal(r.status, 200, textoR);
    const puesta = Date.parse(JSON.parse(textoR));
    assert.ok(Math.abs(puesta - Date.now()) < 60e3, "la cabecera es la de la puerta, no la del navegador ni la de Windows");
    // Reinicio sin internet (sin ancla): no va la cabecera, manda el piso y se avisa «hora sin verificar»
    nubeObj.reloj.ancla = null;
    const sin = (await pedir("/zamorapp/estado")).json;
    assert.equal(sin.horaSinAncla, true);
    assert.ok(Date.parse(sin.hora) >= puesta - 1000, "no retrocede aunque Windows esté un mes atrás");
    const sinCab = await pedir("/rest/v1/rpc/prueba_cabecera_ahora", { metodo: "POST", token: tokenMed, cuerpo: {} });
    assert.equal(sinCab.status, 200, JSON.stringify(sinCab.json));
    assert.equal(sinCab.json, null, "sin ancla no se manda ninguna hora (ni la de Windows)");
    const g2 = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: tokenAdmin, cuerpo: { telefono: "0414-0000014" } });
    assert.ok([200, 204].includes(g2.status));
    const [hv2] = await enLocal("select hora_verificada from local.bandeja where fila_id = $1 and estado = 'pendiente'", [TRAB]);
    assert.equal(hv2?.hora_verificada, false, "guardado sin ancla: hora no verificada");
  } finally {
    nubeObj.reloj.fecha = fecha; // aunque falle, las pruebas siguientes tienen la fecha real
  }
  nube.estado.caida = false; await nubeObj.comprobar();
  assert.equal((await pedir("/zamorapp/estado")).json.horaSinAncla, false, "al volver la nube se vuelve a anclar");
  await enLocal("drop function public.prueba_cabecera_ahora(); notify pgrst, 'reload schema'");
});

test("qué se queda en la PC y qué va a la nube: funciones de la consulta sí, borrado clínico y funciones con otras tablas no", { skip: omitir || !postgrestReal }, async () => {
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const g = await pedir("/rest/v1/rpc/guardar_consulta", { metodo: "POST", token: tokenMed, cuerpo: {} });
  assert.notEqual(g.status, 503, "guardar_consulta corre en la base local (aquí falla por argumentos, no por falta de internet)");
  const re = await pedir("/rest/v1/rpc/reabrir_consulta", { metodo: "POST", token: tokenMed, cuerpo: { p_id: CONSULTA_MED, p_motivo: "x" } });
  assert.notEqual(re.status, 503, "reabrir_consulta corre en la base local (aquí la niega por el motivo corto o la hora, no por falta de internet)");
  const del = await pedir(`/rest/v1/consultas?id=eq.${CONSULTA_MED}`, { metodo: "DELETE", token: tokenMed });
  assert.equal(del.status, 503, "nada clínico se borra desde la PC");
  nube.estado.caida = false;
  await nubeObj.comprobar();
});

test("sin internet: consulta la copia local con las mismas reglas de acceso", { skip: omitir }, async () => {
  nube.estado.caida = true;
  await nubeObj.comprobar();
  assert.equal(nubeObj.enLinea, false);
  const t = await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenMed });
  assert.equal(t.status, 200, JSON.stringify(t.json));
  assert.ok(t.json.length >= 1);
  assert.ok(t.json.every((f) => f.empresa_id === "20000000-0000-0000-0000-00000000000a"), "el médico de A no ve trabajadores de B");
});

test("sin internet: lo que no sincroniza (miembros, alta de paciente) se rechaza con un mensaje claro y los adjuntos esperan", { skip: omitir }, async () => {
  const w = await pedir("/rest/v1/miembros", { metodo: "POST", token: tokenMed, cuerpo: { rol: "x" } });
  assert.equal(w.status, 503);
  assert.match(w.json.message, /solo se puede consultar/);
  await enLocal("delete from local.bloques");
  const alta = await pedir("/rest/v1/trabajadores", { metodo: "POST", token: tokenMed, cuerpo: { cedula: "9" } });
  assert.equal(alta.status, 503, "sin números de historia reservados, el alta de un paciente nuevo exige internet");
  // Un archivo que no está en la PC no se puede firmar sin internet (como la nube: 400 «not_found»)
  const s = await pedir("/storage/v1/object/sign/adjuntos/x", { metodo: "POST", token: tokenMed, cuerpo: {} });
  assert.equal(s.status, 400);
});

// 28/10/2026: la 0.1.168 no abría: el menú de la app llama a trabajadores_por_empresa por POST y la puerta,
// sin conexión, lo tomaba por escritura. Toda función stable/immutable de la base es lectura y va a la copia.
test("sin internet: las funciones de lectura (stable) responden desde la copia; las que escriben no", { skip: omitir }, async () => {
  const conteo = await pedir("/rest/v1/rpc/trabajadores_por_empresa", { metodo: "POST", token: tokenMed, cuerpo: {} });
  assert.equal(conteo.status, 200, JSON.stringify(conteo.json));
  assert.ok(Array.isArray(conteo.json));
  const escribir = await pedir("/rest/v1/rpc/ignorar_recordatorio_resultados", { metodo: "POST", token: tokenMed, cuerpo: { p_consulta: "40000000-0000-0000-0000-0000000000d2" } });
  assert.equal(escribir.status, 503);
  assert.equal(escribir.json.code, "OFFLINE");
});

// 30/10/2026 (Analizar): un cambio sin autor (de una migración o un ajuste local) nadie puede subirlo; al
// reaplicar los ajustes locales en el arranque se descarta. Los de una persona se quedan.
test("al arrancar se descartan los cambios pendientes sin autor; los de una persona esperan", { skip: omitir }, async () => {
  const [sin] = await enLocal("insert into local.bandeja (tabla, fila_id, op, datos) values ('clinico.consultas', gen_random_uuid(), 'U', '{}') returning id");
  const [con] = await enLocal("insert into local.bandeja (tabla, fila_id, op, datos, autor) values ('clinico.consultas', gen_random_uuid(), 'U', '{}', gen_random_uuid()) returning id");
  try {
    await enLocal(fs.readFileSync(path.join(aqui, "../base/20_bandeja.sql"), "utf8"));
    assert.equal((await enLocal("select 1 from local.bandeja where id = $1", [sin.id])).length, 0);
    assert.equal((await enLocal("select 1 from local.bandeja where id = $1", [con.id])).length, 1);
  } finally {
    await enLocal("delete from local.bandeja where id = any($1)", [[sin.id, con.id]]);
  }
});

// Plan §9.5: si PostgreSQL corta una conexión quieta (respaldo, restauración), la puerta no se cae.
test("una conexión cortada por la base no tumba la puerta", { skip: omitir }, async () => {
  const pg = (await import("../puerta/pg-local.mjs")).default;
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  const [{ pid }] = (await c.query("select pg_backend_pid() as pid")).rows;
  const errores = [];
  const antes = console.error;
  console.error = (m) => errores.push(String(m));
  try {
    await enLocal("select pg_terminate_backend($1)", [pid]);
    for (let i = 0; i < 50 && !errores.length; i++) await new Promise((r) => setTimeout(r, 100));
  } finally {
    console.error = antes;
  }
  assert.match(errores.join("\n"), /\[base\] conexión cortada/);
  assert.equal((await pedir("/zamorapp/estado")).status, 200);
});

// 30/10/2026: ver la bandeja de la PC de Cesar sin abrir la base cifrada. Solo conteos, solo el administrador.
test("resumen de la bandeja: el administrador ve cuántos cambios hay por tabla y estado, sin datos; los demás no", { skip: omitir }, async () => {
  const [p] = await enLocal("insert into local.bandeja (tabla, fila_id, op, datos, autor) values ('public.trabajadores', gen_random_uuid(), 'U', '{\"telefono\": \"0414-9999999\"}', gen_random_uuid()) returning id");
  const [k] = await enLocal("insert into local.bandeja (tabla, fila_id, op, datos, autor, estado, motivo) values ('public.trabajadores', gen_random_uuid(), 'U', '{}', gen_random_uuid(), 'conflicto', 'cédula V-1 ya existe') returning id");
  try {
    assert.equal((await pedir("/zamorapp/bandeja/resumen")).status, 401);
    assert.equal((await pedir("/zamorapp/bandeja/resumen", { token: tokenMed })).status, 403);
    const r = await pedir("/zamorapp/bandeja/resumen", { token: tokenAdmin });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const fila = (estado) => r.json.tablas.find((t) => t.tabla === "public.trabajadores" && t.estado === estado);
    assert.ok(fila("pendiente")?.n >= 1 && fila("conflicto")?.n >= 1, JSON.stringify(r.json.tablas));
    assert.ok(Array.isArray(r.json.constancias) && Array.isArray(r.json.adjuntos));
    const texto = JSON.stringify(r.json);
    assert.ok(!texto.includes("0414-9999999") && !texto.includes("V-1") && !texto.includes(p.id), "sin datos, motivos ni ids");
  } finally {
    await enLocal("delete from local.bandeja where id = any($1)", [[p.id, k.id]]);
  }
});

test("sin internet: abrir la historia queda como constancia y sube después con la hora de la PC", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const MED = "00000000-0000-0000-0000-0000000000a2", T = "30000000-0000-0000-0000-00000000000a";
  const enLaNube = async () => (await enNube("select count(*)::int n from public.accesos where trabajador_id = $1 and usuario_id = $2 and equipo_id = $3", [T, MED, estado.d.equipo.id]))[0].n;
  const antes = await enLaNube();
  assert.equal(nubeObj.enLinea, false, "esta prueba corre sin internet");
  const r = await pedir("/rest/v1/rpc/registrar_acceso", { metodo: "POST", token: tokenMed, cuerpo: { p_trabajador: T } });
  assert.ok([200, 204].includes(r.status), JSON.stringify(r.json));
  const [k] = await enLocal("select rpc, autor, hora_verificada, estado from local.constancias");
  assert.deepEqual(k, { rpc: "registrar_acceso", autor: MED, hora_verificada: true, estado: "pendiente" });
  try {
    nube.estado.caida = false; await nubeObj.comprobar();
    await bandejaObj.subir();
    assert.equal(await enLaNube(), antes + 1, "llegó a la nube con el equipo");
    assert.equal((await enLocal("select count(*)::int n from local.constancias"))[0].n, 0, "y salió de la PC");
  } finally {
    nube.estado.caida = true; await nubeObj.comprobar(); // las pruebas siguientes siguen sin internet
  }
});

// Analizar (30-oct): el texto de un error de la nube puede traer valores («Key (cedula)=(…)»); ni puerta.log ni el
// resumen lo repiten. Queda solo en local.constancias.
test("una constancia rechazada por la nube no deja la cédula del motivo en puerta.log ni en el resumen", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const MED = "00000000-0000-0000-0000-0000000000a2", CEDULA = "V-87654321";
  const [k] = await enLocal("insert into local.constancias (rpc, args, autor, hora) values ('registrar_acceso', '{}', $1, now()) returning id", [MED]);
  const rpc = nubeObj.rpc;
  nubeObj.rpc = async (uid, f, args) => {
    if (f === "constancia_diferida") throw Object.assign(new Error(`duplicate key value: Key (cedula)=(${CEDULA}) already exists`), { status: 409 });
    return rpc.call(nubeObj, uid, f, args);
  };
  const desde = lineasBandeja.length;
  try {
    nube.estado.caida = false; await nubeObj.comprobar();
    await bandejaObj.subir();
    const [m] = await enLocal("select motivo, intentos from local.constancias where id = $1", [k.id]);
    assert.ok(m.motivo.includes(CEDULA) && m.intentos === 1, "el motivo queda en la PC");
    const nuevas = lineasBandeja.slice(desde).join("\n");
    assert.match(nuevas, /constancia registrar_acceso no aceptada por la nube \(HTTP 409/);
    assert.ok(!nuevas.includes(CEDULA), nuevas);
    const r = await pedir("/zamorapp/bandeja/resumen", { token: tokenAdmin });
    assert.equal(r.status, 200);
    assert.ok(!JSON.stringify(r.json).includes(CEDULA), JSON.stringify(r.json));
  } finally {
    nubeObj.rpc = rpc;
    await enLocal("delete from local.constancias where id = $1", [k.id]);
    nube.estado.caida = true; await nubeObj.comprobar();
  }
});

// Un «sin conexión» de un instante (p. ej. la red de Windows aún no lista al arrancar) no deja la PC sin internet
// hasta la próxima sincronía: a los 15 s la puerta vuelve a preguntar sola.
test("volvió internet: la puerta lo nota sola en la siguiente petición", { skip: omitir }, async () => {
  nube.estado.caida = false;
  assert.equal(nubeObj.enLinea, false);
  nubeObj.revisadaEn = performance.now() - 16_000;
  const t = await pedir("/rest/v1/trabajadores?select=id&limit=1", { token: tokenMed });
  assert.equal(t.status, 200);
  // La lectura se sirve de la copia local y la re-comprobación queda en vuelo (servidor.mjs, sin await):
  // hay que esperarla o la prueba depende de cuál llamada local termina primero (en el CI de Windows perdía)
  assert.ok(nubeObj.comprobando || nubeObj.enLinea, "la misma petición deja la re-comprobación en marcha");
  await nubeObj.comprobando;
  assert.equal(nubeObj.enLinea, true);
  nube.estado.caida = true;
  await nubeObj.comprobar();
});

test("sin internet: entra con su clave; con clave equivocada no", { skip: omitir }, async () => {
  const ok = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(ok.status, 200);
  const mal = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "nop" } });
  assert.equal(mal.status, 400);
  const renovada = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } });
  assert.equal(renovada.status, 200);
  // El servidor de la app y la ventana renuevan a la vez al abrir: el segundo recibe la misma sesión nueva
  const reuso = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } });
  assert.equal(reuso.status, 200, "dentro del margen, el refresco recién usado no cierra la sesión");
  assert.equal(reuso.json.refresh_token, renovada.json.refresh_token);
  const u = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  u.bloqueado = true; // un bloqueo surte efecto al instante, también dentro del margen
  try {
    assert.equal((await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } })).status, 400);
  } finally {
    delete u.bloqueado;
  }
  const sid = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString()).session_id;
  assert.equal(sid(renovada.json.access_token), sid(ok.json.access_token), "renovar conserva la sesión");
  const margen = CONFIG.reusoRefrescoMs;
  CONFIG.reusoRefrescoMs = 0;
  try {
    const otra = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: renovada.json.refresh_token } });
    assert.equal(otra.status, 200);
    const tarde = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: renovada.json.refresh_token } });
    assert.equal(tarde.status, 400, "pasado el margen, un refresco sirve una sola vez");
  } finally {
    CONFIG.reusoRefrescoMs = margen;
  }
  assert.ok(lineas.includes("[auth] renovar: ok"), "puerta.log anota cada renovación");
  assert.ok(lineas.some((l) => l.startsWith("[auth] renovar: 400 (refresco desconocido")), "y también cuando falla");
  assert.ok(!lineas.some((l) => l.includes(ok.json.refresh_token)), "sin escribir el token");
});

test("salir: scope local cierra solo esta ventana; global, todas", { skip: omitir }, async () => {
  const entrar = () => pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  const renovar = (t) => pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: t } });
  const a = (await entrar()).json;
  const b = (await entrar()).json;
  const a2 = (await renovar(a.refresh_token)).json; // la sesión renovada sigue siendo la de esta ventana
  assert.equal((await pedir("/auth/v1/logout?scope=local", { metodo: "POST", token: a2.access_token })).status, 204);
  assert.equal((await renovar(a2.refresh_token)).status, 400, "la sesión que salió queda cerrada");
  const b2 = await renovar(b.refresh_token);
  assert.equal(b2.status, 200, "la otra sesión sigue abierta");
  assert.equal((await pedir("/auth/v1/logout", { metodo: "POST", token: b2.json.access_token })).status, 204);
  assert.equal((await renovar(b2.json.refresh_token)).status, 400, "sin scope (global) se cierran todas");
  assert.ok(lineas.some((l) => /^\[auth\] salir \(local\): 1 sesión/.test(l)));
});

test("más de 7 días sin conexión: no entra hasta reconectar", { skip: omitir }, async () => {
  const u = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  const antes = u.ultimoOnline;
  u.ultimoOnline = nubeObj.reloj.ahora() - 8 * 864e5;
  const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  u.ultimoOnline = antes;
  assert.equal(r.status, 400);
  assert.equal(r.json.error_code, "session_expired");
});

test("más de 7 días sin conexión: tampoco se renueva una sesión abierta", { skip: omitir }, async () => {
  const ok = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(ok.status, 200);
  const u = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  const antes = u.ultimoOnline;
  u.ultimoOnline = nubeObj.reloj.ahora() - 8 * 864e5;
  const r = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } });
  u.ultimoOnline = antes;
  assert.equal(r.status, 400);
  assert.equal(r.json.error_code, "session_expired");
});

test("Windows adelantado o atrasado: el plazo de 7 días no se salta y un token de Windows atrasado no vale al volver la fecha", { skip: omitir || !postgrestReal }, async () => {
  nube.estado.caida = true; await nubeObj.comprobar(); // sin internet: manda el plazo guardado en la PC
  const u = estado.d.usuarios["00000000-0000-0000-0000-0000000000a2"];
  const antes = u.ultimoOnline, fechaW = nubeObj.reloj.fecha;
  try {
    // Una versión vieja anotó el último contacto con Windows adelantado un año: ya no deja entrar sin internet
    u.ultimoOnline = nubeObj.reloj.ahora() + 365 * 864e5;
    let r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
    assert.equal(r.status, 400, "un último contacto en el futuro cuenta como vencido");
    assert.equal(r.json.error_code, "session_expired");
    // 8 días sin conexión con la hora anclada, y Windows atrasado un año (o adelantado): igual vence
    for (const corrimiento of [-365 * 864e5, 365 * 864e5]) {
      u.ultimoOnline = nubeObj.reloj.ahora() - 8 * 864e5;
      nubeObj.reloj.fecha = () => fechaW() + corrimiento;
      r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
      assert.equal(r.status, 400, `vence con Windows corrido ${corrimiento > 0 ? "adelante" : "atrás"}`);
    }
    // Dentro del plazo: la puerta vence la sesión con la hora anclada (zexp); para PostgREST, exp e iat van en la hora
    // de Windows (su reloj), sin margen de más
    u.ultimoOnline = nubeObj.reloj.ahora() - 864e5;
    const entrar = async () => {
      const e = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
      assert.equal(e.status, 200, JSON.stringify(e.json));
      return { e, datos: JSON.parse(Buffer.from(e.json.access_token.split(".")[1], "base64url")) };
    };
    for (const corrimiento of [-3 * 3600e3, 0, 3 * 3600e3]) {
      nubeObj.reloj.fecha = () => fechaW() + corrimiento;
      const { e, datos } = await entrar();
      const ahora = nubeObj.reloj.segundos(), win = Math.floor(nubeObj.reloj.fecha() / 1000);
      // ahora se lee después de entrar: si cambia el segundo en medio, zexp queda 1 s atrás
      assert.ok(Math.abs(datos.zexp - (ahora + 3600)) <= 1, "la puerta vence con la hora anclada");
      assert.ok(Math.abs(datos.exp - (win + 3600)) <= 1 && Math.abs(datos.iat - (win - 60)) <= 1, "exp e iat en la hora de Windows");
      assert.equal(e.json.expires_at, datos.exp, "la app renueva según su propio reloj");
    }
    nubeObj.reloj.fecha = fechaW;
    const { e: ok } = await entrar();
    assert.equal((await pedir("/rest/v1/trabajadores?select=id&limit=1", { token: ok.json.access_token })).status, 200, "con la fecha real, PostgREST la acepta");
    // Analizar: token firmado con Windows atrasado un año (SAME); al volver Windows a la fecha real, PostgREST lo
    // rechaza aunque se le llame directo en 127.0.0.1 (no vale «por años»)
    nubeObj.reloj.fecha = () => fechaW() - 365 * 864e5;
    const { e: atrasado, datos: dAtrasado } = await entrar();
    nubeObj.reloj.fecha = fechaW;
    assert.ok(dAtrasado.exp * 1000 < Date.now(), "su exp quedó en la hora de Windows de ese momento");
    const directo = await fetch(`http://127.0.0.1:${CONFIG.puertoPostgrest}/trabajadores?select=id&limit=1`, { headers: { Authorization: `Bearer ${atrasado.json.access_token}` } });
    assert.equal(directo.status, 401, "PostgREST local lo rechaza con la fecha real");
  } finally {
    u.ultimoOnline = antes; nubeObj.reloj.fecha = fechaW;
  }
});

test("al volver internet, los cambios de la nube llegan a la PC", { skip: omitir }, async () => {
  nube.estado.caida = false;
  await nubeObj.comprobar();
  // El teléfono por subir lo deja aquí mismo (antes lo dejaba la prueba de la hora anclada, que en Linux se omite: esta
  // fallaba solo en el banco). Como lo guarda la app: en la base local con la sesión del administrador, a la bandeja
  const pc = new pg.Client({ connectionString: motor.url() });
  await pc.connect();
  try {
    await pc.query("begin");
    await pc.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)",
      [JSON.stringify({ sub: "00000000-0000-0000-0000-0000000000a1", role: "authenticated" }), "00000000-0000-0000-0000-0000000000a1"]);
    // Un valor propio: con PostgREST real la prueba de la hora anclada ya subió «…014» y repetirlo no cambiaría nada
    await pc.query("update public.trabajadores set telefono = '0414-0000015' where id = '30000000-0000-0000-0000-00000000000a'");
    await pc.query("commit");
  } finally { await pc.end(); }
  const [pend] = await enLocal("select count(*)::int n from local.bandeja where fila_id = '30000000-0000-0000-0000-00000000000a' and estado = 'pendiente'");
  assert.ok(pend.n >= 1, "el teléfono quedó por subir");
  const nubeDb = new pg.Client({ connectionString: NUBE_DB });
  await nubeDb.connect();
  const nombre = `Ana ${Date.now()}`;
  await nubeDb.query("update public.trabajadores set nombres = $1 where id = '30000000-0000-0000-0000-00000000000a'", [nombre]);
  await nubeDb.end();
  // La PC tiene por subir un teléfono guardado sin internet (prueba de la hora anclada): mientras tanto la copia no
  // se pisa con la nube (se vería el teléfono viejo); al subir, la nube combina los campos y baja la fila completa
  await replicaObj.ciclo();
  assert.equal(replicaObj.error, null);
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  const fila = async () => (await c.query("select nombres, telefono from public.trabajadores where id = '30000000-0000-0000-0000-00000000000a'")).rows[0];
  assert.equal((await fila()).telefono, "0414-0000015", "lo guardado en la PC sigue a la vista hasta que sube");
  await bandejaObj.subir();
  const f = await fila();
  await c.end();
  assert.equal(f.nombres, nombre, "el cambio de la nube llega a la PC");
  assert.equal(f.telefono, "0414-0000015", "y el de la PC no se pierde");
});

test("bajada trancada por la nube lenta: el lote se achica solo y avanza; si ni así pasa, el botón dice por qué", { skip: omitir }, async () => {
  nube.estado.caida = false;
  await nubeObj.comprobar();
  const nubeDb = new pg.Client({ connectionString: NUBE_DB });
  await nubeDb.connect();
  const nombre = `Ana lenta ${Date.now()}`;
  try {
    await nubeDb.query("update public.trabajadores set nombres = $1 where id = '30000000-0000-0000-0000-00000000000a'", [nombre]);
    // La nube corta todo pedido de más de 100 cambios (antes la PC pedía siempre 1.000 y nunca avanzaba)
    nube.estado.cambiosTopeLote = 100;
    nube.estado.cortesPorTiempo = 0;
    await replicaObj.ciclo();
    assert.equal(replicaObj.error, null, "la bajada termina con lotes más pequeños");
    assert.ok(nube.estado.cortesPorTiempo > 0 && replicaObj.lote <= 100, "achicó el lote tras el corte");
    assert.ok(lineasReplica.some((l) => /se piden \d+ cambios por vez/.test(l)), "lo anota en puerta.log");
    const [f] = await enLocal("select nombres from public.trabajadores where id = '30000000-0000-0000-0000-00000000000a'");
    assert.equal(f.nombres, nombre, "el cambio de la nube llegó");
    // Ni con el lote mínimo pasa: falla, pero dice por qué en palabras (sin el texto técnico) y no pierde el cursor
    nube.estado.cambiosTopeLote = 10;
    await nubeDb.query("update public.trabajadores set nombres = $1 where id = '30000000-0000-0000-0000-00000000000a'", [`${nombre} 2`]);
    const cursor = estado.d.cursor;
    await replicaObj.ciclo();
    assert.ok(replicaObj.error);
    assert.match(replicaObj.motivo, /tardó demasiado/);
    assert.equal(estado.d.cursor, cursor);
    const est = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
    assert.match(est.json.motivo, /tardó demasiado/);
    assert.ok(!lineasReplica.some((l) => /canceling statement/.test(l)), "puerta.log anota la clase, no el texto de la nube");
    nube.estado.cambiosTopeLote = 0;
    await replicaObj.ciclo();
    assert.equal(replicaObj.error, null);
    assert.equal(replicaObj.motivo, null);
  } finally {
    nube.estado.cambiosTopeLote = 0;
    await nubeDb.query("update public.trabajadores set nombres = 'Ana' where id = '30000000-0000-0000-0000-00000000000a'");
    await nubeDb.end();
    await replicaObj.ciclo();
  }
});

test("un registro que la copia no acepta no frena a los demás: se aparta, se avisa y entra al corregirse", { skip: omitir }, async () => {
  nube.estado.caida = false;
  await nubeObj.comprobar();
  const MALA = "30000000-0000-0000-0000-000000000175", BUENA = "30000000-0000-0000-0000-000000000176";
  // Como «Diestro» con mayúscula (30-oct-2026): la copia tiene una regla que la nube no tiene
  await enLocal("alter table public.trabajadores add constraint prueba_apartada check (nombres <> 'Rechazada') not valid");
  const nubeDb = new pg.Client({ connectionString: NUBE_DB });
  await nubeDb.connect();
  try {
    await nubeDb.query(`insert into public.trabajadores (id, org_id, empresa_id, cedula, nombres, apellidos) values
      ($1, '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000000a', 'V-apartada-1', 'Rechazada', 'X'),
      ($2, '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000000a', 'V-apartada-2', 'Buena', 'X')`, [MALA, BUENA]);
    const cursor = estado.d.cursor;
    await replicaObj.ciclo();
    assert.equal(replicaObj.error, null, "la bajada no se tranca");
    assert.ok(estado.d.cursor > cursor, "el cursor avanzó");
    assert.equal((await enLocal("select count(*)::int n from public.trabajadores where id = $1", [BUENA]))[0].n, 1, "la buena entró");
    assert.equal((await enLocal("select count(*)::int n from public.trabajadores where id = $1", [MALA]))[0].n, 0);
    assert.equal(replicaObj.apartadas(), 1);
    const est = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
    assert.equal(est.json.apartadas, 1, "el botón sabe cuántas quedaron apartadas");
    assert.ok(lineasReplica.some((l) => l.includes(MALA) && /apartada/.test(l)), "se anota cuál quedó apartada");
    assert.ok(!lineasReplica.some((l) => /Rechazada|prueba_apartada/.test(l)), "puerta.log no lleva el dato ni el texto del error");
    // Se corrige la causa (una versión nueva del programa): en el ciclo siguiente entra sola
    await enLocal("alter table public.trabajadores drop constraint prueba_apartada");
    await replicaObj.ciclo();
    assert.equal(replicaObj.apartadas(), 0);
    assert.equal((await enLocal("select count(*)::int n from public.trabajadores where id = $1", [MALA]))[0].n, 1, "la apartada entró");
  } finally {
    await enLocal("alter table public.trabajadores drop constraint if exists prueba_apartada");
    await nubeDb.query("delete from public.trabajadores where id = any($1::uuid[])", [[MALA, BUENA]]);
    await nubeDb.end();
    await replicaObj.ciclo();
  }
});

test("sin sesión no se lee nada, y el estado en disco está cifrado", { skip: omitir }, async () => {
  assert.equal((await pedir("/rest/v1/trabajadores?select=id,empresa_id")).status, 401);
  const crudo = fs.readFileSync(path.join(datos, "estado.zamorapp"));
  assert.ok(!crudo.includes("admin@x") && !crudo.includes(estado.d.equipo.secreto));
  // Ningún archivo de la carpeta de datos (fuera de la base) guarda el secreto JWT ni la clave de PostgREST.
  assert.ok(!fs.existsSync(path.join(datos, "postgrest.conf")));
  for (const f of fs.readdirSync(datos).filter((n) => fs.statSync(path.join(datos, n)).isFile())) {
    const texto = fs.readFileSync(path.join(datos, f));
    assert.ok(!texto.includes(estado.d.jwtSecreto) && !texto.includes(estado.d.claveAutenticador), `secreto en ${f}`);
  }
});

test("solo atiende a esta PC: otro Host u otro origen se rechazan", { skip: omitir }, async () => {
  const puerto = new URL(urlPuerta).port;
  const http = await import("node:http");
  const pedirCrudo = (cabeceras) => new Promise((ok, mal) => {
    const r = http.request({ host: "127.0.0.1", port: puerto, path: "/zamorapp/estado", headers: cabeceras }, (res) => { res.resume(); ok(res.statusCode); });
    r.on("error", mal); r.end();
  });
  assert.equal(await pedirCrudo({ Host: "atacante.com" }), 403, "DNS rebinding");
  assert.equal(await pedirCrudo({ Host: `127.0.0.1:${puerto}`, Origin: "https://atacante.com" }), 403);
  assert.equal(await pedirCrudo({ Host: `127.0.0.1:${puerto}`, Origin: "http://127.0.0.1:54332" }), 200);
  assert.equal(await pedirCrudo({ Host: `127.0.0.1:${puerto}`, Origin: "http://localhost:54332" }), 200, "la ventana también puede estar en localhost");
  assert.equal(await pedirCrudo({ Host: `localhost:${puerto}` }), 200);
});

test("probar claves: tras 5 fallos el correo queda en espera", { skip: omitir }, async () => {
  const cuerpo = { email: "nadie@x", password: "mal" };
  for (let i = 0; i < 5; i++) {
    assert.equal((await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo })).status, 400);
  }
  const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo });
  assert.equal(r.status, 429);
  assert.match(r.json.msg, /Demasiados intentos/);
});

test("clave cambiada o sesión revocada en la nube: sin internet ya no entra", { skip: omitir }, async () => {
  const medA = "00000000-0000-0000-0000-0000000000a2";
  const u = () => estado.d.usuarios[medA]; // entrar con internet reemplaza el registro
  // 1) La nube revoca la sesión (p. ej. cambió la clave desde la web): la PC lo nota al renovar.
  await replicaObj.enCurso;
  nube.usuarios._revocados = [medA];
  u().nube.expires_at = 0;
  await replicaObj.ciclo();
  assert.equal(u().requiereNube, true);
  assert.equal((await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenMed })).status, 401, "sus sesiones locales se cortan");
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const fuera = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(fuera.status, 400);
  assert.equal(fuera.json.error_code, "session_expired");
  nube.estado.caida = false;
  await nubeObj.comprobar();
  nube.usuarios._revocados = [];
  // 2) Con internet, la nube rechaza la clave vieja que la PC aún aceptaría: la huella local deja de valer.
  const ok = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(ok.status, 200);
  assert.equal(u().requiereNube, false);
  nube.usuarios["meda@x"].clave = "clave-nueva";
  const vieja = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(vieja.status, 400);
  assert.equal(u().requiereNube, true);
  // 3) Entra con la clave nueva y todo vuelve a la normalidad.
  const nueva = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-nueva" } });
  assert.equal(nueva.status, 200);
  assert.equal(u().requiereNube, false);
  tokenMed = nueva.json.access_token;
  nube.usuarios["meda@x"].clave = "clave-med";
});

test("Windows Hello: se activa con la sesión abierta y luego entra sin clave", { skip: omitir }, async () => {
  const ventana = (ruta) => fetch(`${urlPuerta}${ruta}`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const medA = "00000000-0000-0000-0000-0000000000a2";
  const ok = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal(ok.status, 200);
  assert.equal((await pedir("/zamorapp/huella/estado")).json.usuarios, 0);
  const { instalacion } = (await pedir("/zamorapp/huella/estado")).json;
  assert.ok(instalacion, "la puerta identifica la instalación");
  assert.equal((await pedir("/zamorapp/huella/preparar", { metodo: "POST" })).status, 401, "sin sesión no se prepara");
  const prep = await pedir("/zamorapp/huella/preparar", { metodo: "POST", token: ok.json.access_token });
  assert.equal(prep.status, 200);
  // Solo la ventana (con la clave de control) confirma que Windows verificó la huella
  const sinControl = await fetch(`${urlPuerta}/zamorapp/huella/activar?codigo=${prep.json.codigo}`, { method: "POST", headers: { "X-Zamorapp-Control": "x".repeat(48) } });
  assert.equal(sinControl.status, 403);
  assert.equal((await ventana(`/zamorapp/huella/activar?codigo=${prep.json.codigo}`)).json.ok, true);
  assert.equal((await ventana(`/zamorapp/huella/activar?codigo=${prep.json.codigo}`)).json.ok, false, "el código sirve una vez");
  assert.equal((await pedir("/zamorapp/huella/estado")).json.usuarios, 1);
  assert.equal((await pedir("/zamorapp/huella/estado")).json.instalacion, instalacion);
  assert.equal((await pedir("/zamorapp/huella/mia", { token: ok.json.access_token })).json.activa, true);
  // Queda en el disco: al cerrar y abrir el programa la pantalla de ingreso la ofrece (y entrar con clave no la borra)
  assert.ok(new estado.constructor(datos, CONFIG.llave).d.usuarios[medA].hello, "Windows Hello queda guardado en la PC");
  assert.equal((await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } })).status, 200);
  assert.ok(new estado.constructor(datos, CONFIG.llave).d.usuarios[medA].hello, "entrar con la clave no quita Windows Hello");
  assert.equal((await pedir("/zamorapp/huella/estado?desde=login-servidor")).json.usuarios, 1, "el servidor de la app lo consulta sin sesión");
  // La dirección que intercepta la ventana: si llega a la puerta, no cambia la página
  assert.equal((await fetch(`${urlPuerta}/zamorapp/huella/ventana/entrar`)).status, 204);
  // Entrar: Windows verificó → código de un solo uso → sesión local
  const v = await ventana("/zamorapp/huella/entrar");
  assert.equal(v.json.ok, true, JSON.stringify(v.json));
  assert.equal((await pedir("/auth/v1/token?grant_type=hello", { metodo: "POST", cuerpo: { codigo: "inventado" } })).status, 400);
  const s = await pedir("/auth/v1/token?grant_type=hello", { metodo: "POST", cuerpo: { codigo: v.json.codigo } });
  assert.equal(s.status, 200);
  assert.equal((await pedir("/auth/v1/user", { token: s.json.access_token })).json.id, medA);
  assert.equal((await pedir("/auth/v1/token?grant_type=hello", { metodo: "POST", cuerpo: { codigo: v.json.codigo } })).status, 400, "el código sirve una vez");
  // Sin internet también entra
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const sinRed = await ventana("/zamorapp/huella/entrar");
  assert.equal(sinRed.json.ok, true);
  // ...pero no tras más de 7 días sin conexión
  const antes = estado.d.usuarios[medA].ultimoOnline;
  estado.d.usuarios[medA].ultimoOnline = nubeObj.reloj.ahora() - 8 * 864e5;
  const viejo = await ventana("/zamorapp/huella/entrar");
  estado.d.usuarios[medA].ultimoOnline = antes;
  assert.equal(viejo.json.ok, false);
  assert.match(viejo.json.mensaje, /7 días/);
  nube.estado.caida = false;
  await nubeObj.comprobar();
});

test("Windows Hello: clave cambiada en la nube o huella quitada → vuelve a pedir la contraseña", { skip: omitir }, async () => {
  const ventana = (ruta) => fetch(`${urlPuerta}${ruta}`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const medA = "00000000-0000-0000-0000-0000000000a2";
  nubeObj.exigirNube(medA);
  const r = await ventana("/zamorapp/huella/entrar");
  assert.equal(r.json.ok, false);
  assert.match(r.json.mensaje, /contraseña/);
  const ok = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  assert.equal((await ventana("/zamorapp/huella/entrar")).json.ok, true, "tras entrar con la clave, la huella vuelve a servir");
  assert.equal((await pedir("/zamorapp/huella/quitar", { metodo: "POST", token: ok.json.access_token })).status, 200);
  assert.equal((await pedir("/zamorapp/huella/estado")).json.usuarios, 0);
  assert.equal((await ventana("/zamorapp/huella/entrar")).json.ok, false);
});

test("verificación en dos pasos: la puerta pide el código para abrir la app y para registrar una PC", { skip: omitir }, async () => {
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  const aal = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url")).aal;
  try {
    const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } });
    assert.equal(r.status, 200);
    const token = r.json.access_token;
    assert.equal(aal(token), "aal1", "el administrador entra con aal1 y la app le pide el código");
    const m = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
    assert.equal(aal(m.json.access_token), undefined, "al médico no se le pide");

    let eq = await pedir("/zamorapp/equipo", { metodo: "POST", token, cuerpo: { nombre: "Otra PC", serie: "QZ" } });
    assert.equal(eq.status, 401);
    assert.equal(eq.json.code, "dos_pasos");
    eq = await pedir("/zamorapp/equipo", { metodo: "POST", token, cuerpo: { nombre: "Otra PC", serie: "QZ", codigo: "000000" } });
    assert.equal(eq.status, 401);
    assert.match(eq.json.message, /no es correcto/);

    const mal = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token, cuerpo: { challenge_id: "reto-1", code: "111111" } });
    assert.equal(mal.status, 422);
    assert.equal((await pedir("/auth/v1/factors/f-admin/challenge", { metodo: "POST", token, cuerpo: {} })).status, 200);
    const ok = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token, cuerpo: { challenge_id: "reto-1", code: "123456" } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(aal(ok.json.access_token), "aal2");
    assert.equal(aal(estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"].nube.access_token), "aal2", "la sesión de la nube también queda aal2");
    const ren = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } });
    assert.equal(aal(ren.json.access_token), "aal2", "renovar conserva el segundo paso");
  } finally {
    estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"].segundoPasoEn = 0; // sin plazo de confianza para las pruebas siguientes
    nube.estado.conAal = false;
    delete nube.usuarios["admin@x"].factor;
  }
});

test("dos pasos y copia local: una sesión aal1 no lee la copia (ni sin internet); requiere_dos_pasos siempre va a la nube", { skip: omitir }, async () => {
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  const admin = () => estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"];
  const nubeAntes = admin().nube.access_token;
  try {
    const token1 = (await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } })).json.access_token;
    await replicaObj.ciclo();
    assert.equal((await pedir("/zamorapp/estado")).json.lecturaLocal, true, "la copia está al día");
    nube.estado.rest = [];
    const r1 = await pedir("/rest/v1/trabajadores?select=id", { token: token1 });
    assert.equal(r1.status, 200);
    assert.ok(nube.estado.rest.includes("/rest/v1/trabajadores"), "aal1: la lectura va a la nube aunque la copia esté al día");
    const w = await pedir(`/rest/v1/trabajadores?id=eq.${TRAB}`, { metodo: "PATCH", token: token1, cuerpo: { telefono: "x" } });
    assert.equal(w.status, 403);
    assert.equal(w.json.code, "dos_pasos", "aal1: tampoco guarda en la PC");
    const ok = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token: token1, cuerpo: { challenge_id: "reto-1", code: "123456" } });
    const token2 = ok.json.access_token;
    nube.estado.rest = [];
    assert.equal((await pedir("/rest/v1/trabajadores?select=id", { token: token2 })).status, 200);
    assert.ok(!nube.estado.rest.includes("/rest/v1/trabajadores"), "aal2: vuelve a leer de la copia");
    await pedir("/rest/v1/rpc/requiere_dos_pasos", { metodo: "POST", token: token2, cuerpo: {} });
    await pedir("/rest/v1/rpc/falta_segundo_paso", { metodo: "POST", token: token2, cuerpo: {} });
    assert.ok(nube.estado.rest.includes("/rest/v1/rpc/requiere_dos_pasos") && nube.estado.rest.includes("/rest/v1/rpc/falta_segundo_paso"), "el segundo paso lo decide la nube");
    // Sin internet, aal1 tampoco lee la copia (Windows Hello da aal2); aal2 sí
    nube.estado.caida = true;
    await nubeObj.comprobar();
    const sin = await pedir("/rest/v1/trabajadores?select=id", { token: token1 });
    assert.equal(sin.status, 403);
    assert.equal(sin.json.code, "dos_pasos");
    assert.equal((await pedir("/rest/v1/trabajadores?select=id", { token: token2 })).status, 200);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
    admin().nube.access_token = nubeAntes;
    nube.estado.conAal = false;
    delete nube.usuarios["admin@x"].factor;
  }
});

test("Windows Hello y dos pasos: con internet y la nube en aal1 se pide el código; sin internet basta Windows Hello", { skip: omitir }, async () => {
  const ventana = (ruta) => fetch(`${urlPuerta}${ruta}`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const aal = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url")).aal;
  const entrarHello = async () => {
    const v = await ventana("/zamorapp/huella/entrar");
    assert.equal(v.json.ok, true, JSON.stringify(v.json));
    return pedir("/auth/v1/token?grant_type=hello", { metodo: "POST", cuerpo: { codigo: v.json.codigo } });
  };
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  const admin = () => estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"];
  let token, nubeAal2;
  try {
    admin().segundoPasoEn = 0;
    token = (await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } })).json.access_token;
    const nubeAal1 = admin().nube.access_token;
    const prep = await pedir("/zamorapp/huella/preparar", { metodo: "POST", token });
    assert.equal((await ventana(`/zamorapp/huella/activar?codigo=${prep.json.codigo}`)).json.ok, true);
    // La nube aún está en aal1: Windows Hello abre la sesión local sin el segundo paso y la app pide el código
    let s = await entrarHello();
    assert.equal(s.status, 200);
    assert.equal(aal(s.json.access_token), "aal1");
    assert.equal(s.json.dos_pasos, true, "la página avisa por qué pide el código");
    const ok = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token: s.json.access_token, cuerpo: { challenge_id: "reto-1", code: "123456" } });
    assert.equal(aal(ok.json.access_token), "aal2");
    // Con la nube ya en aal2, Windows Hello basta
    s = await entrarHello();
    assert.equal(aal(s.json.access_token), "aal2");
    assert.equal(s.json.dos_pasos, undefined);
    // Sin internet, Windows Hello cuenta como segundo paso aunque la sesión de la nube sea aal1
    nubeAal2 = admin().nube.access_token;
    admin().nube.access_token = nubeAal1;
    nube.estado.caida = true;
    await nubeObj.comprobar();
    s = await entrarHello();
    assert.equal(aal(s.json.access_token), "aal2");
  } finally {
    if (nubeAal2) admin().nube.access_token = nubeAal2;
    nube.estado.caida = false;
    await nubeObj.comprobar();
    if (token) await pedir("/zamorapp/huella/quitar", { metodo: "POST", token });
    admin().segundoPasoEn = 0;
    nube.estado.conAal = false;
    delete nube.usuarios["admin@x"].factor;
  }
});

// 29-oct (0.1.218, código 4245370133): la ventana tenía una sesión local aal2, una entrada con clave dejó la sesión
// de la nube en aal1 y cada pedido volvía con 403 «dos_pasos»: «No se pudo cargar esta pantalla» sin pedir el código.
// Ahora, con internet, una sesión aal2 con la nube en aal1 no vale: la app vuelve a entrar y pide el código.
test("dos pasos: una sesión local aal2 con la nube en aal1 no deja la pantalla caída; se vuelve a pedir el código", { skip: omitir }, async () => {
  const aal = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url")).aal;
  const admin = () => estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"];
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  let nubeAal2;
  try {
    admin().segundoPasoEn = 0;
    const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } });
    const nubeAal1 = admin().nube.access_token;
    const ok = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token: r.json.access_token, cuerpo: { challenge_id: "reto-1", code: "123456" } });
    const t2 = ok.json.access_token;
    assert.equal(aal(t2), "aal2");
    assert.equal((await pedir("/auth/v1/user", { token: t2 })).status, 200, "coherente: la sesión sirve");
    nubeAal2 = admin().nube.access_token;
    admin().nube.access_token = nubeAal1; // la nube quedó en aal1 (otra entrada con clave, fuera del plazo)

    const u = await pedir("/auth/v1/user", { token: t2 });
    assert.equal(u.status, 401, "la app ve la sesión vencida y manda a entrar (no a una pantalla caída)");
    const datos = await pedir("/rest/v1/empresas?select=id", { token: t2 });
    assert.equal(datos.status, 401);
    assert.notEqual(datos.json.code, "dos_pasos");
    const nueva = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: ok.json.refresh_token } });
    assert.equal(nueva.status, 200);
    assert.equal(aal(nueva.json.access_token), "aal1", "al renovar baja a aal1: la app pide el código");

    // Sin internet la sesión aal2 sigue valiendo (no se puede verificar en la nube)
    nube.estado.caida = true;
    await nubeObj.comprobar();
    assert.equal((await pedir("/auth/v1/user", { token: t2 })).status, 200);
  } finally {
    if (nubeAal2) admin().nube.access_token = nubeAal2;
    nube.estado.caida = false;
    await nubeObj.comprobar();
    admin().segundoPasoEn = 0;
    nube.estado.conAal = false;
    delete nube.usuarios["admin@x"].factor;
  }
});

// 29-oct: Cesar desconectó internet a propósito y el escritorio le pidió el código del teléfono, que sin internet no
// se puede verificar. Ahora: sin internet vale el plazo de confianza de esta PC (desde el último código escrito
// aquí); fuera del plazo, Windows Hello. Con internet, dentro del plazo, la clave basta (no pide el código cada vez).
test("sin internet no se pide el código: vale el plazo de confianza de esta PC; fuera de él, Windows Hello", { skip: omitir }, async () => {
  const aal = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url")).aal;
  const admin = () => estado.d.usuarios["00000000-0000-0000-0000-0000000000a1"];
  const entrar = () => pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "clave-admin" } });
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  try {
    admin().segundoPasoEn = 0;
    let r = await entrar();
    assert.equal(aal(r.json.access_token), "aal1", "sin código escrito en esta PC, con internet se pide");
    const ok = await pedir("/auth/v1/factors/f-admin/verify", { metodo: "POST", token: r.json.access_token, cuerpo: { challenge_id: "reto-1", code: "123456" } });
    assert.equal(aal(ok.json.access_token), "aal2");
    assert.ok(admin().segundoPasoEn > 0, "queda anotado cuándo se escribió el código");

    r = await entrar();
    assert.equal(r.status, 200);
    assert.equal(aal(r.json.access_token), "aal2", "con internet y dentro del plazo, la clave basta");
    assert.equal(aal(admin().nube.access_token), "aal2", "se conserva la sesión de la nube que ya pasó el código");

    nube.estado.caida = true;
    await nubeObj.comprobar();
    r = await entrar();
    assert.equal(r.status, 200);
    assert.equal(aal(r.json.access_token), "aal2", "sin internet y dentro del plazo: entra sin código");

    // Clave equivocada (pedido de Cesar): la siguiente entrada vuelve a pedir el segundo paso
    assert.equal((await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "mal" } })).status, 400);
    r = await entrar();
    assert.equal(aal(r.json.access_token), "aal1", "tras una clave equivocada se pide el segundo paso");
    assert.ok(lineas.some((l) => l.includes("clave equivocada: se pedirá el segundo paso")));
    nube.estado.caida = false;
    await nubeObj.comprobar();
    assert.equal((await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "mal" } })).status, 400);
    admin().segundoPasoEn = nubeObj.reloj.ahora();
    assert.equal((await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "admin@x", password: "otra-mal" } })).status, 400);
    assert.equal(admin().segundoPasoEn, 0, "también con internet");
    nube.estado.caida = true;
    await nubeObj.comprobar();

    admin().segundoPasoEn = nubeObj.reloj.ahora() - 31 * 864e5;
    r = await entrar();
    assert.equal(r.status, 200, "fuera del plazo igual abre la sesión (la app ofrece Windows Hello)");
    assert.equal(aal(r.json.access_token), "aal1");
    assert.ok(lineas.some((l) => l.includes("segundo paso pendiente (Windows Hello)")));

    // Anotado por una versión vieja con la fecha de Windows adelantada: más de un día en el futuro no vale
    admin().segundoPasoEn = nubeObj.reloj.ahora() + 400 * 864e5;
    assert.equal(aal((await entrar()).json.access_token), "aal1");
    admin().segundoPasoEn = nubeObj.reloj.ahora() + 2 * 864e5;
    assert.equal(aal((await entrar()).json.access_token), "aal1", "dos días en el futuro tampoco");
    admin().segundoPasoEn = nubeObj.reloj.ahora() + 12 * 3600e3;
    assert.equal(aal((await entrar()).json.access_token), "aal2", "unas horas de diferencia sí (margen de un día)");
    // La fecha de Windows se mueve (SAME) y el plazo no: se mide con la hora anclada
    const fechaW = nubeObj.reloj.fecha;
    admin().segundoPasoEn = nubeObj.reloj.ahora() - 31 * 864e5;
    nubeObj.reloj.fecha = () => fechaW() - 400 * 864e5;
    assert.equal(aal((await entrar()).json.access_token), "aal1", "con Windows atrasado, 31 días siguen siendo 31");
    nubeObj.reloj.fecha = fechaW;
    admin().segundoPasoEn = nubeObj.reloj.ahora() - 5 * 864e5;
    nubeObj.reloj.fecha = () => fechaW() + 400 * 864e5;
    assert.equal(aal((await entrar()).json.access_token), "aal2", "con Windows adelantado, 5 días siguen siendo 5");
    nubeObj.reloj.fecha = fechaW;

    admin().diasConfianza = 0; // la organización pide el código siempre
    assert.equal(aal((await entrar()).json.access_token), "aal1");
    delete admin().diasConfianza;

    delete admin().segundoPasoEn; // PC instalada antes del cambio: la sesión guardada de la nube ya pasó el código
    assert.equal(aal((await entrar()).json.access_token), "aal2");
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
    admin().segundoPasoEn = 0;
    delete admin().diasConfianza;
    nube.estado.conAal = false;
    delete nube.usuarios["admin@x"].factor;
  }
});

test("la ventana de la app puede llamar a la puerta (CORS con las cabeceras de supabase-js)", { skip: omitir }, async () => {
  const pedidas = "apikey,authorization,content-type,x-client-info,x-supabase-api-version";
  const r = await fetch(`${urlPuerta}/auth/v1/token?grant_type=password`, { method: "OPTIONS", headers: {
    Origin: "http://127.0.0.1:54332", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": pedidas } });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get("access-control-allow-origin"), "http://127.0.0.1:54332");
  for (const h of pedidas.split(",")) assert.ok(r.headers.get("access-control-allow-headers").includes(h), `falta ${h}`);
});

test("recuperar clave: el enlace del correo abre la app web, no la PC", { skip: omitir }, async () => {
  const r = await pedir(`/auth/v1/recover?redirect_to=${encodeURIComponent("http://127.0.0.1:54332/login/nueva-clave")}`, { metodo: "POST", cuerpo: { email: "meda@x" } });
  assert.equal(r.status, 200);
  assert.equal(nube.estado.ultimoRecuperar, "https://zamorapp-ocupacional.vercel.app/login/nueva-clave");
});

test("sincronizar ahora: solo con la clave de control de la ventana", { skip: omitir }, async () => {
  const llamar = (clave) => fetch(`${urlPuerta}/zamorapp/sincronizar`, { method: "POST", headers: clave ? { "X-Zamorapp-Control": clave } : {} });
  assert.equal((await llamar()).status, 403);
  assert.equal((await llamar("otra")).status, 403);
  const r = await llamar(CONTROL);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.enLinea, true);
  assert.equal(j.error, null);
  assert.ok(j.ultimaSincronia);
});

test("subir ahora (enlace de WhatsApp desde la PC): exige sesión; sin internet responde «requiere internet»", { skip: omitir }, async () => {
  const llamar = (token, cuerpo = { filas: [] }) => pedir("/zamorapp/subir-ahora", { metodo: "POST", token, cuerpo });
  assert.equal((await llamar()).status, 401);
  const ok = await llamar(tokenAdmin);
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.deepEqual(ok.json.esperando, []);
  nube.estado.caida = true;
  await nubeObj.comprobar();
  const sin = await llamar(tokenAdmin, { filas: ["00000000-0000-0000-0000-000000000001"] });
  nube.estado.caida = false;
  await nubeObj.comprobar();
  assert.equal(sin.status, 503, JSON.stringify(sin.json));
  assert.equal(sin.json.code, "offline");
});

test("usuario desactivado en la nube: queda bloqueado en la PC", { skip: omitir }, async () => {
  const nubeDb = new pg.Client({ connectionString: NUBE_DB });
  await nubeDb.connect();
  const medA = "00000000-0000-0000-0000-0000000000a2";
  try {
    await replicaObj.enCurso; // entrar con internet dispara un ciclo en segundo plano: que no se cruce con este
    await nubeDb.query("update public.miembros set activo = false where usuario_id = $1", [medA]);
    estado.d.usuarios[medA].ultimoOnline = nubeObj.reloj.ahora(); // que sea el usuario de la sincronía
    await replicaObj.ciclo();
    assert.equal(estado.d.usuarios[medA].bloqueado, true);
    assert.equal((await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenMed })).status, 401);
    nube.estado.caida = true;
    await nubeObj.comprobar();
    const r = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
    assert.equal(r.status, 400, "tampoco entra sin internet");
  } finally {
    nube.estado.caida = false;
    await nubeDb.query("update public.miembros set activo = true where usuario_id = $1", [medA]);
    await nubeDb.end();
  }
});

test("usuario corto: entra con internet, luego sin internet; con clave equivocada no", { skip: omitir }, async () => {
  const entrar = (email, password) => pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email, password } });
  const medA = "00000000-0000-0000-0000-0000000000a2";
  await replicaObj.enCurso;
  assert.equal((await entrar("richard", "mala")).status, 400, "con internet, la clave equivocada no revela nada");
  const ok = await entrar("Richard", "clave-med");
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(ok.json.user.id, medA);
  assert.equal(estado.d.usuarios[medA].usuario, "richard", "la PC recuerda el usuario para entrar sin internet");
  try {
    nube.estado.caida = true;
    await nubeObj.comprobar();
    assert.equal((await entrar("richard", "clave-med")).status, 200, "sin internet entra con el usuario corto");
    assert.equal((await entrar("richard", "nop")).status, 400);
    assert.equal((await entrar("fantasma", "clave-med")).status, 400);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
  }
});

// En Windows PostgREST se caía a veces en su primer segundo (código 3): el motor debe relanzarlo solo
// La nube recibió una migración que esta versión del programa no entiende (27/10/2026: quitar columnas de
// trabajadores a RR. HH. dejó a la 0.1.0 con «Application error»). La puerta lo dice claro y lo marca para
// que la ventana ofrezca actualizar, en vez de dejar caer la pantalla con un error mudo.
test("la nube cambió y esta versión no la entiende: se avisa que hay que actualizar", { skip: omitir }, async () => {
  nube.estado.caida = false;
  await nubeObj.comprobar();
  assert.equal(nubeObj.enLinea, true);
  // La entrada del ensayo anterior puede seguir descargando la instantánea.
  // Esperar también el ciclo encadenado antes de simular la incompatibilidad.
  await replicaObj.enCurso;
  await replicaObj.otraVuelta;
  let e = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
  assert.equal(e.json.actualizar, false);
  nube.estado.migradaPorDelante = true;
  replicaObj.ultimaMs = performance.now() - 120_000; // copia vieja: la lectura va a la nube (C11)
  try {
    const r = await pedir("/rest/v1/trabajadores?select=id,grupo_sanguineo", { token: tokenAdmin });
    assert.equal(r.status, 403);
    assert.equal(r.json.code, "42501");
    assert.match(r.json.message, /necesita actualizarse/);
    assert.match(r.json.message, /permission denied for table trabajadores/);
    e = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
    assert.equal(e.json.actualizar, true);
    assert.equal(e.json.incompatible.codigo, "42501");
    // Gana el primer 42501: puede ser esta consulta o la sincronía de fondo (cambios_desde) si cae en la ventana.
    assert.match(e.json.incompatible.donde, /^(\/rest\/v1\/trabajadores|rpc cambios_desde)$/);
  } catch (err) {
    nubeObj.incompatible = null; // que una falla aquí no arrastre a las pruebas que siguen
    throw err;
  } finally {
    nube.estado.migradaPorDelante = false;
  }
  // El aviso queda hasta que el programa se actualice (reinicio): una consulta que sí pasa no lo borra.
  const ok = await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenAdmin });
  assert.equal(ok.status, 200);
  e = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
  assert.equal(e.json.actualizar, true);
  nubeObj.incompatible = null; // para las pruebas que siguen
});

test("botones de la pantalla «hay una versión nueva»: solo desde la ventana de zamorApp", { skip: omitir }, async () => {
  const origenVentana = "http://127.0.0.1:54332";
  // Sin Origin de la ventana: rechazados
  assert.equal((await pedir("/zamorapp/buscar-actualizacion", { metodo: "POST" })).status, 403);
  assert.equal((await pedir("/zamorapp/abrir-web", { metodo: "POST" })).status, 403);
  // Desde la ventana: la petición queda guardada y solo el programa (clave de control) la recibe, una sola vez
  let r = await fetch(`${urlPuerta}/zamorapp/buscar-actualizacion`, { method: "POST", headers: { Origin: origenVentana } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).pedida, true);
  let e = await pedir("/zamorapp/estado");
  assert.equal(e.json.buscarActualizacion, false, "sin clave de control no se entrega");
  r = await fetch(`${urlPuerta}/zamorapp/estado`, { headers: { "X-Zamorapp-Control": CONTROL } });
  assert.equal((await r.json()).buscarActualizacion, true);
  r = await fetch(`${urlPuerta}/zamorapp/estado`, { headers: { "X-Zamorapp-Control": CONTROL } });
  assert.equal((await r.json()).buscarActualizacion, false, "se entrega una sola vez");
  // Abrir la web: responde la dirección (en Windows además abre el navegador)
  r = await fetch(`${urlPuerta}/zamorapp/abrir-web`, { method: "POST", headers: { Origin: origenVentana } });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.url, "https://zamorapp-ocupacional.vercel.app");
  assert.equal(j.abierto, process.platform === "win32");
});

// main.rs (vigilar_nube, sincronizar) le habla a la puerta con HTTP crudo por TcpStream y lee hasta que la
// conexión se cierra: la puerta debe responder 200 y cerrar sola (Connection: close), o el programa se queda esperando.
test("el programa consulta /zamorapp/estado con HTTP crudo (como main.rs) y la puerta cierra la conexión", { skip: omitir }, async () => {
  const net = await import("node:net");
  const { port } = puerta.address();
  const respuesta = await new Promise((ok, falla) => {
    const c = net.connect(port, "127.0.0.1");
    let texto = "";
    const t = setTimeout(() => { c.destroy(); falla(new Error("la puerta no cerró la conexión en 5 s (el programa se quedaría esperando)")); }, 5000);
    c.on("connect", () => c.write(`GET /zamorapp/estado HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nX-Zamorapp-Control: ${CONTROL}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`));
    c.on("data", (d) => { texto += d; });
    c.on("end", () => { clearTimeout(t); ok(texto); });
    c.on("error", (e) => { clearTimeout(t); falla(e); });
  });
  assert.ok(respuesta.startsWith("HTTP/1.1 200"), respuesta.slice(0, 80));
  const [cabecera, cuerpoTexto] = respuesta.split("\r\n\r\n");
  assert.match(cabecera.toLowerCase(), /content-length: \d+/, "sin Content-Length el cuerpo llega «chunked» y el programa no lo entiende");
  const cuerpo = JSON.parse(cuerpoTexto);
  assert.equal(typeof cuerpo.actualizar, "boolean");
  assert.equal(cuerpo.buscarActualizacion, false);
});

test("una RLS que niega una escritura (también 42501) NO se confunde con «hay que actualizar»", { skip: omitir }, async () => {
  nube.estado.rlsNiega = true;
  try {
    // (miembros no sincroniza: la escritura va a la nube, que aquí la niega por RLS)
    const r = await pedir("/rest/v1/miembros?id=eq.00000000-0000-0000-0000-0000000000c1", { metodo: "PATCH", token: tokenAdmin, cuerpo: { rol: "x" } });
    assert.equal(r.status, 403);
    assert.equal(r.json.code, "42501");
    assert.match(r.json.message, /^new row violates row-level security policy/);
    assert.doesNotMatch(r.json.message, /necesita actualizarse/);
    const e = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
    assert.equal(e.json.actualizar, false);
    assert.equal(e.json.incompatible, null);
  } finally {
    nube.estado.rlsNiega = false;
  }
});

// ─── Fase B: adjuntos en la PC (carpeta local + cola de subida) ───
const ORG = "10000000-0000-0000-0000-000000000001";
const RUTA_A = `${ORG}/30000000-0000-0000-0000-00000000000a/examen-prueba.pdf`;
const RUTA_B = `${ORG}/30000000-0000-0000-0000-00000000000b/de-otra-empresa.pdf`;
const PDF = "%PDF-1.4\nprueba de adjunto local\n%%EOF\n";
// Como lo manda supabase-js desde el navegador (File → FormData)
function formulario(texto, tipo = "application/pdf") {
  const f = new FormData();
  f.append("cacheControl", "3600");
  f.append("", new Blob([texto], { type: tipo }), "archivo");
  return f;
}
// status y json; los assert de status llevan el json como mensaje para que el CI muestre la causa
async function subirArchivo(ruta, { token, tipo, metodo = "POST", upsert = false } = {}) {
  const r = await fetch(`${urlPuerta}/storage/v1/object/adjuntos/${ruta}`, {
    method: metodo, headers: { Authorization: `Bearer ${token}`, "x-upsert": String(upsert) }, body: formulario(PDF, tipo),
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}
const conEstado = (r, esperado) => assert.equal(r.status, esperado, JSON.stringify(r.json));
async function enLaCola(ruta) {
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  try { return (await c.query("select estado, intentos, motivo, autor from local.adjuntos_cola where ruta = $1", [ruta])).rows[0] || null; } finally { await c.end(); }
}
async function enLaCopiaDB(sql, params) {
  const c = new pg.Client({ connectionString: motor.url() });
  await c.connect();
  try { await c.query("set session_replication_role = replica"); return await c.query(sql, params); } finally { await c.end(); }
}
async function enLaNubeDB(sql, params) {
  const c = new pg.Client({ connectionString: NUBE_DB });
  await c.connect();
  try { return await c.query(sql, params); } finally { await c.end(); }
}

test("adjuntos: con internet se guardan en la PC, se ven desde ella y suben solos a la nube", { skip: omitir }, async () => {
  nube.estado.caida = false;
  await nubeObj.comprobar();
  const e = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } });
  tokenMed = e.json.access_token;
  // Copia atrasada (así falló el CI con PostgREST real): en la PC el médico aún figura inactivo, en la nube ya no.
  // Con internet decide la nube: la subida pasa igual.
  await enLaCopiaDB("update public.miembros set activo = false where usuario_id = $1", ["00000000-0000-0000-0000-0000000000a2"]);
  let s;
  try { s = await subirArchivo(RUTA_A, { token: tokenMed }); } finally {
    await enLaCopiaDB("update public.miembros set activo = true where usuario_id = $1", ["00000000-0000-0000-0000-0000000000a2"]);
  }
  assert.equal(s.status, 200, JSON.stringify(s.json));
  assert.equal(s.json.Key, `adjuntos/${RUTA_A}`);
  assert.equal(fs.readFileSync(path.join(datos, "adjuntos", "adjuntos", ...RUTA_A.split("/")), "utf8"), PDF);
  // Repetir sin upsert: ya existe
  conEstado(await subirArchivo(RUTA_A, { token: tokenMed }), 409);
  // Recién subido (la fila aún no existe): quien lo subió ya lo puede firmar y ver desde la PC
  const f = await pedir(`/storage/v1/object/sign/adjuntos/${RUTA_A}`, { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600 } });
  assert.equal(f.status, 200, JSON.stringify(f.json));
  assert.match(f.json.signedURL, /^\/object\/sign\/adjuntos\/.+\?token=[\w-]+\.[\w-]+$/);
  const ver = await fetch(encodeURI(`${urlPuerta}/storage/v1${f.json.signedURL}`)); // sin sesión, como un <img>
  assert.equal(ver.status, 200);
  assert.equal(ver.headers.get("content-type"), "application/pdf");
  assert.equal(await ver.text(), PDF);
  // Cesar cambia la fecha de Windows (por el SAME): la URL firmada sigue valiendo su hora, ni más ni menos
  const fechaReal = Date.now;
  Date.now = () => fechaReal() - 400 * 864e5;
  try { assert.equal((await fetch(encodeURI(`${urlPuerta}/storage/v1${f.json.signedURL}`))).status, 200); } finally { Date.now = fechaReal; }
  // Firma alterada o de otra ruta: no
  const otra = f.json.signedURL.replace("examen-prueba", "otro");
  assert.equal((await fetch(encodeURI(`${urlPuerta}/storage/v1${otra}`))).status, 400);
  // Sube a la nube con la sesión del autor
  assert.equal((await enLaCola(RUTA_A)).estado, "pendiente");
  const r = await puerta.adjuntos.subir();
  assert.equal(r.subidos, 1);
  assert.equal((await enLaCola(RUTA_A)).estado, "subido");
  const enNube = nube.estado.archivos.get(`adjuntos/${RUTA_A}`);
  assert.equal(enNube.cuerpo, PDF);
  assert.equal(enNube.uid, "00000000-0000-0000-0000-0000000000a2");
  // Un corte por tiempo después de que el archivo llegó: el reintento recibe 409 y cuenta como subido (sin upsert)
  await enLaCopiaDB("update local.adjuntos_cola set estado = 'pendiente' where ruta = $1", [RUTA_A]);
  assert.equal((await puerta.adjuntos.subir()).subidos, 1);
  assert.equal((await enLaCola(RUTA_A)).estado, "subido");
  // Lo que ya está en la nube no se reemplaza desde la PC (el bucket no tiene UPDATE)
  conEstado(await subirArchivo(RUTA_A, { token: tokenMed, upsert: true }), 409);
  const est = await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } });
  assert.deepEqual(est.json.adjuntos, { pendientes: 0, rechazados: 0 });
});

test("adjuntos: solo PDF, JPG o PNG que coincidan con su nombre, y solo en la organización de quien sube", { skip: omitir }, async () => {
  conEstado(await subirArchivo(`${ORG}/30000000-0000-0000-0000-00000000000a/x.pdf`, { token: tokenMed, tipo: "text/html" }), 415);
  conEstado(await subirArchivo(`${ORG}/30000000-0000-0000-0000-00000000000a/x.html`, { token: tokenMed, tipo: "application/pdf" }), 415);
  // Dice ser PDF pero no lo es (bytes iniciales)
  const falso = new FormData();
  falso.append("", new Blob(["<html>no soy un PDF</html>"], { type: "application/pdf" }), "archivo");
  const rf = await fetch(`${urlPuerta}/storage/v1/object/adjuntos/${ORG}/30000000-0000-0000-0000-00000000000a/falso.pdf`, { method: "POST", headers: { Authorization: `Bearer ${tokenMed}` }, body: falso });
  assert.equal(rf.status, 415, await rf.text());
  conEstado(await subirArchivo(`20000000-0000-0000-0000-000000000099/t/x.pdf`, { token: tokenMed }), 403);
  conEstado(await subirArchivo(`${ORG}/../../escape.pdf`, { token: tokenMed }), 400);
  conEstado(await subirArchivo(`${ORG}/%2e%2e/escape.pdf`, { token: tokenMed }), 400);
  assert.ok(!fs.existsSync(path.join(datos, "escape.pdf")) && !fs.existsSync(path.join(datos, "adjuntos", "escape.pdf")));
});

test("adjuntos: sin internet se ven los archivos de la PC (con las reglas de la fila); bajados una vez, se ven sin internet", { skip: omitir }, async () => {
  // Dos filas en la nube: una de la empresa A (la ve medA) y otra de B (no la ve); el archivo de B solo está en la nube
  for (const [ruta, trab] of [[RUTA_A, "30000000-0000-0000-0000-00000000000a"], [RUTA_B, "30000000-0000-0000-0000-00000000000b"]]) {
    await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, nombre, ruta, tipo_mime, tamano) values ($1, $2, 'x.pdf', $3, 'application/pdf', 40) on conflict (ruta) do nothing`, [ORG, trab, ruta]);
  }
  nube.estado.archivos.set(`adjuntos/${RUTA_B}`, { cuerpo: PDF, tipo: "application/pdf" });
  const RUTA_A2 = `${ORG}/30000000-0000-0000-0000-00000000000a/solo-en-la-nube.pdf`;
  await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, nombre, ruta, tipo_mime, tamano) values ($1, $2, 'y.pdf', $3, 'application/pdf', 40) on conflict (ruta) do nothing`, [ORG, "30000000-0000-0000-0000-00000000000a", RUTA_A2]);
  nube.estado.archivos.set(`adjuntos/${RUTA_A2}`, { cuerpo: PDF, tipo: "application/pdf" });
  await replicaObj.ciclo();
  // Con internet: el que solo está en la nube se baja una vez por la URL firmada de la PC y queda guardado
  const lote = await pedir("/storage/v1/object/sign/adjuntos", { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600, paths: [RUTA_A, RUTA_A2] } });
  assert.equal(lote.status, 200, JSON.stringify(lote.json));
  assert.equal(lote.json.length, 2);
  assert.equal((await fetch(encodeURI(`${urlPuerta}/storage/v1${lote.json[1].signedURL}`))).status, 200);
  assert.ok(fs.existsSync(path.join(datos, "adjuntos", "adjuntos", ...RUTA_A2.split("/"))));

  // try/finally: si algo falla sin internet, la nube vuelve igual y la falla no arrastra a las pruebas que siguen
  const rutaNuevo = `${ORG}/30000000-0000-0000-0000-00000000000a/nuevo.pdf`;
  try {
    nube.estado.caida = true;
    await nubeObj.comprobar();
    const a = await pedir(`/storage/v1/object/sign/adjuntos/${RUTA_A2}`, { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600 } });
    assert.equal(a.status, 200, JSON.stringify(a.json));
    assert.equal(await (await fetch(encodeURI(`${urlPuerta}/storage/v1${a.json.signedURL}`))).text(), PDF);
    const conSesion = await fetch(`${urlPuerta}/storage/v1/object/authenticated/adjuntos/${RUTA_A}`, { headers: { Authorization: `Bearer ${tokenMed}` } });
    assert.equal(conSesion.status, 200, await conSesion.clone().text());
    // La fila de la empresa B no es suya (RLS de la copia): ni firma ni descarga
    const b = await pedir(`/storage/v1/object/sign/adjuntos/${RUTA_B}`, { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600 } });
    assert.equal(b.status, 400, JSON.stringify(b.json));
    const bl = await pedir("/storage/v1/object/sign/adjuntos", { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600, paths: [RUTA_B] } });
    assert.equal(bl.json[0].signedURL, null);
    // Sin sesión no se firma nada
    assert.equal((await pedir(`/storage/v1/object/sign/adjuntos/${RUTA_A}`, { metodo: "POST", cuerpo: { expiresIn: 600 } })).status, 401);
    // Archivos nuevos sin internet: esperan a que vuelva (la fila de clinico.adjuntos aún no se guarda en la PC)
    // Fase A cableada (hallazgo de «un día de Cesar»): un archivo nuevo sin internet se guarda en la PC y espera en la cola
    const nuevo = await subirArchivo(rutaNuevo, { token: tokenMed });
    assert.equal(nuevo.status, 200, JSON.stringify(nuevo.json));
    assert.ok(fs.existsSync(path.join(datos, "adjuntos", "adjuntos", ...rutaNuevo.split("/"))));
    assert.equal((await enLaCola(rutaNuevo)).estado, "pendiente");
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
    await puerta.adjuntos.subir(); // el archivo guardado sin internet sube ahora y no estorba a la prueba siguiente
    assert.equal((await enLaCola(rutaNuevo)).estado, "subido");
    await nubeObj.comprobar();
  }
});

test("adjuntos: si la nube rechaza un archivo, se reintenta y a los 5 intentos queda «rechazado» sin borrarse de la PC", { skip: omitir }, async () => {
  const ruta = `${ORG}/30000000-0000-0000-0000-00000000000a/rechazado.pdf`;
  conEstado(await subirArchivo(ruta, { token: tokenMed }), 200);
  nube.estado.storageRechaza = 5;
  for (let i = 0; i < 5; i++) await puerta.adjuntos.subir();
  const c = await enLaCola(ruta);
  assert.equal(c.estado, "rechazado");
  assert.equal(c.intentos, 5);
  assert.match(c.motivo, /mime type/);
  assert.ok(fs.existsSync(path.join(datos, "adjuntos", "adjuntos", ...ruta.split("/"))));
  assert.equal((await pedir("/zamorapp/estado", { cabeceras: { "X-Zamorapp-Control": CONTROL } })).json.adjuntos.rechazados, 1);
  // Reemplazarlo (upsert) lo vuelve a poner en cola
  conEstado(await subirArchivo(ruta, { token: tokenMed, upsert: true }), 200);
  assert.equal((await enLaCola(ruta)).estado, "pendiente");
  await puerta.adjuntos.subir();
  assert.equal((await enLaCola(ruta)).estado, "subido");
});

test("fase C.2: los adjuntos van en el respaldo (paquete tar cifrado en Drive), no se repiten si nada cambió y vuelven al restaurar", { skip: omitir || !postgrestReal, timeout: 180_000 }, async () => {
  nube.estado.caida = false; await nubeObj.comprobar();
  const externa = fs.mkdtempSync(path.join(os.tmpdir(), "drive2-"));
  assert.equal((await pedir("/zamorapp/respaldo/configurar", { metodo: "POST", token: tokenAdmin, cuerpo: { carpeta: externa, clave: "clave-de-respaldo", confirmacion: "clave-de-respaldo" } })).status, 200);
  const local = path.join(datos, "adjuntos", "adjuntos", ...RUTA_A.split("/"));
  assert.equal(fs.readFileSync(local, "utf8"), PDF, "el adjunto de la prueba anterior sigue en la PC");
  let r = await fetch(`${urlPuerta}/zamorapp/respaldar`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } });
  let j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.ok(j.adjuntos?.archivos >= 1 && j.adjuntos.nuevo && j.adjuntos.archivo.endsWith(".adjuntos.tar") && fs.existsSync(j.adjuntos.archivo), JSON.stringify(j.adjuntos));
  assert.ok(j.adjuntos.externo?.endsWith(".adjuntos.zamorapp") && fs.existsSync(j.adjuntos.externo));
  assert.equal(j.probada.ok, true); assert.match(j.probada.detalle, /adjuntos/);
  assert.ok(!fs.readFileSync(j.adjuntos.externo).includes("prueba de adjunto"), "el paquete externo va cifrado");
  // Es tar estándar: el nombre del archivo aparece en la cabecera del paquete local
  assert.ok(fs.readFileSync(j.adjuntos.archivo).includes("examen-prueba.pdf"));
  // Sin cambios, el segundo respaldo no arma otro paquete ni otra copia externa
  r = await fetch(`${urlPuerta}/zamorapp/respaldar`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } });
  const j2 = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j2));
  assert.equal(j2.adjuntos.nuevo, false); assert.equal(j2.adjuntos.externo, j.adjuntos.externo);
  assert.equal(fs.readdirSync(externa).filter((f) => f.endsWith(".adjuntos.zamorapp")).length, 1);
  assert.ok(!(await pedir("/zamorapp/respaldo", { token: tokenAdmin })).json.copias.some((c) => c.archivo.endsWith(".adjuntos.zamorapp")), "la lista de copias muestra solo las de la base");
  // Se pierde el archivo de la PC; restaurar la copia externa lo trae de vuelta junto con la base
  fs.rmSync(local);
  const pr = await pedir("/zamorapp/restaurar", { metodo: "POST", token: tokenAdmin, cuerpo: { archivo: j2.externo, clave: "clave-de-respaldo" } });
  assert.equal(pr.status, 200, JSON.stringify(pr.json));
  assert.ok(estado.d.restaurar?.adjuntos && fs.existsSync(estado.d.restaurar.adjuntos));
  assert.equal(estado.d.restaurar.origenAdjuntos, j.adjuntos.externo);
  assert.equal(await motor.aplicarRestauracion(), true);
  await postgrestLocalListo();
  assert.equal(fs.readFileSync(local, "utf8"), PDF, "el adjunto volvió");
  assert.equal(fs.existsSync(path.join(respaldoObj.carpetaLocal, "restaurar.adjuntos.tar")), false);
  await replicaObj.ciclo();
  // Analizar: en Drive quedan 2 paquetes de adjuntos y en la PC 1 (cada uno trae todo); las copias de la base siguen aparte.
  // Paquetes «viejos» de días anteriores (los nombres van por fecha) y un adjunto nuevo que obliga a armar otro paquete
  for (const d of ["20260101-0900", "20260102-0900", "20260103-0900"]) {
    fs.writeFileSync(path.join(externa, `zamorapp-${d}.adjuntos.zamorapp`), "viejo");
    fs.writeFileSync(path.join(externa, `zamorapp-${d}.zamorapp`), "viejo");
    fs.writeFileSync(path.join(respaldoObj.carpetaLocal, `zamorapp-${d}.adjuntos.tar`), "viejo");
  }
  const adjDir = path.join(datos, "adjuntos", "adjuntos", ORG, "30000000-0000-0000-0000-00000000000a");
  fs.writeFileSync(path.join(adjDir, "extra-1.pdf"), PDF);
  const basesAntes = fs.readdirSync(externa).filter((f) => f.endsWith(".zamorapp") && !f.endsWith(".adjuntos.zamorapp")).length;
  await new Promise((ok) => setTimeout(ok, 1100)); // otro segundo: el nombre de la copia no choca con el del respaldo anterior
  const rr = await fetch(`${urlPuerta}/zamorapp/respaldar`, { method: "POST", headers: { "X-Zamorapp-Control": CONTROL } });
  const jj = await rr.json();
  assert.equal(rr.status, 200, JSON.stringify(jj));
  assert.equal(jj.adjuntos.nuevo, true);
  assert.equal(fs.readdirSync(externa).filter((f) => f.endsWith(".adjuntos.zamorapp")).length, 2, fs.readdirSync(externa).join(", "));
  assert.equal(fs.readdirSync(respaldoObj.carpetaLocal).filter((f) => f.endsWith(".adjuntos.tar")).length, 1);
  // Las copias de la base no se tocan (30 en Drive): este respaldo suma la suya (el nombre lleva los segundos) y las viejas siguen
  assert.equal(fs.readdirSync(externa).filter((f) => f.endsWith(".zamorapp") && !f.endsWith(".adjuntos.zamorapp")).length, basesAntes + 1, "las copias de la base no se tocan (30 en Drive)");
  for (const d of ["20260101-0900", "20260102-0900", "20260103-0900"]) assert.ok(fs.existsSync(path.join(externa, `zamorapp-${d}.zamorapp`)), `sigue la copia de la base del ${d}`);
  for (const f of fs.readdirSync(externa)) if (f.startsWith("zamorapp-202601")) fs.rmSync(path.join(externa, f)); // las de mentira
  // Analizar: si el paquete de adjuntos más nuevo no abre, se restaura la base igual con el paquete anterior que sí abra
  const buenos = fs.readdirSync(externa).filter((f) => f.endsWith(".adjuntos.zamorapp")).sort();
  const roto = path.join(externa, "zamorapp-29991231-2359.adjuntos.zamorapp");
  fs.writeFileSync(roto, Buffer.concat([fs.readFileSync(path.join(externa, buenos[buenos.length - 1])).subarray(0, 200), crypto.randomBytes(300)]));
  const bases = fs.readdirSync(externa).filter((f) => f.endsWith(".zamorapp") && !f.endsWith(".adjuntos.zamorapp")).sort();
  const pr2 = await pedir("/zamorapp/restaurar", { metodo: "POST", token: tokenAdmin, cuerpo: { archivo: path.join(externa, bases[bases.length - 1]), clave: "clave-de-respaldo" } });
  assert.equal(pr2.status, 200, JSON.stringify(pr2.json));
  assert.equal(pr2.json.adjuntos, true); assert.match(pr2.json.aviso, /más nuevo no abrió/);
  assert.equal(path.basename(estado.d.restaurar.origenAdjuntos), buenos[buenos.length - 1]);
  assert.equal((await pedir("/zamorapp/respaldo", { token: tokenAdmin })).json.restauracionPendiente.aviso, pr2.json.aviso);
  // Y si ninguno abre (otra clave): solo la base, con aviso
  for (const f of buenos) fs.rmSync(path.join(externa, f));
  const pr3 = await pedir("/zamorapp/restaurar", { metodo: "POST", token: tokenAdmin, cuerpo: { archivo: path.join(externa, bases[bases.length - 1]), clave: "clave-de-respaldo" } });
  assert.equal(pr3.status, 200, JSON.stringify(pr3.json));
  assert.equal(pr3.json.adjuntos, false); assert.match(pr3.json.aviso, /solo la base/);
  assert.equal((await pedir("/zamorapp/restaurar/cancelar", { metodo: "POST", token: tokenAdmin })).json.cancelada, true);
  fs.rmSync(externa, { recursive: true, force: true });
});

test("adjuntos: la sincronía baja de a poco los archivos que la PC aún no tiene (tope por ciclo, reintentos, sin pisar)", { skip: omitir }, async () => {
  const ADMIN = "00000000-0000-0000-0000-0000000000a1";
  const T = "30000000-0000-0000-0000-00000000000a";
  const rutas = ["bajar-1.pdf", "bajar-2.pdf", "bajar-3.pdf", "no-esta-en-la-nube.pdf", "ya-en-la-pc.pdf", "otro-tamano.pdf"].map((n) => `${ORG}/${T}/${n}`);
  for (const [i, ruta] of rutas.entries()) {
    // creado_en en el futuro: van primero en la cola de bajada (la más nueva primero)
    await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, nombre, ruta, tipo_mime, tamano, creado_en) values ($1, $2, 'b.pdf', $3, 'application/pdf', $5, now() + make_interval(days => 10 - $4::int)) on conflict (ruta) do nothing`, [ORG, T, ruta, i, i === 5 ? 999 : Buffer.byteLength(PDF)]);
    if (i !== 3) nube.estado.archivos.set(`adjuntos/${ruta}`, { cuerpo: PDF, tipo: "application/pdf" });
  }
  const enPc = (ruta) => path.join(datos, "adjuntos", "adjuntos", ...ruta.split("/"));
  fs.mkdirSync(path.dirname(enPc(rutas[4])), { recursive: true });
  fs.writeFileSync(enPc(rutas[4]), "version de la PC");
  await replicaObj.enCurso;
  await replicaObj.ciclo();
  let r = await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 2 });
  assert.equal(r.bajados, 2);
  assert.ok(r.faltan >= 2, JSON.stringify(r));
  assert.ok(fs.existsSync(enPc(rutas[0])) && fs.existsSync(enPc(rutas[1])) && !fs.existsSync(enPc(rutas[2])));
  r = await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 2 });
  assert.ok(fs.existsSync(enPc(rutas[2])), JSON.stringify(r));
  // El que no está en la nube se reintenta hasta 5 veces y luego se deja; nada se borra ni se pisa
  for (let i = 0; i < 6; i++) await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 50 });
  assert.ok(!fs.existsSync(enPc(rutas[3])));
  assert.equal(fs.readFileSync(enPc(rutas[4]), "utf8"), "version de la PC");
  assert.equal(fs.readFileSync(enPc(rutas[0]), "utf8"), PDF);
  // Si no pesa lo que dice la fila, no se guarda ni se reintenta
  assert.ok(!fs.existsSync(enPc(rutas[5])));
  // Lo subido desde esta PC ya está en su disco: no se vuelve a bajar (no gasta salida del plan)
  const bajadoAntes = estado.d.adjuntosBajada.bytes;
  const propia = `${ORG}/${T}/subido-desde-la-pc.pdf`;
  conEstado(await subirArchivo(propia, { token: tokenMed }), 200);
  await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, nombre, ruta, tipo_mime, tamano, creado_en) values ($1, $2, 'p.pdf', $3, 'application/pdf', $4, now() + interval '30 days') on conflict (ruta) do nothing`, [ORG, T, propia, Buffer.byteLength(PDF)]);
  await replicaObj.ciclo();
  await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 50 });
  assert.equal(estado.d.adjuntosBajada.bytes, bajadoAntes, "lo subido desde la PC no se bajó otra vez");
  // Tope diario: con lo de hoy ya gastado, la bajada en segundo plano espera a mañana
  const nueva = `${ORG}/${T}/manana.pdf`;
  await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, nombre, ruta, tipo_mime, tamano, creado_en) values ($1, $2, 'm.pdf', $3, 'application/pdf', $4, now() + interval '40 days') on conflict (ruta) do nothing`, [ORG, T, nueva, Buffer.byteLength(PDF)]);
  nube.estado.archivos.set(`adjuntos/${nueva}`, { cuerpo: PDF, tipo: "application/pdf" });
  await replicaObj.ciclo();
  r = await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 50, maxDia: bajadoAntes });
  assert.ok(!fs.existsSync(enPc(nueva)) && r.faltan >= 1, JSON.stringify(r));
  r = await puerta.adjuntos.bajarPendientes(ADMIN, { maxArchivos: 50 });
  assert.ok(fs.existsSync(enPc(nueva)), JSON.stringify(r));
  // Sin sesión de la sincronía o sin internet no hace nada
  assert.deepEqual(await puerta.adjuntos.bajarPendientes(null), { bajados: 0, faltan: 0 });
});

// 30/10/2026 (pedido de Cesar): los resultados de laboratorio se trabajan igual sin internet. Con la nube apagada: abrir la
// consulta con sus valores, el catálogo con sus rangos (semáforo), el PDF del laboratorio, registrar la lectura y la
// campana de «resultados por recibir». Al volver la conexión todo sube y la campana no queda repetida.
test("sin internet: resultados de laboratorio completos (consulta, rangos, PDF, lectura y campana) y suben al volver", { skip: omitir, timeout: 60_000 }, async () => {
  const MED = "00000000-0000-0000-0000-0000000000a2", T = "30000000-0000-0000-0000-00000000000a";
  const CONS = "4f000000-0000-0000-0000-0000000000a1", ITEM = "4f000000-0000-0000-0000-0000000000b1";
  const RUTA_LAB = `${ORG}/${T}/laboratorio-santa-ana.pdf`;
  const ENLACE = `/atencion/${CONS}?paso=paraclinicos`;
  nube.estado.caida = false; await nubeObj.comprobar();
  tokenMed = (await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } })).json.access_token;
  await enLaNubeDB(`insert into public.lista_items (id, lista, org_id, nombre, grupo, datos) values ($1, 'paraclinico', $2, 'Glicemia 30-oct', 'Química',
    '{"tipo":"numero","unidad":"mg/dL","rango_min":70,"rango_max":99,"fuente":"ADA 2025"}') on conflict (id) do nothing`, [ITEM, ORG]);
  await enLaNubeDB(`insert into clinico.consultas (id, org_id, empresa_id, trabajador_id, estado, fecha, medico_id, paraclinicos)
    values ($1, $2, '20000000-0000-0000-0000-00000000000a', $3, 'cerrada', public.hoy_caracas() - 5, $4, $5) on conflict (id) do nothing`,
    [CONS, ORG, T, MED, JSON.stringify([{ id: ITEM, nombre: "Glicemia 30-oct", resultado: "120" }, { id: "hb", nombre: "Hemoglobina", resultado: "" }])]);
  await enLaNubeDB(`insert into clinico.adjuntos (org_id, trabajador_id, consulta_id, nombre, ruta, tipo_mime, tamano) values ($1, $2, $3, 'lab.pdf', $4, 'application/pdf', $5) on conflict (ruta) do nothing`,
    [ORG, T, CONS, RUTA_LAB, Buffer.byteLength(PDF)]);
  nube.estado.archivos.set(`adjuntos/${RUTA_LAB}`, { cuerpo: PDF, tipo: "application/pdf" });
  // Un aviso de la nube con el mismo título (de otra consulta), ya en la PC: no se toca al borrar los de la PC
  await enLaNubeDB(`insert into public.notificaciones (id, org_id, usuario_id, titulo, texto, enlace) values ('4f000000-0000-0000-0000-0000000000e1', $1, $2,
    'Resultados por recibir', 'de la nube', '/atencion/otra?paso=paraclinicos') on conflict (id) do nothing`, [ORG, MED]);
  await replicaObj.enCurso;
  await replicaObj.ciclo();
  await puerta.adjuntos.bajarPendientes("00000000-0000-0000-0000-0000000000a1", { maxArchivos: 50, maxDia: 1e9 }); // la sincronía baja el PDF
  const avisosEnNube = async () => (await enLaNubeDB("select count(*)::int n from public.notificaciones where usuario_id = $1 and enlace = $2", [MED, ENLACE])).rows[0].n;
  const avisosEnPc = async () => (await enLaCopiaDB("select count(*)::int n from public.notificaciones where usuario_id = $1 and enlace = $2", [MED, ENLACE])).rows[0].n;
  try {
    nube.estado.caida = true; await nubeObj.comprobar();
    assert.equal(nubeObj.enLinea, false);
    // La consulta con sus valores y el catálogo con su rango: el semáforo se pinta igual
    const c = await pedir(`/rest/v1/consultas?select=id,paraclinicos&id=eq.${CONS}`, { token: tokenMed });
    conEstado(c, 200);
    assert.equal(c.json[0].paraclinicos[0].resultado, "120");
    const li = await pedir(`/rest/v1/lista_items?select=id,datos&id=eq.${ITEM}`, { token: tokenMed });
    conEstado(li, 200);
    assert.deepEqual([li.json[0].datos.rango_min, li.json[0].datos.rango_max, li.json[0].datos.fuente], [70, 99, "ADA 2025"]);
    // El PDF del laboratorio se abre desde la PC
    const f = await pedir(`/storage/v1/object/sign/adjuntos/${RUTA_LAB}`, { metodo: "POST", token: tokenMed, cuerpo: { expiresIn: 600 } });
    conEstado(f, 200);
    assert.equal(await (await fetch(encodeURI(`${urlPuerta}/storage/v1${f.json.signedURL}`))).text(), PDF);
    // Registrar la lectura: se valida en la copia y queda para subir
    const lec = await pedir("/rest/v1/rpc/registrar_lectura_laboratorio", { metodo: "POST", token: tokenMed, cuerpo: {
      p_consulta: CONS, p_adjunto: null, p_cedula_leida: "V-1", p_cedula_coincide: true, p_cedula_ignorada: false, p_examenes: 2 } });
    assert.ok([200, 204].includes(lec.status), JSON.stringify(lec.json));
    // La campana: el aviso sale en la PC al momento; abrir Inicio otra vez no lo repite ni anota otra constancia
    for (let i = 0; i < 2; i++) {
      const rr = await pedir("/rest/v1/rpc/recordar_resultados", { metodo: "POST", token: tokenMed, cuerpo: {} });
      assert.equal(rr.status, 200, JSON.stringify(rr.json));
    }
    assert.equal(await avisosEnPc(), 1, "el aviso está en la campana de la PC");
    const ks = await enLocal("select rpc, autor, args from local.constancias order by creado");
    assert.deepEqual(ks.map((k) => k.rpc), ["registrar_lectura_laboratorio", "recordar_resultados"]);
    assert.equal(ks[1].autor, MED);
    assert.equal(ks[1].args.locales.length, 1);
  } finally {
    nube.estado.caida = false; await nubeObj.comprobar();
  }
  // Vuelve internet: suben la lectura y la campana; la nube hace su aviso y el de la PC se borra (no queda repetido)
  await bandejaObj.subir();
  assert.equal((await enLocal("select count(*)::int n from local.constancias"))[0].n, 0, "subieron las dos");
  assert.equal((await enLaNubeDB("select count(*)::int n from public.bitacora where registro_id = $1 and tabla = 'clinico.lectura_laboratorio' and (despues ->> 'registrada_sin_internet')::boolean", [CONS])).rows[0].n, 1);
  assert.equal(await avisosEnNube(), 1, "la nube hizo su aviso");
  await replicaObj.ciclo();
  assert.equal(await avisosEnPc(), 1, "en la PC queda uno solo: el de la nube");
  assert.equal((await enLaCopiaDB("select count(*)::int n from public.notificaciones where id = '4f000000-0000-0000-0000-0000000000e1'")).rows[0].n, 1, "el aviso que bajó de la nube sigue");
});

// 30/10/2026 (pedido de Cesar): post vacacional sin internet. El aviso suena en la PC al momento y, al volver
// internet, queda uno solo (el de la nube).
const dia = (hoy, n) => { const [a, m, d] = hoy.split("-").map(Number); const f = new Date(Date.UTC(a, m - 1, d + n)); return `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, "0")}-${String(f.getUTCDate()).padStart(2, "0")}`; };
const avisosPv = async (q, uid) => (await q("select count(*)::int n from public.notificaciones where usuario_id = $1 and titulo like 'Post vacacional%'", [uid])).rows[0].n;

test("sin internet: suena el post vacacional en la PC; al volver queda uno solo", { skip: omitir, timeout: 60_000 }, async () => {
  const MED = "00000000-0000-0000-0000-0000000000a2", T = "30000000-0000-0000-0000-00000000000a", V = "4f000000-0000-0000-0000-0000000000f1";
  nube.estado.caida = false; await nubeObj.comprobar();
  tokenMed = (await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email: "meda@x", password: "clave-med" } })).json.access_token;
  const hoy = (await enLaNubeDB("select public.hoy_caracas()::text h")).rows[0].h;
  await enLaNubeDB("insert into public.vacaciones (id, trabajador_id, desde, regreso) values ($1, $2, $3, $4) on conflict (id) do nothing", [V, T, dia(hoy, -15), dia(hoy, 1)]);
  await replicaObj.enCurso;
  await replicaObj.ciclo();
  try {
    nube.estado.caida = true; await nubeObj.comprobar();
    for (let i = 0; i < 2; i++) {
      const r = await pedir("/rest/v1/rpc/recordar_post_vacacional", { metodo: "POST", token: tokenMed, cuerpo: {} });
      assert.equal(r.status, 200, JSON.stringify(r.json));
    }
    assert.equal(await avisosPv(enLaCopiaDB, MED), 1, "el aviso suena en la PC sin internet, una vez");
    const ks = await enLocal("select args from local.constancias where rpc = 'recordar_post_vacacional'");
    assert.equal(ks.length, 1);
    assert.equal(ks[0].args.locales.length, 1);
  } finally {
    nube.estado.caida = false; await nubeObj.comprobar();
  }
  await bandejaObj.subir();
  assert.equal(await avisosPv(enLaNubeDB, MED), 1, "la nube hizo su aviso");
  await replicaObj.ciclo();
  assert.equal(await avisosPv(enLaCopiaDB, MED), 1, "en la PC queda uno solo: el de la nube");
  await enLaNubeDB("delete from public.vacaciones where id = $1", [V]);
});

test("sin internet: las vacaciones se anotan en la PC (la empresa sale del trabajador) y suben al volver", { skip: omitir || !postgrestReal, timeout: 60_000 }, async () => {
  const T = "30000000-0000-0000-0000-00000000000a";
  nube.estado.caida = false; await nubeObj.comprobar();
  const hoy = (await enLaNubeDB("select public.hoy_caracas()::text h")).rows[0].h;
  let id;
  try {
    nube.estado.caida = true; await nubeObj.comprobar();
    const v = await pedir("/rest/v1/vacaciones?select=id,empresa_id", { metodo: "POST", token: tokenMed, cuerpo: { trabajador_id: T, desde: dia(hoy, -20), regreso: dia(hoy, -5) }, cabeceras: { Prefer: "return=representation" } });
    assert.equal(v.status, 201, JSON.stringify(v.json));
    id = v.json[0].id;
    assert.equal(v.json[0].empresa_id, "20000000-0000-0000-0000-00000000000a");
  } finally {
    nube.estado.caida = false; await nubeObj.comprobar();
  }
  await bandejaObj.subir();
  assert.equal((await enLaNubeDB("select count(*)::int n from public.vacaciones where id = $1", [id])).rows[0].n, 1, "la vacación subió");
  await enLaNubeDB("delete from public.vacaciones where id = $1", [id]);
});

test("si PostgREST se cae, se vuelve a lanzar solo (también si cae al arrancar)", { skip: omitir }, async () => {
  const marca = path.join(datos, "caer-postgrest");
  if (!postgrestReal) fs.writeFileSync(marca, "2"); // los dos próximos arranques del simulador se caen con código 3
  process.env.SIMULAR_CAIDA_POSTGREST = marca;
  try {
    motor.hijos.find((h) => h.spawnargs.some((a) => /postgrest/.test(a)))?.kill();
    await new Promise((r) => setTimeout(r, 500));
    await motor.relanzando;
    assert.ok(!fs.existsSync(marca), "pasó por las dos caídas");
    const r = await pedir("/rest/v1/trabajadores?select=id,empresa_id", { token: tokenAdmin });
    assert.equal(r.status, 200);
  } finally {
    delete process.env.SIMULAR_CAIDA_POSTGREST;
  }
});

test("candados reales: el titular autoriza, revoca y consulta el permiso de Enfermería con una sesión compartida", { skip: omitir, timeout: 90000 }, async () => {
  const uid = "00000000-0000-0000-0000-0000000000a5";
  const [destino] = await enBase(NUBE_DB, "select id, org_id, revision_candados from public.miembros where usuario_id=$1", [uid]);
  const entrar = (email, password) => pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email, password } });
  const rpc = (nombre, token, cuerpo) => pedir("/rest/v1/rpc/" + nombre, { metodo: "POST", token, cuerpo });
  const anterior = nube.estado.conAal;
  nube.estado.conAal = true;
  nube.usuarios["admin@x"].factor = "f-admin";
  nube.usuarios["auxiliar@x"] = { id: uid, clave: "prueba-auxiliar" };
  try {
    const admin = await entrar("admin@x", "clave-admin");
    const verificado = await pedir("/auth/v1/factors/f-admin/verify", {
      metodo: "POST", token: admin.json.access_token, cuerpo: { challenge_id: "reto-1", code: "123456" },
    });
    assert.equal(verificado.status, 200);
    const titular = verificado.json.access_token;
    const auxiliar = (await entrar("auxiliar@x", "prueba-auxiliar")).json.access_token;
    await replicaObj.cicloTrasEscritura();
    assert.notEqual(replicaObj.usuarioSincronia(), uid);
    const actividad = async () => {
      const r = await rpc("estado_actividades", auxiliar, { p_org: destino.org_id });
      assert.equal(r.status, 200);
      return r.json.habilitadas.includes("historia");
    };
    const solicitud = { p_miembro: destino.id, p_revision: destino.revision_candados, p_actividad: "historia", p_modo: "temporal", p_minutos: 60 };
    const temporal = await rpc("cambiar_candado_actividad", titular, solicitud);
    assert.equal(temporal.status, 200, JSON.stringify(temporal.json));
    assert.equal(await actividad(), true);
    assert.equal((await rpc("puede_actividad", auxiliar, { p_org: destino.org_id, p_actividad: "historia" })).json, true);
    assert.ok((await rpc("cambiar_candado_actividad", auxiliar, solicitud)).status >= 400);
    nube.estado.caida = true;
    await nubeObj.comprobar();
    assert.equal((await pedir("/rest/v1/consultas?select=id", { token: auxiliar })).status, 503);
    nube.estado.caida = false;
    await nubeObj.comprobar();
    const cierre = await rpc("cambiar_candado_actividad", titular, {
      ...solicitud, p_revision: temporal.json.revision_candados, p_modo: "bloqueado", p_minutos: null,
    });
    assert.equal(cierre.status, 200);
    assert.equal(await actividad(), false);
    await replicaObj.cicloTrasEscritura();
    assert.equal(replicaObj.error, null);
  } finally {
    nube.estado.caida = false;
    await nubeObj.comprobar();
    nube.estado.conAal = anterior;
    delete nube.usuarios["admin@x"].factor;
    delete nube.usuarios["auxiliar@x"];
  }
});

// Una base que quedó viva de una sesión anterior (cierre a la fuerza o versión instalada encima) no impide abrir
test("al arrancar, restaura el respaldo pendiente aunque haya quedado abierta la base anterior", { skip: omitir, timeout: 180_000 }, async () => {
  const { Motor } = await import("../puerta/motor.mjs");
  const archivo = path.join(datos, "restaurar-al-arrancar.dump");
  const pgDump = path.join(CONFIG.pgBin, process.platform === "win32" ? "pg_dump.exe" : "pg_dump");
  await enLocalReplica("update public.trabajadores set telefono = '0414-RESPALDO-ARRANQUE' where id = $1", [TRAB]);
  execFileSync(pgDump, ["--format=custom", "--no-owner", "--file", archivo, "--dbname", motor.url()], { windowsHide: true, timeout: 30_000 });
  await enLocalReplica("update public.trabajadores set telefono = '0414-DESPUES' where id = $1", [TRAB]);
  estado.d.restaurar = { archivo, origen: "respaldo-de-prueba.zamorapp", pedido: nubeObj.reloj.iso() };
  estado.guardar();
  const otro = new Motor(estado); // la base de "motor" sigue viva, como tras un cierre a la fuerza
  try {
    await otro.iniciar();
    const r = await fetch(`http://127.0.0.1:${otro.puertoPostgrest}/`);
    assert.ok(r.status < 500);
    const [restaurado] = await enBase(otro.url(), "select telefono from public.trabajadores where id = $1", [TRAB]);
    assert.equal(restaurado.telefono, "0414-RESPALDO-ARRANQUE");
    assert.equal(estado.d.restaurar, null);
    assert.equal(fs.existsSync(archivo), false);
  } finally {
    otro.detener();
    motor.deteniendo = true;
    motor.baseIniciada = false; // ya la detuvo "otro"
  }
});
