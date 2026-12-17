// Respaldo completo de los datos de zamorApp (Supabase) en un archivo .json.gz.
// Uso: DATABASE_URL="postgresql://..." node scripts/respaldo.mjs <carpeta> [<carpeta2> ...]
// Guarda las tablas operativas y de colaboración, más las cuentas de usuario,
// y conserva en cada carpeta los últimos 30 respaldos más uno por mes de los últimos 12 meses.
// Anota cada intento en public.respaldos (la app avisa si pasa un día sin respaldo correcto),
// purga lo temporal vencido (mantenimiento_purgar) y anota el resumen de espacio.
// La estructura está en supabase/migrations.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import pg from "pg";
import { configuracion } from "./conexion-segura.mjs";

import { comprobarArchivos, nombreCorte, sobrantes, verificarDestino } from "./control-diario.mjs";

const control = process.env.ZAMORAPP_CONTROL_RESPALDO;
const OMITIR = new Set(["public.cie10"]); // catálogo fijo, se recarga con cargar-cie10.mjs
// El pooler de Supabase a veces corta la conexión (ECONNRESET): se reintenta con espera creciente
const INTENTOS = 3;
const ESPERA_MS = Number(process.env.RESPALDO_ESPERA_MS ?? 30_000);
const carpetas = process.argv.slice(2);
if (!carpetas.length) throw new Error("Indica al menos una carpeta de destino");

let cliente = null;
let datos, filas, ultimoError, intentos = 0;
for (let intento = 1; intento <= INTENTOS && !datos; intento++) {
  intentos = intento;
  try {
    ({ datos, filas } = await leerBase());
  } catch (e) {
    ultimoError = e;
    await cerrar();
    console.error(`Intento ${intento} de ${INTENTOS}: no se pudo leer la base (${e.message})`);
    if (intento < INTENTOS) await new Promise((r) => setTimeout(r, ESPERA_MS * intento));
  }
}
if (!datos) {
  await anotar({ estado: "fallo", detalle: `No se pudo leer la base tras ${INTENTOS} intentos: ${ultimoError.message}` });
  await cerrar();
  throw ultimoError;
}

const comprimido = zlib.gzipSync(JSON.stringify(datos));
const archivo = `respaldo-${datos.fecha.slice(0, 19).replace(/[T:]/g, "-")}.json.gz`;
const guardados = [];
const errores = [];
const tablasLeidas = Object.keys(datos.tablas).length;
for (const carpeta of carpetas) {
  try {
    if (control && carpeta !== carpetas[0]) verificarDestino(control, carpeta);
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, archivo), comprimido, { flag: "wx" });
    verificar(path.join(carpeta, archivo));
    guardados.push(carpeta);
  } catch (e) {
    errores.push(`${carpeta}: ${e.message}`);
  }
}
// Puesta al día: los respaldos que quedaron solo en la PC (Drive aún no montado al encender) suben a las demás carpetas
let puestosAlDia = 0;
if (guardados.includes(carpetas[0])) {
  for (const carpeta of guardados.slice(1)) {
    try {
      const ya = new Set(fs.readdirSync(carpeta));
      for (const f of fs.readdirSync(carpetas[0]).filter((f) => /^respaldo-.*\.json\.gz$/.test(f) && !ya.has(f))) {
        if (control) verificarDestino(control, carpeta);
        fs.copyFileSync(path.join(carpetas[0], f), path.join(carpeta, f), fs.constants.COPYFILE_EXCL);
        puestosAlDia++;
      }
    } catch (e) {
      errores.push(`${carpeta} (puesta al día): ${e.message}`);
    }
  }
}
if (control && guardados.length === 2) {
  try {
    await comprobarArchivos(control, carpetas[1], fs.readdirSync(carpetas[0]).filter(n => nombreCorte.test(n)));
    if (!fs.readFileSync(path.join(carpetas[1], archivo)).equals(comprimido)) throw Error();
  } catch { errores.push("Pendiente comprobar la copia diaria en Drive."); }
}
// Con control, la retención se aplica después de probar el corte y los adjuntos.
for (const carpeta of (control ? [] : guardados)) {
  try {
    for (const f of sobrantes(fs.readdirSync(carpeta))) fs.unlinkSync(path.join(carpeta, f));
  } catch (e) {
    errores.push(`${carpeta} (retención): ${e.message}`);
  }
}

// Si respaldo.ps1 no pudo poner al día los programas del respaldo, el Inicio lo muestra en amarillo: una copia atrasada
// repite errores ya arreglados (la prueba de restauración falló del 6 al 13-nov con scripts del 5-nov sin que nadie lo viera)
const avisoScripts = (process.env.ZAMORAPP_AVISO_SCRIPTS ?? "").trim().slice(0, 400);
if (avisoScripts) errores.push(avisoScripts);

