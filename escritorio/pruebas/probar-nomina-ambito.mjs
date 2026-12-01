import pg from "pg";

const org = "10000000-0000-0000-0000-000000000001";
const empresa = "29100000-0000-0000-0000-000000000100";
const proyecto = "29100000-0000-0000-0000-000000000101";
const sede = "29100000-0000-0000-0000-000000000102";
const inicio = "2026-03-15";
const historica = "29100000-0000-0000-0000-000000000103";

async function conNubeFicticia(fn) {
  const url = new URL(process.env.NUBE_DB);
  if (url.hostname !== "127.0.0.1" || url.pathname !== "/zamorapp_prueba") {
    throw new Error("La prueba de nómina solo admite la base ficticia de Windows CI.");
  }
  const c = new pg.Client({ connectionString: url.href });
  await c.connect();
  try { return await fn(c); } finally { await c.end(); }
}

async function preparar() {
  return conNubeFicticia(async c => {
    await c.query("insert into public.empresas(id,org_id,razon_social,rif,gestiona_proyectos,gestiona_sucursales) values($1,$2,'Empresa ficticia de nómina por contrato','J-291009123',true,true)", [empresa, org]);
    await c.query("insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde) values($1,$2,$3,'QA-EMPRESA-291','Proyecto ficticio','2020-01-01')", [proyecto, org, empresa]);
    await c.query("insert into public.sedes(id,org_id,empresa_id,nombre) values($1,$2,$3,'Sucursal ficticia')", [sede, org, empresa]);
    await c.query("insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos) values($1,$2,$3,'99162291','Ficha anterior','Ficticia')", [historica, org, empresa]);
  });
}

async function elegirFecha(pagina) {
  const campo = pagina.locator("input[name=alta_desde]");
  await campo.fill(inicio);
  // Los eventos sintéticos de fill() no siempre actualizan un date controlado por React.
  await campo.press("ArrowUp");
  await campo.press("ArrowDown");
}

export async function probarNominaAmbito(pagina) {
  const base = new URL(pagina.url()).origin;
  if (base !== "http://127.0.0.1:54332") throw new Error("La prueba exige el Escritorio local.");
  await pagina.goto(base + "/pacientes?nomina=" + empresa);
  await pagina.getByRole("button", { name: "Nuevo paciente" }).click();
  await pagina.locator("select[name=alta_proyecto]").selectOption(proyecto);
  await pagina.locator("select[name=alta_sede]").selectOption(sede);
  await elegirFecha(pagina);
  await pagina.locator("#cedula").fill("V-99160291");
  await pagina.locator("#nombres").fill("Paciente ficticio");
  await pagina.locator("#apellidos").fill("de prueba");
  await pagina.getByRole("button", { name: "Guardar paciente" }).click();
  await pagina.waitForURL(/\/pacientes\/[a-f0-9-]{36}$/, { timeout: 60_000 });

  await pagina.goto(base + "/pacientes/importar?ambito=1&empresa=" + empresa);
  await pagina.locator("select[name=alta_proyecto]").selectOption(proyecto);
  await pagina.locator("select[name=alta_sede]").selectOption(sede);
  await elegirFecha(pagina);
  await pagina.locator('input[type=file]').setInputFiles({
    name: "nomina-ficticia.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("CEDULA;NOMBRE;APELLIDO\n99160291;Existente;De prueba\n99161291;Grupo;Ficticio\n99162291;No sustituir;Ficha histórica"),
  });
  await pagina.getByText("Asignación desde 15/03/2026").waitFor();
  await pagina.getByRole("button", { name: "Importar 3 válidas" }).click();
  await pagina.getByText("1 fichas nuevas y 2 existentes asignadas a la ubicación del grupo.").waitFor({ timeout: 60_000 });

  const dia = await conNubeFicticia(async c => {
    const r = await c.query(
      "select t.id,t.cedula,t.nombres,a.desde::text dia from public.trabajadores t join public.asignaciones_empresa a on a.trabajador_id=t.id where t.empresa_id=$1 and a.proyecto_id=$2 and a.sede_id=$3 order by t.cedula",
      [empresa, proyecto, sede]
    );
    const existente = r.rows.find(fila => fila.id === historica);
    if (r.rowCount !== 3 || !r.rows.some(fila => fila.nombres === "Paciente ficticio")
      || existente?.nombres !== "Ficha anterior" || r.rows.some(fila => fila.dia !== inicio)) {
      throw new Error("El grupo no quedó en un solo contrato o se alteró una ficha existente.");
    }
    await c.query("insert into clinico.consultas(org_id,empresa_id,trabajador_id,estado,fecha) select $1,$2,persona,'cerrada',$3::date from unnest($4::uuid[]) persona", [org, empresa, r.rows[0].dia, r.rows.map(x => x.id)]);
    return r.rows[0].dia;
  });
  for (const [ambito, total] of [["proyecto", "3"], ["general", "0"]]) {
    const q = new URLSearchParams({ ambito, desde: dia, hasta: dia });
    if (ambito === "proyecto") q.set("unidad", proyecto);
    let observado = "sin datos";
    // Las consultas sembradas en la nube se incorporan en el siguiente ciclo de la copia local.
    const limite = Date.now() + 90_000;
    do {
      await pagina.goto(base + "/empresas/" + empresa + "/indicadores?" + q);
      const valor = pagina.locator("dl div").filter({ has: pagina.getByText("Consultas", { exact: true }) }).locator("dd");
      observado = (await valor.textContent({ timeout: 15_000 })).trim();
      if (observado === total) break;
      await new Promise(resolver => setTimeout(resolver, 2500));
    } while (Date.now() < limite);
    if (observado !== total) throw new Error(`Indicador ${ambito}: se esperaba ${total} y se obtuvo ${observado} tras la sincronización`);
  }
  await pagina.goto(base + "/panel");
}

if (process.argv.includes("--preparar")) await preparar();
