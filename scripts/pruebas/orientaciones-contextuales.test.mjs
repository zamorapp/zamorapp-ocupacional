import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const j = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { clasificarDiagnostico, prevencionParaConsulta, fueraDeSeleccion, cambiarFrases, campoDe } =
  await j.import("../../src/lib/recomendaciones-diagnostico.ts");
const { CODIGOS_ORIENTACION, ORIENTACIONES } = await j.import("../../src/lib/orientaciones-contextuales.ts");
const { REFERENCIAS } = await j.import("../../src/lib/fuentes-prevencion.ts");
const { FICHAS_PREVENCION } = await j.import("../../src/lib/prevencion-salud.ts");
const { buscarBienestar } = await j.import("../../src/lib/buscar-bienestar.ts");
const { BOTONES_BIENESTAR } = await j.import("../../src/lib/bienestar.ts");
const { hojaEditable, soloDeLaHoja, conVersion, alarmasQuitadas } = await j.import("../../src/lib/hojas-version.ts");
const catalogo = JSON.parse(readFileSync(new URL("../../supabase/datos/cie10.json", import.meta.url), "utf8"));
const codigos = ["F100", "H261", "I80", "P508", "P835", "R69", "R95", "Y535", "Z001", "Z032", "Z302", "Z582", "Z711"];
const porCodigo = new Map(catalogo.map(([cie10, descripcion]) => [cie10.replace(".", ""), { cie10, descripcion }]));
const plan = (claves, extra = {}) => prevencionParaConsulta({
  motivo: { codigo: "POSV" }, laboral: true, edad: 36, diagnosticos: claves.map(cie10 => ({ cie10 })), ...extra,
});
const vacia = { trabajador: "", empresa: "", temas: [] };

test("los 13 códigos y sus títulos oficiales conducen a revisión, aun con punto, tildes y prefijo", () => {
  assert.deepEqual(CODIGOS_ORIENTACION.toSorted(), codigos.toSorted());
  for (const k of codigos) {
    const p = ORIENTACIONES[k];
    const { cie10, descripcion } = porCodigo.get(k);
    for (const dato of [{ cie10 }, { cie10: k }, { cie10, descripcion }, { descripcion },
      { descripcion: cie10.toLowerCase() + " · " + descripcion.toUpperCase() },
      ...p.nombresCie.map(descripcion => ({ descripcion }))]) {
      const r = clasificarDiagnostico(dato);
      assert.equal(r.orientacion, k, JSON.stringify(dato));
      assert.equal(r.nivel, "revisar");
      assert.equal(r.perfil, undefined);
      assert.ok(r.nota && r.fuente);
    }
    assert.ok(p.fuentes.length >= 2 && p.fuentes.every(f => new URL(REFERENCIAS[f].url).protocol === "https:"));
    assert.equal(plan([k, cie10, k]).revisiones.length, 1);
    assert.deepEqual(plan([k], { sano: true }).revisiones, []);
  }
});

test("un código discordante, un antecedente o una hipótesis libre no abren una ficha contextual", () => {
  for (const k of codigos) {
    const { cie10, descripcion } = porCodigo.get(k);
    for (const dato of [{ cie10, descripcion: "Dolor lumbar" }, { cie10: "M545", descripcion },
      { cie10: cie10 + "9" }, { descripcion: "Sin " + descripcion }, { descripcion: descripcion + "?" },
      { cie10, descripcion: "Antecedente de " + descripcion }, { cie10: "X" + cie10, descripcion },
      { cie10, descripcion: "Z99.9 " + descripcion }]) {
      assert.equal(clasificarDiagnostico(dato).orientacion, undefined, JSON.stringify(dato));
    }
  }
  for (const descripcion of ["Sospecha de trastorno mental", "Hidrocele congénito descartado", "¿Catarata traumática?"])
    assert.equal(clasificarDiagnostico({ descripcion }).orientacion, undefined);
  assert.equal(clasificarDiagnostico({ cie10: "Z03.2", descripcion: "Sospecha de depresión" }).perfil, undefined);
  assert.equal(clasificarDiagnostico({ cie10: "I80.9" }).orientacion, undefined);
  assert.equal(clasificarDiagnostico({ cie10: "K42.0", descripcion: "Hidrocele congénito" }).nivel, "urgente");
});

