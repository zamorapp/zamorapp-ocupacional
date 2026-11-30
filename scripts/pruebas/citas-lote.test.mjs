import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

const jiti = createJiti(import.meta.url, { alias: { "@/": fileURLToPath(new URL("../../src/", import.meta.url)) } });
const { idCitaDeArchivo } = await jiti.import("../../src/lib/cita-lote-id.ts");
const { leerCSV } = await jiti.import("../../src/lib/importar.ts");

test("el reintento de un archivo conserva la identidad de cada cita", () => {
  const fila = ["org-A", "archivo-A", 2, "paciente-A", "2026-12-07", null, null];
  const id = idCitaDeArchivo(...fila);
  assert.equal(idCitaDeArchivo(...fila), id);
  for (const [posicion, valor] of [[0, "org-B"], [1, "archivo-B"], [2, 3], [3, "paciente-B"], [4, "2026-12-08"], [5, "09:15"], [6, "motivo-B"]]) {
    const otra = [...fila];
    otra[posicion] = valor;
    assert.notEqual(idCitaDeArchivo(...otra), id);
  }
});

test("la vista previa de citas conserva el número de fila del CSV", () => {
  const texto = "CEDULA;FECHA\r\n\r\n8000000;2026-12-07";
  assert.equal(leerCSV(texto, true)[2][0], "8000000");
  assert.equal(leerCSV(texto)[1][0], "8000000");
});
