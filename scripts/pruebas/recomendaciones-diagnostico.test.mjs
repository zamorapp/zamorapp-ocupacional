import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const j = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { clasificarDiagnostico, prevencionParaConsulta, alternarTema, MAX_FICHAS, fueraDeSeleccion, buscarOtrosPerfiles,
  cambiarFrases, estaIncluida, bloquePrevencion } = await j.import("../../src/lib/recomendaciones-diagnostico.ts");
const { CLAVES_PREVENCION, FICHAS_PREVENCION, PREVENCION, fichaPrevencion } = await j.import("../../src/lib/prevencion-salud.ts");
const { REFERENCIAS } = await j.import("../../src/lib/fuentes-prevencion.ts");
const { BOTONES_BIENESTAR, temasBienestar } = await j.import("../../src/lib/bienestar.ts");
const { hojaEditable, alarmasQuitadas, soloDeLaHoja } = await j.import("../../src/lib/hojas-version.ts");
const { buscarBienestar } = await j.import("../../src/lib/buscar-bienestar.ts");
const dx = (cie10, descripcion = "") => clasificarDiagnostico({ cie10, descripcion });
const plan = (codigo, claves, cambios = {}) => prevencionParaConsulta({
  laboral: true, edad: 37, motivo: { codigo }, diagnosticos: claves.map(cie10 => ({ cie10 })), ...cambios,
});
const vacia = { empresa: "", trabajador: "", temas: [] };

test("hernia umbilical, otras de pared y formas negadas de la complicación", () => {
  for (const codigo of ["K42", "K429", "k 42.9 ", "K 42 . 9", "K40.2", "K40.9", "K41.2", "K41.9", "K432", "K435", "K439", "K458", "K469"])
    assert.equal(dx(codigo).perfil, "pared", codigo);
  for (const nombre of [
    "Hernia umbilical", "HERNIAS UMBILICALES", "Hernia paraumbilical reducible", "hernia supra-umbilical",
    "Hernia pequeña periumbilical", "Hernia del ombligo", "hernia de pared abdominal", "Hernia del anillo umbilical",
    "Hernia inguinal recurrente", "Hernia umbilical no complicada", "Hernia umbilical sin obstrucción ni gangrena",
    "Hernia umbilical sin obstrucción o gangrena", "K42.9 · hernia umbilical sin signos de incarceración", "K429",
    "Hernia umbilical sin dolor", "Hernia umbilical sin signos de estrangulamiento", "Hernia umbilical recidivante",
  ]) assert.equal(dx("", nombre).perfil, "pared", nombre);
  assert.equal(dx("K429", "Hernia umbilical sin obstrucción ni gangrena").nivel, "dirigida");
  assert.equal(dx("K409", "Hernia inguinal, sin obstrución ni gangrena").nivel, "dirigida");
});

test("las variantes de riesgo anulan las pautas rutinarias, también frente a textos y códigos discordantes", () => {
  for (const codigo of ["K42.0", "K420", "K42.1", "K421", "K400", "K401", "K403", "K404", "K410", "K411", "K413", "K414",
    "K430", "K431", "K433", "K434", "K436", "K437", "K450", "K451", "K460", "K461"])
    assert.equal(dx(codigo).perfil, "paredUrgente", codigo);
  for (const t of ["con obstrucción, sin gangrena", "sin obstrucción, con gangrena", "estrangulada", "incarcerada", "encarcelada",
    "no reductible", "sin signos de gangrena, con dolor intenso", "irreductible", "con vómitos", "no se reduce", "con cambio de color"])
    assert.equal(dx("K42.9", "Hernia umbilical " + t).perfil, "paredUrgente", t);
  for (const claves of [["K420", "I10", "K429"], ["M545", "K421", "E669"], ["K42", "K420"]]) {
    const r = plan("PREV", claves);
    assert.equal(r.prioridadClinica, true);
    assert.deepEqual(r.bloques.map(g => g.clave), ["paredUrgente"]);
    assert.ok(!r.bloques.flatMap(g => g.fichas).includes("hernias"));
    assert.doesNotMatch(r.bloques[0].frases.map(x => x.texto).join(" "), /paseos|levantar|ejercicio|regreso de vacaciones/i);
  }
});