// ok: en la PC y en la copia externa; aviso: solo en una carpeta (Google Drive cerrado o con error); fallo: en ninguna
const estado = guardados.length === 0 ? "fallo" : guardados.length < 2 || errores.length ? "aviso" : "ok";
const detalle = [...errores, ...(carpetas.length < 2 ? ["Google Drive no estaba abierto: el respaldo quedó solo en la PC y subirá a Drive en el próximo"] : [])].join(" · ");
await anotar({ estado, archivo, tamano_kb: Math.round(comprimido.length / 1024), tablas: Object.keys(datos.tablas).length, filas, destinos: guardados.length, detalle });

let mantenimiento = "";
try {
  const c = await conectado();
  const { rows: [p] } = await c.query("select public.mantenimiento_purgar() as r");
  const { rows: [r] } = await c.query("select public.mantenimiento_resumen() as r");
  mantenimiento = ` · mantenimiento ${JSON.stringify({ ...p.r, ...r.r })}`;
} catch (e) {
  mantenimiento = ` · mantenimiento no disponible (${e.message})`;
}
await cerrar();
console.log(`Respaldo ${archivo} (${estado}): ${Object.keys(datos.tablas).length} tablas, ${filas} filas, ${(comprimido.length / 1024).toFixed(0)} KB en ${guardados.length} carpeta(s)${intentos > 1 ? ` tras ${intentos} intentos` : ""}${puestosAlDia ? ` · ${puestosAlDia} respaldo(s) anteriores subidos a Drive` : ""}${detalle ? ` · ${detalle}` : ""}${mantenimiento}`);
if (estado === "fallo") process.exitCode = 1;

// Tablas operativas, de colaboración y de cuentas de usuario.
async function leerBase() {
  const c = await conectado();
  const { rows: tablas } = await c.query(
    `select table_schema || '.' || table_name as nombre from information_schema.tables
     where table_type = 'BASE TABLE' and (table_schema in ('public', 'clinico', 'colaboracion')
       or (table_schema = 'auth' and table_name in ('users', 'identities'))
       -- Bloques de números de historia de cada equipo: sin ellos, una PC restaurada podría repetir números
       or (table_schema = 'sync' and table_name = 'bloques'))
     order by 1`,
  );
  const datos = { fecha: new Date().toISOString(), tablas: {} };
  let filas = 0;
  for (const { nombre } of tablas) {
    if (OMITIR.has(nombre)) continue;
    const [esquema, tabla] = nombre.split(".");
    const { rows } = await c.query(`select coalesce(json_agg(t), '[]') as filas from "${esquema}"."${tabla}" t`);
    datos.tablas[nombre] = rows[0].filas;
    filas += rows[0].filas.length;
  }
  return { datos, filas };
}

// Conexión viva (abre una nueva si la anterior se cortó). Sin el manejador de 'error', un corte
// del pooler mientras el cliente está ocioso tumba el proceso («Unhandled 'error' event»).
async function conectado() {
  if (cliente) return cliente;
  const c = new pg.Client({ ...configuracion(process.env.DATABASE_URL), connectionTimeoutMillis: 30_000 });
  c.on("error", (e) => {
    console.error(`La base cortó la conexión: ${e.message}`);
    if (cliente === c) cliente = null;
  });
  await c.connect();
  cliente = c;
  return c;
}

async function cerrar() {
  const c = cliente;
  cliente = null;
  await c?.end().catch(() => {});
}

// Anota el intento en public.respaldos para que la app muestre el estado; si la tabla aún no existe, sigue
// Con dos intentos: si el corte fue lo que hizo fallar el respaldo, la segunda conexión suele entrar
async function anotar(r) {
  for (let intento = 1; intento <= 2; intento++) {
    try {
      const c = await conectado();
      await c.query(
        `insert into public.respaldos (estado, archivo, tamano_kb, tablas, filas, destinos, detalle, equipo)
         values ($1, $2, $3, $4, $5, $6, left(nullif($7, ''), 2000), $8)`,
        [r.estado, r.archivo ?? null, r.tamano_kb ?? null, r.tablas ?? null, r.filas ?? null, r.destinos ?? 0, r.detalle ?? "", os.hostname()],
      );
      return;
    } catch (e) {
      await cerrar();
      console.error(`No se pudo anotar el respaldo en la base: ${e.message}`);
    }
  }
}

// Relee el archivo recién escrito: si no descomprime o no trae todas las tablas, esa copia no cuenta como guardada
function verificar(ruta) {
  const leido = JSON.parse(zlib.gunzipSync(fs.readFileSync(ruta)));
  if (Object.keys(leido.tablas ?? {}).length !== tablasLeidas) throw new Error("el archivo guardado no se pudo verificar");
}
