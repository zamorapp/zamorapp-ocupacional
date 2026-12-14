import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

const codigo = readFileSync(new URL("../../src/app/(app)/solicitudes/acciones.ts", import.meta.url), "utf8");
const js = ts.transpileModule(codigo, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

// Usar la misma regla de titularidad que aplican la bandeja y la acción de servidor.
const roles = {};
Function("exports", ts.transpileModule(readFileSync(new URL("../../src/lib/sesion-roles.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(roles);

// Ejecutar la acción de la app con sesión, documentos y almacenamiento ficticios.
function ensayo({ privada = true, adjunto = true, rol = "administrador", titularAdministrativo = true, clinico = true, aptitud = true, concurrente = false, consulta = {} } = {}) {
  const anterior = adjunto ? "org/empresa/sol/previo.pdf" : null;
  const solicitud = { id: "sol", org_id: "org", empresa_id: "empresa", trabajador_id: "persona",
    solo_salud: privada, actualizado_en: "vigente", version: 4 };
  const tablas = {
    solicitudes: solicitud,
    solicitudes_respuesta: { id: "sol", documento_ruta: anterior, documento_nombre: adjunto ? "previo.pdf" : null },
    consultas: { id: "c", org_id: "org", empresa_id: "empresa", trabajador_id: "persona", estado: "firmada", revision: 2, ...consulta },
    aptitudes: aptitud ? { consulta_id: "c" } : null,
  };
  const registro = { modificaciones: [], pdf: [], retirados: [], correos: [] };
  const servidor = {
    from(tabla) {
      assert.ok(Object.hasOwn(tablas, tabla));
      const filtros = {};
      let cambio;
      return {
        select() { return this; },
        eq(k, v) { filtros[k] = v; return this; },
        update(datos) { cambio = datos; return this; },
        async maybeSingle() {
          if (cambio) {
            assert.equal(filtros.version, solicitud.version);
            if (concurrente) return { data: null };
            registro.modificaciones.push(cambio);
          }
          const fila = tablas[tabla];
          return { data: fila && Object.entries(filtros).every(([k, v]) => v === fila[k]) ? fila : null };
        },
      };
    },
    storage: { from: () => ({
      upload: async () => ({ error: null }),
      remove: async (rutas) => { registro.retirados.push(...rutas); },
    }) },
  };
  const modulos = new Map([
    ["next/cache", { revalidatePath() {} }],
    ["@/lib/sesion-roles", roles],
    ["@/lib/aviso-servicio", {}],
    ["@/lib/envios", { enviarRespuestaSolicitud: async id => { registro.correos.push(id); return { ok: true }; } }],
    ["@/lib/pdf-servidor", { pdfDeRutas: async rutas => { registro.pdf.push(...rutas); return [Buffer.from("%PDF-ficticio")]; } }],
    ["@/lib/sesion", { obtenerSesion: async () => ({ rol, clinico, titularAdministrativo, orgId: "org", demo: false }) }],
    ["@/lib/supabase/server", { crearClienteServidor: async () => servidor }],
    ["@/lib/fecha", { ahora: () => 100 }],
  ]);
  const acciones = {};
  Function("exports", "require", js)(acciones, k => { assert.ok(modulos.has(k)); return modulos.get(k); });
  async function responder(campos = {}) {
    const d = new FormData();
    for (const [k, v] of Object.entries({ id: "sol", estado: "respondida", actualizado_en: "vigente", respuesta: "Texto reservado", ...campos })) d.set(k, v);
    return acciones.atenderSolicitud(null, d);
  }
  return { registro, responder, anterior };
}

test("editar sin reemplazo preserva el adjunto y su restricción aunque falte la casilla", async () => {
  for (const privada of [true, false]) {
    const { registro, responder } = ensayo({ privada });
    assert.ok((await responder()).ok);
    assert.deepEqual(registro.modificaciones, [{ estado: "respondida", respuesta: "Texto reservado", solo_salud: privada }]);
    assert.deepEqual(registro.retirados, []);
    assert.deepEqual(registro.pdf, []);
  }
});

test("la respuesta anterior permanece reservada incluso si solo contenía texto o se sube otro archivo", async () => {
  for (const adjunto of [true, false]) {
    const { registro, responder } = ensayo({ adjunto });
    assert.ok((await responder(adjunto ? { subido_ruta: "org/empresa/sol/nuevo.pdf", reemplazar: "1" } : {})).ok);
    assert.equal(registro.modificaciones[0].solo_salud, true);
  }
});

const copia = { documento: "atencion", consulta_id: "c", reemplazar: "1", aprobacion: "c:2" };

test("una copia laboral autorizada se genera sin diagnóstico y no hereda el texto clínico", async () => {
  for (const mensaje of ["Copia revisada", null]) {
    const { registro, responder, anterior } = ensayo();
    assert.ok((await responder({ ...copia, ...(mensaje ? { respuesta_laboral: mensaje } : {}) })).ok);
    assert.deepEqual(registro.pdf, ["/imprimir/atencion/c?dx=0"]);
    assert.equal(registro.modificaciones[0].solo_salud, false);
    assert.equal(registro.modificaciones[0].respuesta, mensaje);
    assert.deepEqual(registro.retirados, [anterior]);
  }
});

test("solo el titular con acceso clínico puede autorizar una copia de atención", async () => {
  for (const rol of ["administrador", "gerente_medico"]) {
    for (const titularAdministrativo of [true, false]) {
      for (const clinico of [true, false]) {
        const { registro, responder } = ensayo({ rol, titularAdministrativo, clinico });
        const resultado = await responder({ ...copia, enviar_correo: "1" });
        const autorizado = titularAdministrativo && clinico;
        assert.equal(resultado.ok, autorizado);
        assert.deepEqual(registro.pdf, autorizado ? ["/imprimir/atencion/c?dx=0"] : []);
        assert.deepEqual(registro.correos, autorizado ? ["sol"] : []);
        assert.equal(registro.modificaciones.length, autorizado ? 1 : 0);
      }
    }
  }
});

test("la copia solo se admite si está firmada y corresponde a la misma empresa, organización y persona", async () => {
  for (const consulta of [{ estado: "borrador" }, { empresa_id: "otra" }, { trabajador_id: "otra" }, { org_id: "otra" }]) {
    const { registro, responder } = ensayo({ consulta });
    assert.equal((await responder({ ...copia, enviar_correo: "1" })).ok, false);
    assert.deepEqual(registro, { modificaciones: [], pdf: [], retirados: [], correos: [] });
  }
});

test("sin confirmación, aprobación vigente o titularidad no se sustituye el ejemplar", async () => {
  for (const [opciones, campos] of [
    [{}, { reemplazar: "" }], [{}, { aprobacion: "" }], [{}, { aprobacion: "c:1" }],
    [{}, { actualizado_en: "anterior" }], [{ rol: "enfermeria" }, {}], [{ rol: "gerente_empresa" }, {}],
    [{ rol: "medico" }, {}], [{ rol: "recepcion" }, {}],
    [{ aptitud: false }, { documento: "constancia" }],
    [{}, { subido_ruta: "org/empresa/sol/previo.pdf" }],
  ]) {
    const { registro, responder } = ensayo(opciones);
    assert.equal((await responder({ ...copia, ...campos, enviar_correo: "1" })).ok, false);
    assert.deepEqual(registro, { modificaciones: [], pdf: [], retirados: [], correos: [] });
  }
});

test("una actualización concurrente conserva el archivo previo y evita el correo", async () => {
  const { registro, responder, anterior } = ensayo({ concurrente: true });
  assert.equal((await responder({ ...copia, enviar_correo: "1" })).ok, false);
  assert.deepEqual(registro.modificaciones, []);
  assert.equal(registro.retirados.includes(anterior), false);
  assert.deepEqual(registro.correos, []);
});

test("continúan disponibles el informe reservado y la constancia con aptitud para la empresa", async () => {
  for (const documento of ["informe", "constancia"]) {
    const { registro, responder } = ensayo({ privada: false, adjunto: false });
    assert.ok((await responder({ documento, consulta_id: "c" })).ok);
    assert.equal(registro.modificaciones[0].solo_salud, documento === "informe");
  }
});
