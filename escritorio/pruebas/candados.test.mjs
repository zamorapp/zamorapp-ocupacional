import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { CONFIG } from "../puerta/config.mjs";
import { firmar } from "../puerta/jwt.mjs";
import { Replica } from "../puerta/replica.mjs";
import { crearPuerta } from "../puerta/servidor.mjs";

const CAMBIAR = "/rest/v1/rpc/cambiar_candado_actividad";
const ESTADO = "/rest/v1/rpc/estado_actividades";
const HISTORIAL = "/rest/v1/rpc/historial_candados";
const MIEMBROS = "/rest/v1/miembros?select=id%2Cpermisos_portal%2Ccandados_actividad%2Crevision_candados&org_id=eq.org";
const CLINICA = "/rest/v1/consultas";
const firma = "/storage/v1/object/sign/adjuntos";
const foto = "org/paciente/archivo.jpg";

async function preparar(t) {
  const usuarios = {
    titular: { rol: "administrador", nube: true, ultimoOnline: 40 },
    auxiliar: { rol: "enfermeria", nube: true, ultimoOnline: 80 },
    empresa: { rol: "gerente_empresa", nube: true },
  };
  const estado = { d: { jwtSecreto: randomBytes(32), usuarios, copiaCompleta: true, refrescos: {} }, guardar() {} };
  const miembros = Object.fromEntries(Object.entries(usuarios).map(([uid, u]) =>
    [uid, [{ rol: u.rol, org_id: "org", revision_candados: 0, candados_actividad: {} }]]));
  const nube = {
    enLinea: true, confirmar: async () => nube.enLinea, token: async uid => uid,
    marcarCaida() { nube.enLinea = false; }, anotarIncompatibilidad() { return false; },
    reloj: { ahora: () => 100000, anclar() {} },
    async leer(uid, ruta) {
      assert.match(ruta, new RegExp("usuario_id=eq." + uid + "&activo=is.true"));
      assert.match(ruta, /select=rol,org_id/);
      return miembros[uid];
    },
  };
  const real = globalThis.fetch;
  const pedidos = [];
  const remoto = { revocado: false, fallo: false, ciclos: 0, revision: 0 };
  t.mock.method(globalThis, "fetch", async (url, op) => {
    if (url.startsWith("http://127.0.0.1:50000/")) return Response.json({ copia: true });
    const ruta = url.slice(CONFIG.nube.length);
    const titular = op.headers.Authorization === "Bearer titular";
    pedidos.push({ ruta, sesion: op.headers.Authorization, metodo: op.method });
    if (remoto.fallo) throw Error("sin red");
    if ((!titular && [CAMBIAR, HISTORIAL].includes(ruta)) || (remoto.revocado && !titular)) {
      return Response.json({ code: "42501" }, { status: 403 });
    }
    if (ruta === ESTADO) return Response.json({ revision_candados: remoto.revision });
    if (ruta === firma) return Response.json([{ path: foto, signedURL: "ejemplo" }, { path: "otro", signedURL: null }]);
    if (ruta === firma + "/" + foto) return Response.json({ signedURL: "ejemplo" });
    return Response.json({ nube: true });
  });
  const replica = new Replica(estado, nube, {});
  replica.ultimaMs = performance.now();
  replica.inicioCiclo = 1;
  replica.cicloTrasEscritura = () => { remoto.ciclos++; };
  const puerta = crearPuerta({
    estado, nube, replica, origen: "http://127.0.0.1:3000",
    motor: { puertoPostgrest: 50000, url() { throw Error("No consultar la base local"); } },
    bandeja: { subir() { throw Error("No guardar en la bandeja"); } },
  });
  puerta.listen(0, "127.0.0.1");
  await once(puerta, "listening");
  t.after(() => { puerta.closeAllConnections(); puerta.close(); });
  const base = "http://127.0.0.1:" + puerta.address().port;
  const pedir = (uid, ruta, method = "GET", aal) => {
    const headers = { "content-type": "application/json" };
    if (uid) {
      const sid = "ventana-" + uid;
      estado.d.refrescos[uid] ??= { uid, sid, vence: 200000 };
      headers.authorization = "Bearer " + firmar({ sub: uid, exp: 200, session_id: sid, aal }, estado.d.jwtSecreto);
    }
    return real(base + ruta, { headers, method, body: method === "GET" ? undefined : "{}" });
  };
  return { estado, usuarios, nube, replica, miembros, pedidos, remoto, pedir };
}

