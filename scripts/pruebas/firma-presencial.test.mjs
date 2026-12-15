import { test } from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";
import QRCode from "qrcode";
import jsQR from "jsqr";
const { pedirFirma, sellarRespuesta, solicitudDe, simplificar, encajarFirma, marcoFirma, DURACION } =
  await createJiti(import.meta.url).import("../../src/lib/firma-presencial.ts");
const ejemplo = [[[5, 86], [100, 10], [60, 70], [120, 60]], [[145, 44], [213, 36]]];
function leerQr(texto) {
  const { modules: m } = QRCode.create(texto, { errorCorrectionLevel: "M" });
  const lado = (m.size + 8) * 4;
  const pixeles = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (let j = 16; j < lado - 16; j++) for (let i = 16; i < lado - 16; i++) {
    const pos = (j * lado + i) * 4;
    if (m.get(Math.floor(j / 4) - 4, Math.floor(i / 4) - 4)) pixeles.fill(0, pos, pos + 3);
  }
  return jsQR(pixeles, lado, lado)?.data;
}
test("dos QR sin datos personales, tres actos independientes y una sola aceptación", async () => {
  for (const [indice, fin] of ["asistencia", "consentimiento", "documento"].entries()) {
    const pc = await pedirFirma(fin, "Paciente ficticio de prueba");
    assert.ok(pc.valor.startsWith("ZP1." + indice + "."));
    assert(!pc.valor.includes("Paciente"));
    const recibido = solicitudDe(leerQr("https://localhost/firma-presencial#" + pc.valor));
    assert.equal(recibido.motivo, fin);
    assert.equal(recibido.numero, pc.numero);
    const codigo = leerQr(await sellarRespuesta(recibido.valor, ejemplo));
    assert(codigo);
    const concurrencia = await Promise.allSettled([pc.recibir(codigo, "Paciente ficticio de prueba"), pc.recibir(codigo, "Paciente ficticio de prueba")]);
    assert.equal(concurrencia.filter(r => r.status === "fulfilled").length, 1);
    assert.deepEqual(concurrencia.find(r => r.status === "fulfilled").value, ejemplo);
    await assert.rejects(pc.recibir(codigo, "Paciente ficticio de prueba"));
  }
});
test("una firma conjunta exige lectura voluntaria de ambos y queda ligada a esa versión completa", async () => {
  const contexto = JSON.stringify({ consentimiento: "Texto ficticio", informe: "Informe ficticio", revision: 2 });
  const pc = await pedirFirma("informeConsentimiento", contexto);
  const movil = solicitudDe(leerQr("https://localhost/firma-presencial#" + pc.valor));
  assert.match(movil.valor, /^ZP1\.3\.[A-Za-z0-9_-]{87}$/);
  assert.doesNotMatch(movil.valor, /^ZP1\.[012]\./); // una pantalla anterior lo rechaza
  assert.equal(movil.motivo, "informeConsentimiento");
  assert.equal(movil.numero, pc.numero);
  assert.throws(() => solicitudDe(movil.valor.replace("ZP1.3.", "ZP1.6.")));
  await assert.rejects(sellarRespuesta(movil.valor, ejemplo), /consentimiento/);
  await assert.rejects(sellarRespuesta(movil.valor, ejemplo, false), /consentimiento/);
  const respuesta = leerQr(await sellarRespuesta(movil.valor, ejemplo, true));
  assert.ok(respuesta);
  for (const [indice, motivo] of ["asistencia", "consentimiento", "documento"].entries()) {
    const anterior = await pedirFirma(motivo, contexto);
    await assert.rejects(anterior.recibir(respuesta, contexto));
    const cambiado = movil.valor.replace("ZP1.3.", "ZP1." + indice + ".");
    await assert.rejects(pc.recibir(await sellarRespuesta(cambiado, ejemplo), contexto));
  }
  for (const previo of ["Texto ficticio", "Informe ficticio", '"revision":2']) {
    await assert.rejects(pc.recibir(respuesta, contexto.replace(previo, "corrección")), /Cambió el contenido/);
  }
  assert.deepEqual(await pc.recibir(respuesta, contexto), ejemplo);
  await assert.rejects(pc.recibir(respuesta, contexto), /utilizada/);
  const nueva = await pedirFirma("informeConsentimiento", contexto);
  await assert.rejects(nueva.recibir(respuesta, contexto));
});

