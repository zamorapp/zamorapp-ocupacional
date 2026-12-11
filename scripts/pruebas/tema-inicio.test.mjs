import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const { SCRIPT_TEMA, CLAVE_TEMA } = await createJiti(import.meta.url).import("../../src/lib/tema.ts");
const contenido = ruta => readFileSync(new URL("../../" + ruta, import.meta.url), "utf8");

test("el tema antes de pintar respeta la elección, el sistema y el almacenamiento restringido", () => {
  for (const sistema of [true, false]) {
    for (const valor of [null, "claro", "oscuro", "sistema", "inválido", "bloqueado"]) {
      let oscuro;
      runInNewContext(SCRIPT_TEMA, {
        localStorage: { getItem(k) {
          assert.equal(k, CLAVE_TEMA);
          if (valor === "bloqueado") throw Error("Almacenamiento no disponible");
          return valor;
        } },
        matchMedia: () => ({ matches: sistema }),
        document: { documentElement: { classList: { toggle(clase, activo) {
          assert.equal(clase, "dark");
          oscuro = activo;
        } } } },
      });
      assert.equal(oscuro, valor === "oscuro" || (valor !== "claro" && sistema));
    }
  }
});

test("el icono de arranque conserva el símbolo de la web y los tamaños de instalación", () => {
  const svg = contenido("public/icono.svg");
  const arranque = contenido("escritorio/ventana/index.html");
  for (const forma of svg.match(/<(?:path|circle) [^>]+>/g)) assert.ok(arranque.includes(forma));
  for (const [nombre, lado] of [["192",192],["512",512],["maskable",512]]) {
    const png = readFileSync(new URL("../../public/icono-" + nombre + ".png", import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [lado,lado]);
  }
});
