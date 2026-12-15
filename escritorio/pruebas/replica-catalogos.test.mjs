import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import pg from "../puerta/pg-local.mjs";
import { Replica } from "../puerta/replica.mjs";

// Una PC anterior pudo recibir la huella de la nube sin tener todavía la columna de titularidad.
test("una copia existente renueva titular y perfiles una vez, y reintenta solo el catálogo pendiente", async (t) => {
  const miembro = { org_id: "org", rol: "administrador", empresas_permitidas: null, acceso_clinico: true, activo: true };
  const huellas = { "public.organizaciones": "a", "public.perfiles": "b", "public.listas": "c" };
  const estado = {
    d: {
      equipo: { org_id: "org" }, cursor: 15, apartadas: {}, huellaCatalogos: { ...huellas },
      usuarios: { yo: { nube: true, rol: miembro.rol } },
      firmasPermisos: { yo: createHash("sha256").update(JSON.stringify([miembro])).digest("hex") },
    },
    guardar() {},
  };
  const pedidos = [];
  let titular = null;
  t.mock.method(pg.Client.prototype, "connect", async () => {});
  t.mock.method(pg.Client.prototype, "end", async () => {});
  t.mock.method(pg.Client.prototype, "query", async (sql, args) => {
    if (sql.startsWith("select column_name")) return { rows: [{ column_name: "id" }, { column_name: "titular_administrativo_id" }] };
    if (sql.startsWith("insert into public.organizaciones")) titular = JSON.parse(args[0])[0].titular_administrativo_id;
    return { rowCount: 1 };
  });
  const nube = {
    enLinea: true, reloj: { iso: () => "prueba" }, token: async () => true,
    async leer(uid, ruta) {
      assert.equal(uid, "yo");
      if (ruta.includes("&activo=is.true")) return [{ rol: miembro.rol }];
      assert.match(ruta, /permisos_portal/);
      return [{ ...miembro, permisos_portal: null, candados_actividad: {}, revision_candados: 0 }];
    },
    async rpc(uid, funcion, args) {
      assert.equal(uid, "yo");
      if (funcion === "cambios_desde") return { cambios: [], hasta: 15 };
      if (funcion === "huella_catalogos") return huellas;
      assert.equal(funcion, "instantanea");
      pedidos.push(args.p_tabla);
      if (args.p_tabla === "public.perfiles") return { filas: [{ id: "yo" }] };
      if (pedidos.length === 1) throw new Error("Corte transitorio");
      return { filas: [{ id: "org", titular_administrativo_id: "yo" }] };
    },
  };
  const replica = new Replica(estado, nube, { url: () => undefined });
  await replica.ciclo();
  assert.equal(replica.error, null);
  assert.equal(titular, null);
  assert.equal(estado.d.huellaCatalogos["public.organizaciones"], "a");
  await replica.ciclo();
  assert.equal(titular, "yo");
  replica.revisarCatalogos();
  await replica.ciclo();
  assert.equal(replica.error, null);
  assert.equal(estado.d.cursor, 15);
  assert.deepEqual(pedidos, ["public.organizaciones", "public.perfiles", "public.organizaciones"]);
});