test("no convertir antecedentes, negaciones, códigos inválidos o diagnósticos distintos en hernias activas", () => {
  for (const t of ["sin hernia umbilical", "no se evidencia hernia umbilical", "sin evidencia de hernia umbilical",
    "antecedente de hernia umbilical", "hernia umbilical operada", "descartar hernia umbilical", "¿Hernia umbilical?",
    "Hernia umbilical probable", "postoperatorio de hernia umbilical", "sospecha de hernia umbilical", "Niega hernia umbilical",
    "Hernia umbilical post QX", "cura quirúrgica de hernia umbilical", "anillo umbilical amplio", "Anillo umbilical abierto competente"])
    assert.equal(dx("K429", t).nivel, "revisar", t);
  for (const t of ["hernia discal lumbar", "hernia de hiato", "hernia cervical", "hernia", "dolor periumbilical",
    "anillo umbilical abierto", "cicatriz umbilical", "cordón umbilical", "discopatía", "HTA en familiar"])
    assert.notEqual(dx("", t).perfil, "pared", t);
  for (const [k, t] of [["K42.9", "hernia discal"], ["M51.1", "hernia umbilical"], ["I10", "Hernia inguinal"],
    ["K4299", ""], ["K42.2", "hernia umbilical"], ["K42x", "hernia umbilical"], ["K42.9", "K40.2"],
    ["K429", "hernia inguinal"], ["K429", "hipertensión arterial"], ["Q9999", "diabetes mellitus"]])
    assert.equal(dx(k, t).nivel, "revisar", k + t);
  assert.equal(dx("K44.9").perfil, "digestivo");
  assert.equal(dx("M511").perfil, "espalda");
  assert.equal(dx("K440").perfil, "urgente");
  assert.equal(dx("K421", "Hernia umbilical con gangrena").nivel, "urgente");
});

test("las descripciones personalizadas requieren concordancia antes de sugerir medidas específicas", () => {
  for (const [codigo, nombre] of [["M341", "Síndrome por precisar"], ["M670", "Acortamiento de miembro"], ["M255", "Lado izquierdo"]])
    assert.equal(dx(codigo, nombre).nivel, "revisar");
  for (const [codigo, nombre] of [["M341", "Síndrome CREST"], ["M670", "Acortamiento de tendón de Aquiles"], ["M255", "Dolor articular"]])
    assert.equal(dx(codigo, nombre).nivel, "dirigida");
  assert.equal(dx("K42.9", "Hernia umbilical con anillo palpable").perfil, "pared");
  assert.equal(dx("K42.9", "Anillo umbilical").nivel, "revisar");
  assert.equal(dx("K42.9", "Hernia umbilical sin obstrucción ni gangrena").perfil, "pared");
});

test("el motivo cambia el seguimiento y la ficha; conserva cada diagnóstico una sola vez", () => {
  const motivos = { PRE: "preempleo", PREV: "prevacacional", POSV: "postvacacional", PER: "periodica", ANU: "periodica",
    EGR: "egreso", REI: "reintegro", RIN: "reintegro", REU: "cambio-puesto", CAM: "cambio-puesto", ADP: "cambio-puesto" };
  for (const [codigo, clave] of Object.entries(motivos)) {
    const r = plan(codigo, ["K42.9", "K429", "I10"]);
    assert.deepEqual(r.bloques.map(b => b.clave), ["pared", "presion", "evaluacion"]);
    assert.deepEqual(r.bloques.at(-1).fichas, ["evaluacion-" + clave], codigo);
    assert.deepEqual(temasBienestar("evaluacion-" + clave), ["evaluacion-" + clave]);
    assert.ok(r.bloques.every(b => b.frases.some(f => f.destino === "empresa") && b.frases.some(f => f.destino !== "empresa")));
  }
  for (const c of ["CMO", "CMG", "RVO", "PRN", "PSN", "TEL", "CTR", "EVO", "ACL", "ACC", "EVE", "TRF", "ALT", "CMS", "CRE", "ENF", "OPS", "CMV", "PREOP", "EXT", "ESP", "MOR", "VIG", "DOM"])
    assert.equal(plan(c, ["K42"]).bloques.at(-1).clave, "evaluacion", c);
  for (const c of ["EME", "URG"]) assert.deepEqual(plan(c, ["K429"]).bloques, []);
  assert.deepEqual(plan("POSV", ["K42"], { motivo: { nombre: "Evaluación post-vacacional" } }).bloques.at(-1).fichas, ["evaluacion-postvacacional"]);
  assert.deepEqual(plan("NUEVO", ["K429"]).bloques.map(b => b.clave), ["pared"]);
  assert.deepEqual(plan("EGR", ["K429"], { sano: true }).bloques, []);
  assert.deepEqual(plan("EGR", ["K429"], { edad: 12 }).bloques, []);
  assert.deepEqual(plan("PRE", ["R69"]).bloques, []);
  assert.equal(dx("D45").nivel, "apoyo");
});