test("no exportar criterio clínico, diagnóstico o intimidad a la recomendación laboral", () => {
  for (const k of codigos.filter(k => ORIENTACIONES[k].publico === "adulto")) {
    const p = ORIENTACIONES[k];
    for (const laboral of [true, false]) {
      const r = plan([k], { laboral });
      const b = r.revisiones[0].bloque;
      assert.equal(b.clave, k);
      assert.equal(b.frases.filter(f => f.destino === "empresa").length, Number(laboral));
      const s = cambiarFrases(vacia, b.frases, true);
      assert.doesNotMatch(s.empresa, /[A-Z]\d{2}|alcohol|tromb|vena|catarata|medicamento|dolor|síntoma|salud mental|esteriliz|anticoncep|diagnóstico|enferm|agua contaminada|alergia|intoxicación|psiq|apto/i);
      assert.ok(!s.trabajador.includes(p.revisar) && !s.empresa.includes(p.revisar));
      assert.ok(s.trabajador.includes(p.inicio) && s.trabajador.includes(p.casa) && s.trabajador.includes(p.alarma));
      assert.deepEqual(cambiarFrases(s, b.frases, true), s);
      const persona = cambiarFrases(vacia, b.frases.filter(f => campoDe(f) === "trabajador"), true);
      assert.equal(persona.empresa, "");
      if (!laboral) assert.equal(r.evaluacionEnRevision, undefined);
      if (laboral && !r.soloPrioridad) {
        assert.deepEqual(r.evaluacionEnRevision.fichas, ["evaluacion-postvacacional"]);
        assert.deepEqual(plan([k], { motivo: { codigo: "PREV" } }).evaluacionEnRevision.fichas, ["evaluacion-prevacacional"]);
        assert.equal(plan([k], { motivo: { codigo: "RVO" } }).evaluacionEnRevision.clave, "evaluacion");
      }
      const salida = fueraDeSeleccion({ ...s, temas: b.fichas }, [], laboral);
      assert.deepEqual(salida.frases, b.frases);
      assert.deepEqual(salida.fichas, b.fichas);
      const edicion = { ...s, trabajador: "Ajuste del profesional" };
      assert.equal(cambiarFrases(edicion, b.frases, false).trabajador, edicion.trabajador);
    }
  }
});

test("verificar edad y representante, sin cuidados de adultos ni texto de empresa en menores", () => {
  for (const k of codigos) {
    for (const edad of [null, undefined, NaN, -1, 0, 1, 17, 18, 60]) {
      const p = ORIENTACIONES[k];
      const habilitado = Number.isInteger(edad) && edad >= 0 && (p.publico === "adulto" ? edad >= 18 :
        p.publico === "neonatal" ? edad === 0 : p.publico === "familia" && edad < 18);
      const r = plan([k], { edad });
      const b = r.revisiones[0].bloque;
      assert.equal(!!b, habilitado, k + "/" + edad);
      if (p.publico !== "adulto" || !habilitado) {
        assert.equal(r.evaluacionEnRevision, undefined);
        assert.deepEqual(r.bloques, []);
        assert.ok(!b || b.frases.every(f => f.destino !== "empresa" && f.destino !== "puesto"));
        assert.ok(r.soloPrioridad);
      }
    }
  }
  for (const k of ["P50.8", "P83.5", "Z00.1"]) {
    assert.deepEqual(plan([k, "I10"]).bloques, []);
    assert.equal(plan([k], { edad: 0, laboral: false }).revisiones[0].bloque.destinatario, "Familia o representante");
  }
});

