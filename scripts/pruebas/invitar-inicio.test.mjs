import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import QRCode from "qrcode";
import jsQR from "jsqr";

const leer = ruta => readFileSync(new URL("../../src/" + ruta, import.meta.url), "utf8");
const inicio = leer("app/(app)/panel/page.tsx");
const dialogo = leer("app/(app)/solicitudes/invitar-inicio.tsx");
const accion = leer("app/(app)/solicitudes/invitar.ts");
const enlace = "https://example.invalid/registro/empresa#" + "a".repeat(64);

test("Inicio y servidor exigen titular fuera de demo, Escritorio deriva a web", () => {
  assert.ok(inicio.includes("sesion.titularAdministrativo && !sesion.demo && sesion.orgId &&"));
  assert.ok(inicio.includes("/panel?invitar=empresa"));
  assert.ok(accion.includes("!s.orgId || s.demo || !s.titularAdministrativo || process.env.NEXT_PUBLIC_ESCRITORIO"));
  for (const t of ["bloqueo.current || url","navigator.clipboard.writeText(url)","encodeURIComponent(texto)","QR.toDataURL(url,"])
    assert.ok(dialogo.includes(t));
  assert.doesNotMatch(dialogo, /localStorage|sessionStorage|console\./);
});

test("Número sin agendar local e internacional y destinos ambiguos", () => {
  const js = ts.transpileModule(leer("lib/whatsapp-trabajador.ts"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
  }).outputText;
  const modulo = {};
  new Function("exports", js)(modulo);
  for (const t of ["0412 000 0000", "+58 (412) 000-0000", "005804120000000", "4120000000"])
    assert.equal(modulo.telefonoTrabajador(t), "584120000000");
  for (const t of ["", "0412", "04120000000 / 04120000001", "texto"])
    assert.equal(modulo.telefonoTrabajador(t), null);
});

test("El QR conserva el fragmento privado completo", () => {
  const {modules} = QRCode.create(enlace, {errorCorrectionLevel:"M"});
  const lado = (modules.size + 8) * 6;
  const imagen = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (let y = 24; y < lado-24; y++) for (let x = 24; x < lado-24; x++) {
    const i = (y*lado + x)*4;
    if (modules.get(Math.floor(y/6)-4, Math.floor(x/6)-4)) imagen.fill(0, i, i+3);
  }
  assert.equal(jsQR(imagen, lado, lado)?.data, enlace);
});