test("separar los destinatarios y mantener la confidencialidad en cada grupo", () => {
  for (const clave of CLAVES_PREVENCION) {
    const grupo = bloquePrevencion(clave, true);
    const paciente = bloquePrevencion(clave, false);
    assert.ok(grupo.frases.some(f => f.destino === "empresa"), clave);
    assert.ok(paciente.frases.every(f => f.destino !== "empresa"), clave);
    assert.deepEqual(paciente.frases.map(f => f.destino), ["puesto", "casa", "alarma"], clave);
    const s = cambiarFrases(vacia, grupo.frases, true);
    assert.doesNotMatch(s.empresa, /hernia|\bCIE\b|\b[A-Z]\d{2}|diabetes|azúcar|hipertensi|dolor|diagnóstico|convulsión|medicamento|tensión arterial|cirugía|embarazo|epilepsia|embarazada|\d+\s*kg/i, clave);
    assert.ok(paciente.frases.every(f => s.trabajador.includes(f.texto) && !s.empresa.includes(f.texto)), clave);
    assert.ok(grupo.fuentes.length && grupo.fuentes.every(k => REFERENCIAS[k].url.startsWith("https://")), clave);
  }
  for (const codigo of ["PRE", "CMG", "TEL", "POSV", "EGR", "RVO"])
    for (const k of ["I10", "K42.0", "E669", "D45"])
      assert.ok(plan(codigo, [k], { laboral: false }).bloques.flatMap(b => b.frases).every(f => f.destino !== "empresa"));
});

test("búsqueda ampliada, fichas vinculadas y versiones sin contaminación entre hojas", () => {
  const claves = BOTONES_BIENESTAR.map(t => t.clave);
  assert.equal(new Set(claves).size, claves.length);
  for (const k of CLAVES_PREVENCION) assert.ok(claves.includes(fichaPrevencion(k)), k);
  for (const f of FICHAS_PREVENCION) {
    const h = hojaEditable("bienestar-" + f.clave);
    assert.ok(h, f.clave);
    assert.ok(f.grupos[2].alarma);
    assert.ok(alarmasQuitadas(h, { [f.clave + "-2"]: [] }), f.clave);
    for (const g of FICHAS_PREVENCION) if (g !== f) assert.deepEqual(soloDeLaHoja(h, { [g.clave + "-1"]: ["ajuste"] }), {});
  }
  assert.ok(buscarOtrosPerfiles("   presion ALTA", []).includes("presion"));
  assert.ok(buscarOtrosPerfiles("UMBILICAL", []).includes("pared"));
  assert.ok(!buscarOtrosPerfiles("umbilical", [bloquePrevencion("pared", true)]).includes("pared"));
  assert.ok(buscarBienestar("hernia umbilical").flatMap(x => x.claves).includes(fichaPrevencion("pared")));
  for (const k of ["M654", "M765", "M770", "M755", "S834", "F419", "F320"]) {
    const g = plan("", [k]).bloques[0];
    assert.ok(g.fichas.length === 2 && g.fichas.every(t => claves.includes(t)), k);
  }
  const max = claves.slice(0, MAX_FICHAS);
  assert.deepEqual(alternarTema(max, claves[MAX_FICHAS]), max);
  assert.equal(alternarTema(max, max[0]).length, MAX_FICHAS - 1);
});

