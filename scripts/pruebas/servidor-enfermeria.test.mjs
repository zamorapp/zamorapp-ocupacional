import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

// Ejecutar las acciones reales sin navegador, datos de pacientes, correo ni red.
// El cliente simulado falla si una operación prohibida intenta tocar una tabla.
const compilado = new Map();
function cargar(ruta, dependencias) {
  if (!compilado.has(ruta)) {
    const codigo = readFileSync(new URL("../../src/" + ruta + ".ts", import.meta.url), "utf8");
    compilado.set(ruta, ts.transpileModule(codigo, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText);
  }
  const modulo = {};
  Function("exports", "require", compilado.get(ruta))(modulo, clave => dependencias[clave] ?? {});
  return modulo;
}

const id = "00000000-0000-4000-8000-000000000001";
const params = Promise.resolve({ id });
const origen = "https://prueba.invalid";
function ensayo(rol = "enfermeria", titularAdministrativo = false) {
  const sesion = { demo: false, orgId: "equipo", rol, clinico: true, titularAdministrativo };
  const consultas = [];
  const generados = [];
  const servidor = {
    auth: { getUser: async () => ({ data: { user: { id } } }) },
    from(tabla) {
      consultas.push(tabla);
      assert.notEqual(rol, "enfermeria", "Intento de acceder a " + tabla);
      const filtros = {};
      return {
        select() { return this; },
        eq(k, v) { filtros[k] = v; return this; },
        async maybeSingle() {
          assert.deepEqual(filtros, { cobro_id: id, org_id: "equipo" });
          return { data: { numero: "prueba", tipo: "application/pdf", ruta: "prueba.pdf" } };
        },
      };
    },
    storage: { from: () => ({ download: async () => ({ data: new Blob(["muestra"]) }) }) },
  };
  const dependencias = {
    "@/lib/sesion-roles": cargar("lib/sesion-roles", {}),
    "@/lib/config": { supabaseConfigurado: true },
    "@/lib/sesion": { obtenerSesion: async () => sesion },
    "@/lib/supabase/server": { crearClienteServidor: async () => servidor },
    "next/navigation": { redirect(ruta) { throw new Error("redirección " + ruta); } },
    "next/headers": { cookies: async () => ({ getAll: () => [] }) },
    "@/lib/pdf-navegador": {
      rutaImprimir: ruta => new URL(ruta, origen).href,
      pdfConNavegador: async rutas => {
        generados.push(...rutas);
        return rutas.map(() => Buffer.from("muestra"));
      },
    },
  };
  const abrir = ruta => cargar("app/" + ruta, dependencias);
  const acciones = ruta => abrir("(app)/" + ruta + "/acciones");
  return { abrir, acciones, consultas, generados, dependencias };
}

test("Enfermería no factura ni administra equipos, envíos, solicitudes o nóminas invocando acciones directamente", async () => {
  const { abrir, acciones, consultas } = ensayo();
  const grupos = [
    [acciones("facturacion"), "guardarServicio guardarTasa crearCobro actualizarCobro eliminarCobro crearPresupuesto convertirPresupuesto dividirCobro guardarTasaCobro guardarNumeroFactura registrarPago eliminarPago"],
    [acciones("configuracion"), "activarEquipo"],
    [acciones("configuracion/horario"), "guardarHorario agregarBloqueo quitarBloqueo"],
    [acciones("envios"), "enviar reintentar anularEnlace guardarContacto quitarContacto importarContactos guardarPlantilla quitarPlantilla"],
    [acciones("solicitudes"), "crearSolicitud atenderSolicitud"],
    [acciones("portal"), "solicitarCita cancelarSolicitud responderPropuesta"],
    [acciones("pacientes"), "importarPacientes candidatosInactivar inactivarTrabajadores deshacerInactivar reingresarTrabajador"],
    [acciones("atencion"), "pasarAEmpresa deshacerPaso"],
    [abrir("(app)/pacientes/importar/acciones-nomina"), "datosNomina deshacerNomina"],
    [abrir("(app)/empresas/[id]/depurar-nomina-acciones"), "crearEnlaceDepuracion confirmarDepuracion deshacerDepuracion"],
    [abrir("imprimir/enviar-acciones"), "enviarInformeEmpresa"],
    [abrir("imprimir/trabajador-acciones"), "anularEnvioTrabajador"],
  ];
  for (const [modulo, funciones] of grupos) {
    for (const nombre of funciones.split(" ")) {
      const resultado = await modulo[nombre](id, id);
      assert.equal(resultado.ok, false, nombre);
      assert.match(resultado.mensaje, /rol|permi|administrador|titular/i, nombre);
    }
  }
  assert.equal(await abrir("imprimir/enviar-acciones").datosEnvioInforme(id), null);
  assert.equal(await acciones("supervision").reintentarConstancia(id), "Acceso no disponible.");
  assert.deepEqual(await acciones("portal").agendaPortal(id, "2026-01-01"), { configurado: false });
  const equipo = acciones("configuracion/usuarios/colaboradores");
  await assert.rejects(equipo.guardarColaborador(new FormData()), /redirección \/panel/);
  assert.deepEqual(consultas, []);
});

test("Archivos administrativos bloqueados antes de leer los datos, también en una dirección guardada", async () => {
  const { abrir, consultas, dependencias } = ensayo();
  dependencias["@/lib/acceso-enfermeria"] = cargar("lib/acceso-enfermeria", dependencias);
  const req = new Request(origen);
  const fiscal = abrir("api/facturas-fiscales/[id]/route");
  assert.equal((await fiscal.GET(req, { params })).status, 404);
  assert.equal((await fiscal.POST(new Request(origen, { method: "POST" }), { params })).status, 403);
  for (const ruta of ["api/portal/constancias/[id]", "api/solicitudes/[id]", "(app)/pacientes/nomina-excel", "(app)/pacientes/depurar-excel", "(app)/portal/ordenes/excel"]) {
    assert.equal((await abrir(ruta + "/route").GET(req, { params })).status, 403, ruta);
  }
  const reporte = abrir("(app)/reportes/[tipo]/excel/route");
  assert.equal((await reporte.GET(req, { params: Promise.resolve({ tipo: "propuestas" }) })).status, 403);
  assert.deepEqual(consultas, []);
});

test("Los roles fiscales autorizados siguen consultando la factura de su organización con los permisos de la base", async () => {
  for (const rol of ["administrador", "gerente_medico"]) {
    const { abrir, consultas } = ensayo(rol, true);
    const respuesta = await abrir("api/facturas-fiscales/[id]/route").GET(new Request(origen), { params });
    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(consultas, ["facturas_fiscales"]);
  }
});

test("Un PDF administrativo bloquea el lote entero y se conserva el PDF de enfermería", async () => {
  for (const rol of ["enfermeria", "administrador"]) {
    const { abrir, generados, dependencias } = ensayo(rol, rol === "administrador");
    dependencias["@/lib/acceso-enfermeria"] = cargar("lib/acceso-enfermeria", dependencias);
    const pdf = abrir("api/pdf/route");
    const generar = rutas => pdf.POST(new Request(origen, { method: "POST", body: JSON.stringify({ rutas }) }));
    const control = "/imprimir/enfermeria/control-ta";
    const mixto = [control, "/imprimir/hoja/../factura/" + id + "?formato=original"];
    const r = await generar(mixto);
    assert.equal(r.status, rol === "enfermeria" ? 403 : 200);
    assert.deepEqual(generados, rol === "enfermeria" ? [] : mixto);
    assert.equal((await generar([control])).status, 200);
  }
});

test("Todos los roles del portal quedan fuera de facturación, perfil profesional y administración aun con acceso clínico antiguo", async () => {
  for (const rol of ["gerente_empresa", "auditor", "supervisor", "trabajador", "delegado_prevencion"]) {
    const { abrir, acciones, consultas, dependencias, generados } = ensayo(rol);
    const req = new Request(origen);
    const fiscal = abrir("api/facturas-fiscales/[id]/route");
    assert.equal((await fiscal.GET(req, { params })).status, 404);
    assert.equal((await fiscal.POST(new Request(origen, { method: "POST" }), { params })).status, 403);
    dependencias["@/lib/acceso-enfermeria"] = cargar("lib/acceso-enfermeria", dependencias);
    const pdf = abrir("api/pdf/route");
    for (const tipo of ["factura", "cobro"]) {
      const rutas = ["/imprimir/orden/" + id, "/imprimir/" + tipo + "/" + id];
      assert.equal((await pdf.POST(new Request(origen, { method: "POST", body: JSON.stringify({ rutas }) }))).status, 403);
    }
    assert.deepEqual(generados, []);
    const perfil = acciones("configuracion");
    for (const resultado of [
      await acciones("facturacion").crearPresupuesto(id),
      await acciones("envios").anularEnlace(id),
      await acciones("solicitudes").atenderSolicitud(null, new FormData()),
      await acciones("atencion").pasarAEmpresa(id, id),
      await acciones("pacientes").importarPacientes(id, []),
      await acciones("configuracion/horario").quitarBloqueo(id),
      await perfil.guardarImagenFirma("firma", null),
      await perfil.mostrarFirmaSello("mostrar_sello", true),
    ]) assert.equal(resultado.ok, false, rol);
    assert.deepEqual(consultas, []);
  }
});

test("Excel de RR. HH. conserva la orden sin ningún dato fiscal incluso si la base antigua los envía", async () => {
  for (const rol of ["gerente_empresa", "auditor", "administrador"]) {
    const { abrir, dependencias } = ensayo(rol, rol === "administrador");
    let hoja;
    dependencias["write-excel-file/node"] = { default: ([datos]) => {
      hoja = datos;
      return { toBuffer: async () => Buffer.from("simulación") };
    } };
    dependencias["next/server"] = { after() {} };
    dependencias["@/lib/permisos-portal"] = { puedePortal: () => true };
    dependencias["@/lib/empresas"] = {
      listarEmpresas: async () => [{ id, razonSocial: "Empresa de prueba" }],
      soloEmpresas: filas => filas,
    };
    dependencias["@/lib/organizacion"] = { datosOrganizacion: async () => ({ nombre: "Prueba" }) };
    dependencias["@/lib/ordenes"] = {
      rangoRelacion: () => ({ etiqueta: "Prueba", clave: "ensayo" }),
      relacionMensual: async () => [{ fecha: "2026-01-02", orden: 707, notaCobro: 991, estadoCobro: "pagada", factura: "FISCAL-PRUEBA" }],
      resumenRelacion: () => ({ total: 1, conOrden: 1, facturadas: 1 }),
    };
    const exportar = abrir("(app)/portal/ordenes/excel/route").GET;
    assert.equal((await exportar(new Request(origen))).status, 200);
    assert.equal(hoja.data.at(-1)[5], 707);
    assert.equal(hoja.columns.length, 6);
    const texto = JSON.stringify(hoja.data);
    assert.doesNotMatch(texto, /991|factura|pagada|cobro|FISCAL-PRUEBA/i);
    assert.equal((await exportar(new Request(origen + "?empresa=otra"))).status, 400);
  }
});

test("Solo la titularidad verificada permite administrar, incluso si el cargo figura como administrador o gerente médico", async () => {
  for (const rol of ["administrador", "gerente_medico", "medico", "recepcion", "coordinador_sst", "enfermeria", "gerente_empresa", "supervisor", "auditor", "trabajador", "delegado_prevencion", null]) {
    const { abrir, acciones, consultas, dependencias, generados } = ensayo(rol);
    dependencias["@/lib/acceso-enfermeria"] = cargar("lib/acceso-enfermeria", dependencias);
    const gestion = acciones("configuracion");
    for (const nombre of [
      "agregarUsuario", "crearInvitacion", "anularInvitacion", "cambiarPermisosPortal", "asignarEmpresas",
      "cambiarRol", "reiniciarDosPasos", "guardarUsuarioIngreso", "activarEquipo",
    ]) {
      const resultado = await gestion[nombre](id, new FormData());
      assert.equal(resultado.ok, false, rol + " " + nombre);
      assert.match(resultado.mensaje, /rol|titular|permiso/i, rol + " " + nombre);
    }
    const fiscal = abrir("api/facturas-fiscales/[id]/route");
    const req = new Request(origen);
    assert.equal((await fiscal.GET(req, { params })).status, 404);
    assert.equal((await fiscal.POST(new Request(origen, { method: "POST" }), { params })).status, 403);
    for (const intento of [
      acciones("facturacion").crearPresupuesto(id),
      acciones("facturacion").guardarTasa("2026-12-14", 1),
      acciones("pacientes").importarPacientes(id, []),
      acciones("configuracion/horario").quitarBloqueo(id),
      acciones("atencion").pasarAEmpresa(id, id),
      acciones("envios").anularEnlace(id),
      acciones("solicitudes").atenderSolicitud(null, new FormData()),
    ]) assert.equal((await intento).ok, false, rol);
    for (const ruta of ["(app)/pacientes/nomina-excel", "(app)/pacientes/depurar-excel"]) {
      assert.equal((await abrir(ruta + "/route").GET(req, { params })).status, 403);
    }
    const reporte = abrir("(app)/reportes/[tipo]/excel/route");
    assert.equal((await reporte.GET(req, { params: Promise.resolve({ tipo: "relacion" }) })).status, 403);
    const pdf = abrir("api/pdf/route");
    for (const tipo of ["factura", "cobro", "colaborador", "prestacion-servicios", "atendidos"]) {
      const rutas = ["/imprimir/orden/" + id, "/imprimir/" + tipo + "/" + id];
      assert.equal((await pdf.POST(new Request(origen, { method: "POST", body: JSON.stringify({ rutas }) }))).status, 403);
    }
    assert.deepEqual(generados, []);
    assert.deepEqual(consultas, []);
  }
});

test("Ni el alta directa ni una invitación del titular permiten crear otro administrador", async () => {
  const { acciones, consultas } = ensayo("administrador", true);
  const gestion = acciones("configuracion");
  const datos = new FormData();
  datos.set("correo", "alta@example.invalid");
  datos.set("rol", "administrador");
  const alta = await gestion.agregarUsuario(null, datos);
  const invitacion = await gestion.crearInvitacion(null, datos);
  assert.equal(alta.ok, false);
  assert.match(alta.mensaje, /titular/);
  assert.equal(invitacion.ok, false);
  assert.match(invitacion.mensaje, /no se invita/);
  assert.deepEqual(consultas, []);
});

test("La titularidad se vuelve a comprobar por organización antes de despachar una cola de escritorio", async () => {
  for (const [rol, propietario] of [["medico", id], ["administrador", "otro"], ["gerente_medico", null]]) {
    const { abrir, dependencias } = ensayo(rol);
    const accesos = [];
    dependencias["@/lib/acceso-enfermeria"] = cargar("lib/acceso-enfermeria", dependencias);
    dependencias["@/lib/correo"] = { correoConfigurado: () => true };
    dependencias["@supabase/supabase-js"] = { createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id } } }) },
      from(tabla) {
        accesos.push(tabla);
        return {
          select() { return this; },
          eq(clave, valor) {
            if (clave === "usuario_id") { assert.equal(valor, id); return this; }
            assert.equal(clave, "activo");
            assert.equal(valor, true);
            return { data: [{ org_id: "prueba", rol, organizaciones: { titular_administrativo_id: propietario } }] };
          },
        };
      },
    }) };
    const req = new Request(origen, { method: "POST", headers: { authorization: "Bearer ficticio" } });
    const respuesta = await abrir("api/envios/correo/route").POST(req);
    assert.equal(respuesta.status, 403);
    assert.deepEqual(accesos, ["miembros"]);
  }
});

test("Un impreso clínico solo pide los datos profesionales vinculados al documento", async () => {
  const { consultas, dependencias } = ensayo();
  dependencias.react = { cache: f => f };
  const servidor = await dependencias["@/lib/supabase/server"].crearClienteServidor();
  servidor.rpc = (nombre, filtros) => {
    assert.equal(nombre, "profesional_de_documento");
    assert.deepEqual(Object.keys(filtros).sort(), ["p_id", "p_tipo"]);
    assert.equal(filtros.p_tipo, "consulta");
    return { maybeSingle: async () => ({ data: filtros.p_id === id
      ? { nombre_completo: "Profesional de prueba", correo: "privado", rol: "interno" } : null }) };
  };
  const { perfilDeDocumento } = cargar("lib/documentos", dependencias);
  const { data } = await perfilDeDocumento("otra-persona", "consulta", id);
  assert.equal(data.nombre_completo, "Profesional de prueba");
  assert.equal(data.correo, null);
  assert.equal("rol" in data, false);
  assert.equal((await perfilDeDocumento("otra-persona", "consulta", "no-visible")).data, null);
  assert.deepEqual(consultas, []);
});