test("un conjunto exige aceptación expresa y queda unido a los documentos y su contenido", async () => {
  for (const [i, motivo] of ["informeAnexos", "informeAnexosConsentimiento"].entries()) {
    const texto = JSON.stringify(["informe de prueba", "atencion", "orden A"]);
    const pc = await pedirFirma(motivo, texto);
    const movil = solicitudDe(leerQr(pc.valor));
    assert.equal(movil.motivo, motivo);
    assert.equal(movil.valor[4], String(4 + i));
    assert.doesNotMatch(movil.valor, /informe|atencion|orden/);
    await assert.rejects(sellarRespuesta(movil.valor, ejemplo), /documento/);
    await assert.rejects(sellarRespuesta(movil.valor, ejemplo, false), /documento/);
    const respuesta = leerQr(await sellarRespuesta(movil.valor, ejemplo, true));
    for (const otro of [texto + "x", texto.replace("orden A", "orden B"), '["informe de prueba"]']) {
      await assert.rejects(pc.recibir(respuesta, otro), /Cambió/);
    }
    const actoDistinto = movil.valor.replace(/^ZP1\.[45]\./, "ZP1.2.");
    await assert.rejects(pc.recibir(await sellarRespuesta(actoDistinto, ejemplo), texto));
    assert.deepEqual(await pc.recibir(respuesta, texto), ejemplo);
    await assert.rejects(pc.recibir(respuesta, texto), /utilizada/);
  }
});

test("la decisión de compartir resultados es expresa, opcional para firmar y vinculada a esa lista", async () => {
  const texto = JSON.stringify({ empresa: "Empresa ficticia", resultados: "Resultado de prueba", informe: "Versión de prueba", anexos: ["Asistencia"] });
  for (const autoriza of [false, true]) {
    const motivo = autoriza ? "informeAnexosConsentimiento" : "informeAnexos";
    const pc = await pedirFirma(motivo, texto, undefined, true);
    const movil = solicitudDe(leerQr("https://localhost/firma-presencial#" + pc.valor));
    assert.equal(movil.decidirResultados, true);
    assert.equal(movil.motivo, motivo);
    assert.equal(movil.numero, pc.numero);
    assert.match(movil.valor, /^ZP2\.[45]\.[A-Za-z0-9_-]{87}$/);
    assert.doesNotMatch(movil.valor, /Empresa|Resultado|Asistencia/);
    await assert.rejects(sellarRespuesta(movil.valor, ejemplo, false, autoriza), /documento/);
    for (const noValida of [undefined, null, 1, "sí", "no"]) {
      await assert.rejects(sellarRespuesta(movil.valor, ejemplo, true, noValida), /resultados/);
    }
    const qr = leerQr(await sellarRespuesta(movil.valor, ejemplo, true, autoriza));
    assert.match(qr, /^ZA2\./);
    assert.doesNotMatch(qr, /Empresa|Resultado|Asistencia/);
    for (const campo of ["Empresa ficticia", "Resultado de prueba", "Versión de prueba", "Asistencia"]) {
      await assert.rejects(pc.recibir(qr, texto.replace(campo, "corrección")), /Cambió/);
    }
    const alterado = Buffer.from(qr.slice(4), "base64url");
    alterado[65 + 12] ^= 1; // Primer byte cifrado después de la clave pública y el IV.
    await assert.rejects(pc.recibir("ZA2." + alterado.toString("base64url"), texto), /no corresponde/);
    const antiguo = movil.valor.replace("ZP2.", "ZP1.");
    const respuestaAntigua = await sellarRespuesta(antiguo, ejemplo, true);
    await assert.rejects(pc.recibir(respuestaAntigua, texto));
    await assert.rejects(pc.recibir(respuestaAntigua.replace("ZA1.", "ZA2."), texto), /no corresponde/);
    assert.equal(pc.autorizaResultados, undefined);
    assert.deepEqual(await pc.recibir(qr, texto), ejemplo);
    assert.equal(pc.autorizaResultados, autoriza);
    await assert.rejects(pc.recibir(await sellarRespuesta(movil.valor, ejemplo, true, !autoriza), texto), /utilizada/);
    assert.equal(pc.autorizaResultados, autoriza);
  }
});