test("elegir, quitar, editar y cambiar de evaluación no duplican ni borran indicaciones", () => {
  const original = { empresa: "   Acuerdo particular.  ", trabajador: "  Texto propio\r\n\r\n  Otra instrucción.   ", temas: [] };
  const a = plan("PREV", ["K429"]);
  const grupo = a.bloques[0];
  const ficha = grupo.fichas[0];
  const s = cambiarFrases(original, grupo.frases, true);
  assert.ok(grupo.frases.every(f => estaIncluida(s, f)));
  assert.deepEqual(cambiarFrases(s, grupo.frases, true), s);
  assert.deepEqual(cambiarFrases(s, grupo.frases, false), original);
  const editada = { ...s, trabajador: s.trabajador.replace(PREVENCION.pared.puesto, "Indicación adaptada al puesto.") };
  assert.equal(cambiarFrases(editada, grupo.frases, false).trabajador, original.trabajador + "\nIndicación adaptada al puesto.");
  const conFicha = { ...s, temas: [ficha, "evaluacion-prevacacional"] };
  assert.deepEqual(fueraDeSeleccion(conFicha, a.bloques, true), { frases: [], fichas: [] });
  const alCambio = fueraDeSeleccion(conFicha, plan("POSV", ["K429"]).bloques, true);
  assert.deepEqual(alCambio, { frases: [], fichas: ["evaluacion-prevacacional"] });
  for (const otro of [[], ["I10"], ["K421"]]) {
    const revision = fueraDeSeleccion(conFicha, plan("POSV", otro).bloques, true);
    assert.deepEqual(revision.frases, grupo.frases);
    assert.deepEqual(revision.fichas, conFicha.temas);
  }
  assert.equal(original.temas.length, 0);
});

test("enlaces específicos, sin confundir familia, lado o gravedad", () => {
  for (const [k, perfil] of Object.entries({
    I10: "presion", I950: "hipotension", E119: "glucosa", E669: "metabolismo", E782: "metabolismo", M545: "espalda",
    M542: "cuello", M255: "articulaciones", M419: "escoliosis", I839: "venas", I861: "escrotal", B349: "viral",
    J069: "respiratorio", J459: "asma", T609: "intoxicacion", T670: "termica", T784: "alergia", S610: "heridas",
    S934: "esguince", S570: "urgente", L209: "piel", H521: "vista", H900: "audicion", N200: "orina", N390: "orina",
    G439: "cefalea", K297: "digestivo", R42: "mareo", R55: "desmayo", Z33: "gestacion", F419: "mental", O009: "urgente",
  })) assert.equal(dx(k).perfil, perfil, k);
  for (const [nombre, perfil] of [["Lumbalgia", "espalda"], ["Diabetes tipo 2", "glucosa"], ["HTA", "presion"], ["Ansiedad", "mental"],
    ["Síndrome vertiginoso", "mareo"], ["Obesidad", "metabolismo"], ["MIGRAÑA", "cefalea"]])
    assert.equal(dx("", nombre).perfil, perfil, nombre);
  assert.ok(!plan("PRE", ["S934"]).bloques[0].fichas.some(f => /derecho|izquierdo/.test(f)));
  assert.notEqual(dx("K110").perfil, "presion");
  assert.notEqual(dx("E110").perfil, "glucosa");
  for (const k of ["I80", "H261", "F100", "Y535", "P508", "P835", "R95", "Z001"]) assert.equal(dx(k).nivel, "revisar");
  for (const k of ["I80", "F100", "Y535"]) assert.ok(plan("CMG", [k]).lecturas.every(ref => REFERENCIAS[ref].url.startsWith("https://")));
  assert.notEqual(dx("", "No hay hipertensión").perfil, "presion");
});

test("Parálisis periférica y Bell distinguen búsqueda, diagnóstico y alarma", () => {
  for (const t of ["parálisis facial", "paralisis facial periferica", "Bell", "G51.0"])
    assert.ok(buscarBienestar(t).flatMap(x => x.claves).includes(fichaPrevencion("facial")), t);
  for (const t of ["Parálisis facial periférica derecha", "Parálisis de Bell", "Parálisis facial de Bell"])
    assert.equal(dx("", t).perfil, "facial");
  for (const c of ["G51.0", "G510"]) assert.equal(dx(c).perfil, "facial");
  for (const t of ["Parálisis facial", "Parálisis facial central", "Antecedente de parálisis de Bell", "Posible parálisis facial periférica", "Parálisis facial periférica súbita"])
    assert.notEqual(dx("", t).perfil, "facial");
  assert.notEqual(dx("G51.3", "Parálisis facial periférica").perfil, "facial");
  assert.notEqual(dx("G51.0", "Parálisis facial central").perfil, "facial");
  assert.match(PREVENCION.facial.casa, /terapeuta/);
  assert.doesNotMatch(PREVENCION.facial.empresa.join(" "), /Bell|parálisis|sonría/i);
});
