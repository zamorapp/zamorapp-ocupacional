import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: {
  "@/": fileURLToPath(new URL("../../src/", import.meta.url)),
  "server-only": fileURLToPath(new URL("../../node_modules/server-only/empty.js", import.meta.url)),
} });
const { anexosDisponibles, rutaFirmaConjunta, seleccionFirma } = await jiti.import("../../src/lib/anexos-firma.ts");
const { accesoInformePrivado } = await jiti.import("../../src/lib/material-informe-servidor.ts");

const datos = {
  estado: "firmada", motivoTexto: "", sano: false, conclusiones: "",
  tratamiento: [], indicaciones: "", paraclinicos: [], interconsultas: [],
  aptitud: { clasificacion: "", observacion: "", limitaciones: [] },
  informeLibre: { cuerpo: "" }, reposo: { activo: false }, reubicacion: { activa: false },
  recomendacionesTrabajador: "",
};
const d = { datos, motivo: { grupo: "no_preventivo" }, empresa: { razon_social: "Empresa ficticia" } };

test("Solo el informe clínico vigente admite otras hojas de la misma atención", () => {
  const q = { clinica: "1", firmar: "atencion" };
  assert.equal(rutaFirmaConjunta("informe", { ...q, sin: "examen", rev: "1", impreso: "2030-02-01" }), true);
  for (const t of ["constancia", "informe-trabajador", "atencion", "recipe"]) {
    assert.equal(rutaFirmaConjunta(t, q), false);
  }
  for (const extra of [{ version: "1" }, { clinica: "0" }, { borrador: "" }, { dx: "1" }, { items: "0" },
    { copia: "1" }, { clinica: ["1", "1"] }, { firmar: ["atencion", "orden"] }]) {
    assert.equal(rutaFirmaConjunta("informe", { ...q, ...extra }), false);
  }
  for (const estado of ["cerrada", "borrador"]) {
    assert.deepEqual(anexosDisponibles({ ...d, datos: { ...datos, estado } }, true), []);
  }
});

test("La selección privada conserva el control de perfil, médico y organización", () => {
  const sesion = { orgId: "prueba", demo: false, rol: "medico", clinico: true, usuarioId: "medico-1" };
  const doc = { ...d, medicoId: sesion.usuarioId, firmadaEnSame: false };
  assert.ok(accesoInformePrivado(sesion, doc));
  for (const cambio of [{ usuarioId: "medico-2" }, { clinico: false }, { demo: true }, { orgId: null },
    { rol: "enfermeria" }, { rol: "rrhh" }, { rol: "seguridad_laboral" }]) {
    assert.equal(accesoInformePrivado({ ...sesion, ...cambio }, doc), false);
  }
  assert.equal(accesoInformePrivado(sesion, { ...doc, firmadaEnSame: true }), false);
});

test("El listado se recalcula con datos actuales y sin rellenar documentos vacíos", () => {
  const minimas = anexosDisponibles(d, true);
  assert.deepEqual(minimas, ["atencion", "historia-consulta", "informe-trabajador"]);
  const completa = {
    ...d, motivo: { grupo: "preventivo", nombre: "Preoperatoria" },
    datos: {
      ...datos, indicaciones: "Ejemplo", paraclinicos: [{ nombre: "Prueba" }], interconsultas: [{ especialidad: "Ejemplo" }],
      aptitud: { ...datos.aptitud, clasificacion: "apto" }, reposo: { activo: true, desde: "2030-01-01", hasta: "2030-01-02" },
      reubicacion: { activa: true, restricciones: "Ejemplo" }, informeLibre: { cuerpo: "Ejemplo" },
    },
  };
  const tipos = anexosDisponibles(completa, true);
  assert.deepEqual(tipos, ["atencion", "historia-consulta", "constancia", "recipe", "orden", "referencia", "reposo", "reubicacion",
    "recomendaciones-laborales", "certificado", "preoperatoria", "oam", "informe-trabajador", "libre"]);
  assert.ok(!anexosDisponibles(completa, false).includes("recipe"));
  assert.ok(!anexosDisponibles({ ...completa, empresa: { es_particular: true } }, true).includes("oam"));
  assert.deepEqual(seleccionFirma(undefined, tipos), []);
  assert.deepEqual(seleccionFirma("recipe,atencion", tipos), ["atencion", "recipe"]);
  assert.equal(seleccionFirma("recipe,atencion", minimas), null);
  assert.deepEqual(seleccionFirma("historia-consulta,atencion", minimas), ["atencion", "historia-consulta"]);
  assert.equal(seleccionFirma("historia", minimas), null);
  assert.equal(seleccionFirma("historia-consulta,historia-consulta", minimas), null);
  for (const valor of ["", "atencion,", "atencion,atencion", "atencion,otro", "informe", "bienestar", "control-ta", "dieta",
    "atencion&dx=1", "__proto__", "constructor", " atencion", "atencion,../otra", ["orden"], null]) {
    assert.equal(seleccionFirma(valor, tipos), null);
  }
});
