import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { crearPuerta } from "../puerta/servidor.mjs";
import { firmar } from "../puerta/jwt.mjs";
import { CONFIG } from "../puerta/config.mjs";

test("vigilancia preventiva usa las rutas exactas de nube y evita una copia local vacía", async t => {
  const secreto = randomBytes(32);
  const estado = { d: { jwtSecreto: secreto, copiaCompleta: true, usuarios: { ensayo: { rol: "medico" } } } };
  const token = firmar({ sub: "ensayo", exp: 200 }, secreto);
  const nube = {
    enLinea: true, confirmar: async () => nube.enLinea, token: async () => "simulado",
    reloj: { ahora: () => 100000, anclar() {} },
  };
  const peticiones = [];
  const cliente = globalThis.fetch;
  // Solo la llamada a la puerta usa el servidor de bucle local. Las salidas se interceptan en memoria.
  t.mock.method(globalThis, "fetch", async (url, opciones) => {
    peticiones.push([url, opciones.method]);
    return Response.json([]);
  });
  const puerta = crearPuerta({
    estado, nube, origen: "http://127.0.0.1:3000",
    motor: { puertoPostgrest: 50000, url: () => { throw Error("No se debe consultar el catálogo local"); } },
    replica: { ultimaMs: performance.now(), inicioCiclo: 1 },
    bandeja: { subir: () => { throw Error("No se debe encolar"); } },
  });
  puerta.listen(0, "127.0.0.1");
  await once(puerta, "listening");
  t.after(() => { puerta.closeAllConnections(); puerta.close(); });
  const base = "http://127.0.0.1:" + puerta.address().port;
  const pedir = (ruta, method) => cliente(base + ruta, {
    method, headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: method === "POST" ? "{}" : undefined,
  });
  const rutas = ["/rest/v1/entrega_resultados", "/rest/v1/restricciones_laborales",
    "/rest/v1/protocolos_puesto", "/rest/v1/rpc/vigilancia_preventiva"];
  for (const enLinea of [true, false]) {
    nube.enLinea = enLinea;
    for (const ruta of rutas) {
      for (const metodo of ["GET", "POST"]) {
        const solicitud = ruta + "?select=*";
        const r = await pedir(solicitud, metodo);
        if (enLinea) {
          assert.equal(r.status, 200, solicitud);
          assert.deepEqual(peticiones.shift(), [CONFIG.nube + solicitud, metodo]);
        } else {
          assert.equal(r.status, 503, solicitud);
          const aviso = await r.json();
          assert.equal(aviso.code, "offline");
          assert.match(aviso.message, /vigilancia preventiva requiere internet/);
        }
        assert.equal(peticiones.length, 0);
      }
    }
  }
  // Los nombres con el mismo prefijo conservan el comportamiento de lectura normal.
  for (const ruta of rutas) {
    const distinta = ruta + "_historico";
    const r = await pedir(distinta, "GET");
    assert.equal(r.status, 200);
    assert.deepEqual(peticiones.shift(), ["http://127.0.0.1:50000" + distinta.slice("/rest/v1".length), "GET"]);
  }
});