test("candados: gestión por la sesión titular, historial y estado sin copia ni cola", async t => {
  const { pedir, usuarios, pedidos, nube, remoto, replica } = await preparar(t);
  await replica.vigilarUsuarios();
  assert.equal(usuarios.auxiliar.controlActividades, true);
  for (const ruta of [MIEMBROS, "/rest/v1/rpc/miembros_con_correo", HISTORIAL, ESTADO, CAMBIAR]) {
    const r = await pedir("titular", ruta, ruta === MIEMBROS ? "GET" : "POST");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.equal(pedidos.at(-1).sesion, "Bearer titular");
  }
  assert.equal(remoto.ciclos, 1);
  assert.equal(usuarios.auxiliar.controlActividades, true);
  usuarios.empresa.rol = "administrador";
  assert.equal((await pedir("empresa", CAMBIAR, "POST")).status, 403);
  assert.equal((await pedir("empresa", HISTORIAL, "POST")).status, 403);
  assert.equal(remoto.ciclos, 1);
  usuarios.titular.nubeConAal = true;
  assert.equal((await pedir("titular", CAMBIAR, "POST", "aal1")).status, 403);
  assert.equal((await pedir(null, CAMBIAR, "POST")).status, 401);
  nube.enLinea = false;
  for (const ruta of [MIEMBROS, "/rest/v1/rpc/miembros_con_correo", HISTORIAL, CAMBIAR, ESTADO]) {
    assert.equal((await pedir("titular", ruta, ruta === MIEMBROS ? "GET" : "POST", "aal2")).status, 503);
  }
  assert.equal((await pedir("auxiliar", CLINICA)).status, 503);
  const r = await pedir("titular", "/rest/v1/rpc/resumen_panel", "GET", "aal2");
  assert.deepEqual(await r.json(), { copia: true });
});

test("candados: revalidación de todas las cuentas de la PC y de cada operación", async t => {
  const { pedir, usuarios, pedidos, miembros, replica, nube, remoto } = await preparar(t);
  miembros.auxiliar[0].candados_actividad = { historia: { modo: "temporal", hasta: "2000-01-01T00:00:00Z" } };
  miembros.auxiliar[0].revision_candados = 1;
  miembros.empresa.unshift({ rol: "medico", org_id: "otra" });
  miembros.empresa[1].revision_candados = 2;
  await replica.vigilarUsuarios();
  assert.equal(replica.usuarioSincronia(), "titular");
  usuarios.auxiliar.rol = "administrador"; // la copia no decide los permisos
  for (const uid of ["auxiliar", "empresa"]) {
    for (const method of ["GET", "POST", "PATCH"]) {
      const r = await pedir(uid, CLINICA, method);
      assert.equal(r.status, 200);
      assert.deepEqual(pedidos.at(-1), { ruta: CLINICA, metodo: method, sesion: "Bearer " + uid });
    }
  }
  remoto.revocado = true;
  assert.equal((await pedir("auxiliar", CLINICA)).status, 403);
  remoto.fallo = true;
  assert.equal((await pedir("auxiliar", CLINICA, "POST")).status, 503);
  assert.equal(nube.enLinea, false);
  for (const uid of ["auxiliar", "empresa"]) {
    for (const method of ["GET", "POST", "PATCH"]) assert.equal((await pedir(uid, CLINICA, method)).status, 503);
  }
  nube.enLinea = true;
  nube.token = async () => null;
  assert.equal((await pedir("auxiliar", CLINICA)).status, 503);
});

test("candados: sin conexión tampoco se ignora el primer bloqueo al cambiar de sesión", async t => {
  const { replica, pedir, remoto, nube, usuarios, miembros } = await preparar(t);
  // La revisión también aumenta al reactivar la cuenta, incluso para el titular.
  miembros.titular[0].revision_candados = 3;
  await replica.vigilarUsuarios();
  assert.equal((await pedir("empresa", ESTADO, "POST")).status, 200);
  nube.enLinea = false;
  remoto.revocado = true;
  usuarios.empresa.rol = "administrador";
  assert.equal((await pedir("empresa", "/rest/v1/citas")).status, 503);
  assert.deepEqual(await (await pedir("titular", "/rest/v1/rpc/resumen_panel")).json(), { copia: true });
  assert.equal((await pedir("auxiliar", "/rest/v1/rpc/resumen_panel")).status, 503);
  nube.enLinea = true;
  assert.equal((await pedir("empresa", "/rest/v1/citas")).status, 403);
});

test("candados: al abrir un archivo firmado se comprueba otra vez la sesión y el permiso", async t => {
  const { estado, pedir, pedidos, nube, remoto } = await preparar(t);
  const una = await (await pedir("auxiliar", firma + "/" + foto, "POST")).json();
  const varias = await (await pedir("auxiliar", firma, "POST")).json();
  assert.equal(varias[1].signedURL, null);
  for (const { signedURL } of [una, varias[0]]) {
    assert.match(signedURL, /^\/object\/sign\/adjuntos\//);
    const url = "/storage/v1" + signedURL;
    const r = await pedir(null, url);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.equal(pedidos.at(-1).ruta, "/storage/v1/object/authenticated/adjuntos/" + foto);
    assert.equal(pedidos.at(-1).sesion, "Bearer auxiliar");
    remoto.revocado = true;
    assert.equal((await pedir(null, url)).status, 403);
    remoto.revocado = false;
    nube.enLinea = false;
    assert.equal((await pedir(null, url)).status, 503);
    nube.enLinea = true;
  }
  assert.equal((await pedir("auxiliar", "/auth/v1/logout?scope=local", "POST")).status, 204);
  estado.d.refrescos.auxiliar = { uid: "auxiliar", sid: "otra-ventana", vence: 200000 };
  assert.equal((await pedir(null, "/storage/v1" + una.signedURL)).status, 403);
  assert.equal((await pedir("auxiliar", CLINICA)).status, 401);
});
