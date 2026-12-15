import assert from "node:assert/strict";

// El ensayo rápido coteja estos mismos títulos con la ficha antes de construir el instalador.
export const pasosCompresa = ["Envuelva la compresa", "Aplique y revise la piel", "Retire y descanse"];

export async function probarAjustesConsulta(pagina) {
  const consulta = "40000000-0000-0000-0000-00000000000f";
  const base = new URL(pagina.url()).origin;
  const url = `${base}/atencion/${consulta}?paso=antecedentes`;
  await pagina.goto(url, { waitUntil: "domcontentloaded" });
  await pagina.waitForFunction(() => [...document.querySelectorAll("button")].some((b) =>
    b.textContent.includes("Otro antecedente") && Object.keys(b).some((k) => k.startsWith("__reactFiber"))));
  await pagina.getByRole("checkbox", { name: "Neurológicos", exact: true }).check();
  await pagina.getByRole("textbox", { name: "Detalles de Neurológicos" }).fill("Antecedente ficticio");
  await pagina.getByRole("checkbox", { name: "Hospitalizaciones", exact: true }).check();
  await pagina.getByRole("textbox", { name: "Detalles de Hospitalizaciones" }).fill("Ingreso ficticio de prueba");
  const antecedenteLibre = pagina.getByRole("textbox", { name: "Otro antecedente personal" });
  if (!(await antecedenteLibre.count())) await pagina.getByRole("button", { name: "Otro antecedente", exact: true }).click();
  await antecedenteLibre.first().fill("Otro antecedente ficticio");

  await pagina.getByRole("tab", { name: /Diagnóstico/ }).click();
  const diagnostico = pagina.getByRole("tabpanel").filter({ hasText: "Diagnósticos (CIE-10)" });
  await diagnostico.getByRole("button", { name: "Agregar diagnóstico", exact: true }).click();
  const buscador = diagnostico.getByPlaceholder("Escribe el diagnóstico o el código…").last();
  await buscador.fill("venosa insuficiencia");
  const lista = diagnostico.getByRole("listbox");
  await lista.getByText("Mis diagnósticos", { exact: true }).waitFor();
  await lista.getByText("CIE-10", { exact: true }).waitFor();
  await lista.getByRole("option", { name: /Insuficiencia venosa de prueba/ }).waitFor();
  await buscador.fill("I872");
  await lista.getByRole("option", { name: /I87\.2.*perif[eé]rica/i }).click();
  await pagina.getByRole("button", { name: "Guardar", exact: true }).click();
  await pagina.getByRole("button", { name: "Guardado", exact: true }).waitFor();
  await pagina.goto(url, { waitUntil: "domcontentloaded" });
  assert.equal(await pagina.getByRole("textbox", { name: "Detalles de Hospitalizaciones" }).inputValue(), "Ingreso ficticio de prueba");
  assert.equal(await antecedenteLibre.first().inputValue(), "Otro antecedente ficticio");

  const temas = ["venas", "esguince-tobillo-derecho", "esguince-tobillo-izquierdo", "crioterapia-trauma",
    "evaluacion-preempleo", "evaluacion-periodica", "evaluacion-prevacacional", "evaluacion-postvacacional",
    "evaluacion-egreso", "evaluacion-reintegro", "evaluacion-cambio-puesto"];
  await pagina.goto(`${base}/imprimir/bienestar/${consulta}?tema=${temas.join(",")}`, { waitUntil: "domcontentloaded" });
  for (const tema of temas) await pagina.locator(`[data-prueba="tema-${tema}"]`).waitFor();
  const frio = pagina.locator('[data-prueba="tema-crioterapia-trauma"]');
  for (const paso of pasosCompresa) {
    await frio.getByText(paso, { exact: true }).waitFor();
  }
  assert.ok(await frio.locator("svg").count() >= 3);

  await pagina.getByRole("searchbox", { name: "Buscar temas de bienestar" }).fill("esguinse rodila");
  await pagina.getByRole("checkbox", { name: "Esguince de rodilla", exact: true }).click();
  await pagina.locator('[data-prueba="tema-esguince-rodilla"]').waitFor();
  await pagina.getByRole("searchbox", { name: "Buscar temas de bienestar" }).fill("tendinitis hombro");
  await pagina.getByRole("checkbox", { name: /Lesión del manguito rotador/ }).click();
  await pagina.locator('[data-prueba="tema-manguito-rotador"]').waitFor();
}