test("la mortalidad queda exclusivamente en revisión profesional, también con otros diagnósticos", () => {
  for (const edad of [0, null, 36]) {
    const r = plan(["R95", "I10", "Z582", "K42.0"], { edad });
    assert.ok(r.soloPrioridad && r.revisiones.every(c => !c.bloque));
    assert.deepEqual(r.bloques, []);
    assert.equal(r.prioridadClinica, true);
    assert.match(r.revisiones.find(c => c.codigo === "R95").nota, /exclusivamente médica/);
  }
  assert.ok(!("ficha" in ORIENTACIONES.R95));
  assert.deepEqual(buscarBienestar("R95"), []);
});

test("prioriza urgencias y evita indicaciones contradictorias", () => {
  for (const k of codigos) {
    for (const codigo of ["URG", "EME"]) {
      const r = plan([k], { motivo: { codigo } });
      assert.equal(r.revisiones[0].bloque, undefined);
      assert.deepEqual(r.bloques, []);
    }
  }
  for (const codigo of ["F100", "I80"]) {
    const r = plan([codigo, "I10", "K429"]);
    assert.ok(r.inmediata && r.soloPrioridad);
    assert.deepEqual(r.bloques, []);
    assert.equal(r.evaluacionEnRevision, undefined);
  }
  const p = plan(["I80", "K420", "I10"]);
  assert.equal(p.revisiones[0].bloque, undefined);
  assert.deepEqual(p.bloques.map(b => b.clave), ["paredUrgente"]);
  assert.equal(plan(["F100", "Z302"]).revisiones.find(c => c.codigo === "Z302").bloque, undefined);
});

test("las 12 fichas se encuentran por nombre y código y conservan sus referencias sin las notas clínicas", () => {
  const fichas = new Set();
  for (const k of codigos.filter(k => k !== "R95")) {
    const o = ORIENTACIONES[k];
    fichas.add(o.ficha);
    for (const q of [k, porCodigo.get(k).cie10, o.nombre]) {
      assert.ok(buscarBienestar(q).flatMap(g => g.claves).includes(o.ficha), q);
    }
    const f = FICHAS_PREVENCION.find(f => f.clave === o.ficha);
    assert.ok(f.grupos[2].alarma);
    assert.equal(f.grupos[2].items[0], o.alarma);
    const hoja = hojaEditable("bienestar-" + o.ficha);
    assert.ok(hoja);
    for (const v of [[], [""], ["   "], [o.alarma, " "]]) {
      assert.equal(alarmasQuitadas(hoja, { [o.ficha + "-2"]: v }), true, o.ficha);
    }
    assert.equal(alarmasQuitadas(hoja, { [o.ficha + "-2"]: [o.alarma] }), false);
    const suya = { [o.ficha + "-1"]: ["Cambio del profesional"] };
    const propia = { [o.ficha + "-1"]: ["Cambio para la persona"] };
    assert.deepEqual(conVersion({ [hoja.codigo]: suya }, { temas: [o.ficha] }, propia), propia);
    assert.ok(!JSON.stringify(f).includes(o.revisar));
    if (o.empresa) assert.ok(!JSON.stringify(f).includes(o.empresa));
    for (const clave of o.fuentes) assert.ok(f.fuente.includes(REFERENCIAS[clave].titulo));
  }
  assert.equal(fichas.size, 12);
});

test("las fichas de nombre solapado se aíslan al guardar y al aplicar versiones antiguas", () => {
  for (const corta of BOTONES_BIENESTAR) for (const larga of BOTONES_BIENESTAR) {
    if (!larga.clave.startsWith(corta.clave + "-")) continue;
    const hoja = hojaEditable("bienestar-" + corta.clave);
    const ajeno = { [larga.clave + "-1"]: ["ajuste de otra hoja"] };
    const propio = { [corta.clave + "-1"]: ["propio"] };
    assert.deepEqual(soloDeLaHoja(hoja, { ...ajeno, ...propio }), propio);
    assert.deepEqual(conVersion({ [hoja.codigo]: { ...ajeno, ...propio } }, { temas: [corta.clave, larga.clave] }), propio);
  }
});
