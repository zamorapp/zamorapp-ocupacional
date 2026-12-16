import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" },
  alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { CierreFirma } = await jiti.import("../../src/components/firma/cierre.tsx");
const { rutaCierreFirma } = await jiti.import("../../src/lib/anexos-firma.ts");
const inicial = { org: "equipo", trabajador: "persona", consulta: "caso", revision: 2, archivos: [], ocupado: false, continuar() {} };
const dibujar = datos => renderToStaticMarkup(createElement(CierreFirma, { ...inicial, ...datos }));
const pdf = {
  nombre: "ejemplar-informe-caso-r2-1234567890abcdef.pdf",
  descripcion: "Informe médico · Ejemplar firmado por el trabajador · Revisión 2 · Informe médico · Constancia · Historia clínica de esta atención",
  ruta: "equipo/persona/archivo.pdf", id: "ficticio", tipo_mime: "application/pdf", consulta_id: null, creado_en: "2026-12-16T12:30:00Z",
};

test("El paso final está habilitado en el borrador, la consulta cerrada y la firmada", () => {
  for (const estado of ["borrador", "cerrada", "firmada"]) {
    const pagina = dibujar({ estado });
    assert.match(pagina, /revisar con el trabajador/i);
    assert.doesNotMatch(pagina, /\sdisabled(=|\s|>)/);
  }
  assert.match(dibujar({ estado: "firmada", ocupado: true }), /\sdisabled=/);
  assert.equal(rutaCierreFirma("caso"), "/imprimir/informe/caso?clinica=1&firmar=atencion,historia-consulta");
});

test("Solo se ofrece reimprimir el conjunto firmado de la misma revisión, atención, organización y trabajador", () => {
  const revisar = cambios => dibujar({ estado: "firmada", archivos: [pdf], ...cambios });
  assert.match(revisar({}), /Abrir Informe médico · Constancia · Historia clínica de esta atención/);
  for (const cambios of [{ org: "otro" }, { trabajador: "otro" }, { consulta: "otra" }, { revision: 3 }, { estado: "borrador" }]) {
    assert.doesNotMatch(revisar(cambios), /Abrir Informe médico/);
  }
  const previo = { ...pdf, nombre: "firma-presencial-consentimiento-123456.png", tipo_mime: "image/png", consulta_id: "caso" };
  const original = revisar({ archivos: [previo] });
  assert.match(original, /Consentimiento previo · Acto independiente/);
  assert.doesNotMatch(original, /Abrir Informe médico/);
});