test("una solicitud sin resultados nunca admite autorización y una cancelada no conserva decisión", async () => {
  for (const motivo of ["asistencia", "consentimiento"]) {
    await assert.rejects(pedirFirma(motivo, "Prueba", undefined, true));
  }
  const pc = await pedirFirma("documento", "Prueba");
  assert.equal(pc.decidirResultados, false);
  for (const valor of [false, true]) await assert.rejects(sellarRespuesta(pc.valor, ejemplo, true, valor), /no incluye/);
  const forzada = await sellarRespuesta(pc.valor.replace("ZP1.", "ZP2."), ejemplo, true, true);
  await assert.rejects(pc.recibir(forzada.replace("ZA2.", "ZA1."), "Prueba"));
  assert.deepEqual(await pc.recibir(await sellarRespuesta(pc.valor, ejemplo), "Prueba"), ejemplo);
  assert.equal(pc.autorizaResultados, undefined);
  let reloj = 0;
  for (const cancelar of [true, false]) {
    const otra = await pedirFirma("informeConsentimiento", "Prueba", () => reloj, true);
    const qr = await sellarRespuesta(otra.valor, ejemplo, true, true);
    if (cancelar) otra.cancelar();
    else reloj += DURACION;
    await assert.rejects(otra.recibir(qr, "Prueba"), /venció/);
    assert.equal(otra.autorizaResultados, undefined);
  }
});

test("rechaza otra consulta, fin cambiado, documento corregido, alteración, vencimiento y cancelación", async () => {
  let reloj = 0;
  const pc = await pedirFirma("asistencia", "una", () => reloj);
  const qr = await sellarRespuesta(pc.valor, ejemplo);
  for (const fin of ["asistencia", "documento", "consentimiento"]) {
    const otro = await pedirFirma(fin, "otra");
    await assert.rejects(otro.recibir(qr, "otra"));
  }
  await assert.rejects(pc.recibir(qr, "dos"));
  const alterado = qr.slice(0, 111) + (qr[111] === "A" ? "B" : "A") + qr.slice(112);
  await assert.rejects(pc.recibir(alterado, "una"));
  await assert.rejects(pc.recibir(await sellarRespuesta(pc.valor.replace("ZP1.0.", "ZP1.1."), ejemplo), "una"));
  reloj = DURACION;
  await assert.rejects(pc.recibir(qr, "una"));
  const cancelada = await pedirFirma("documento", "tres");
  cancelada.cancelar();
  await assert.rejects(cancelada.recibir(await sellarRespuesta(cancelada.valor, ejemplo), "tres"));
});
test("no acepta un toque, desbordes o un QR libre y conserva los trazos separados", async () => {
  const pc = await pedirFirma("documento", "lectura");
  for (const vacio of [[], [[]], [[[1,1]]], [[[1,1],[5,5],[14,300]]]]) {
    await assert.rejects(sellarRespuesta(pc.valor, vacio));
  }
  assert.throws(() => solicitudDe("http://localhost/#dato"));
  const puntos = Array.from({length: 1200}, (_, i) => [Math.round(i/5), Math.round(70+44*Math.sin(i/50))]);
  const firma = simplificar([puntos, ejemplo[1]]);
  assert.equal(firma.length, 2);
  assert(firma.flat().length < 190);
  assert.deepEqual(await pc.recibir(leerQr(await sellarRespuesta(pc.valor, firma)), "lectura"), firma);
});

test("el lienzo ampliado conserva la forma al girar y encaja la tinta en el QR anterior", async () => {
  const vertical = marcoFirma(360, 320, []);
  assert.ok(vertical.alto > 225);
  const z = [[[-1, -40], [255, -40], [-1, 168], [255, 168]], [[5, 40], [20, 50]]];
  for (const [w,h] of [[536, 286], [320, 244], [780, 212], [360, 320]]) {
    const { ancho, alto } = marcoFirma(w,h,z);
    assert.ok(Math.abs(ancho / alto - w / h) < 1e-8);
    for (const [x,y] of z.flat()) {
      assert.ok(Math.abs(x - 128) <= ancho / 2 - 1);
      assert.ok(Math.abs(y - 64) <= alto / 2 - 1);
    }
  }
  const pc = await pedirFirma("documento", "Prueba de recuadro");
  const tinta = encajarFirma(z);
  assert.equal(tinta.length, 2);
  assert.ok(Math.abs((tinta[0][1][0] - tinta[0][0][0]) / 127 - 256 / 208) < .01);
  assert.deepEqual(await pc.recibir(leerQr(await sellarRespuesta(pc.valor, tinta)), "Prueba de recuadro"), tinta);
  assert.deepEqual(encajarFirma(ejemplo), ejemplo);
  assert.deepEqual(encajarFirma([[[0, -30],[50, -30],[100, -30]]]), [[[78,64],[128,64],[178,64]]]);
  assert.deepEqual(encajarFirma([[[-3,0],[-3,110],[-3,200]]]), [[[128,0],[128,70],[128,127]]]);
  await assert.rejects(sellarRespuesta(pc.valor,encajarFirma([[[-10,-30]]])));
});
