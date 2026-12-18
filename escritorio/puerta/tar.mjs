// Empaquetado ustar mínimo (sin dependencias) para la carpeta de adjuntos dentro del respaldo (fase C.2).
// Es tar estándar: descifrada la copia, Cesar la abre con 7-Zip o con «tar -xf» si alguna vez hace falta a mano.
// Extensión POSIX pax para rutas UTF-8 que no caben en ustar. Solo archivos normales.
import fs from "node:fs";
import path from "node:path";

const BLOQUE = 512;

function campo(b, desde, largo, texto) { b.write(String(texto).slice(0, largo), desde, largo, "utf8"); }
function octal(b, desde, largo, n) { campo(b, desde, largo, n.toString(8).padStart(largo - 1, "0") + "\0"); }


function dividir(ruta) {
  if (Buffer.byteLength(ruta) <= 100) return [ruta, ""];
  for (let i = ruta.lastIndexOf("/"); i > 0; i = ruta.lastIndexOf("/", i - 1)) {
    const nombre = ruta.slice(i + 1), prefijo = ruta.slice(0, i);
    if (Buffer.byteLength(nombre) > 100) break;
    if (Buffer.byteLength(prefijo) <= 155) return [nombre, prefijo];
  }
  return null;
}

const MAX_PAX = 256 * 1024;
function registroRuta(ruta) {
  const dato = Buffer.from(" path=" + ruta + "\n");
  let n = dato.length + 1;
  while (n !== dato.length + String(n).length) n = dato.length + String(n).length;
  if (n > MAX_PAX) throw new Error("Ruta demasiado larga para pax");
  return Buffer.concat([Buffer.from(String(n)), dato]);
}

function leerRuta(fd, pos, tam) {
  if (tam < 9 || tam > MAX_PAX) throw new Error("Tamaño pax no válido");
  const b = Buffer.alloc(tam);
  if (fs.readSync(fd, b, 0, tam, pos) !== tam) throw new Error("Registro pax incompleto");
  const prefijo = String(tam) + " path=";
  const ruta = new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(prefijo.length, -1));
  if (!ruta || !registroRuta(ruta).equals(b)) throw new Error("Ruta pax no válida");
  return ruta;
}

function cabecera([nombre, prefijo], tam, mtime, tipo = "0") {
  const b = Buffer.alloc(BLOQUE);
  campo(b, 0, 100, nombre); octal(b, 100, 8, 0o644); octal(b, 108, 8, 0); octal(b, 116, 8, 0);
  octal(b, 124, 12, tam); octal(b, 136, 12, Math.max(0, Math.floor(mtime / 1000)));
  campo(b, 148, 8, "        "); b.write(tipo, 156, 1); campo(b, 257, 6, "ustar\0"); campo(b, 263, 2, "00");
  campo(b, 345, 155, prefijo);
  let suma = 0; for (const x of b) suma += x;
  campo(b, 148, 8, suma.toString(8).padStart(6, "0") + "\0 ");
  return b;
}

// Lista de archivos (ruta relativa con «/», tamaño) de una carpeta, ordenada: así dos paquetes iguales son iguales
export function listar(carpeta) {
  const salida = [];
  const andar = (dir, rel) => {
    let entradas = [];
    try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { if (!rel && e.code === "ENOENT") return; throw e; }
    for (const e of entradas.sort((a, b) => a.name.localeCompare(b.name))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) andar(path.join(dir, e.name), r);
      else if (e.isFile() && !e.name.endsWith(".tmp") && !e.name.endsWith(".parcial")) {
        const st = fs.statSync(path.join(dir, e.name));
        salida.push({ ruta: r, bytes: st.size, mtime: st.mtimeMs });
      }
    }
  };
  andar(carpeta, "");
  return salida;
}

export async function empaquetar(carpeta, destino) {
  const lista = listar(carpeta);
  const parcial = destino + ".parcial";
  const fd = fs.openSync(parcial, "wx");
  let bytes = 0, completo = false, indice = 0;
  try {
    for (const a of lista) {
      const partes = dividir(a.ruta);
      if (!partes) {
        const pax = registroRuta(a.ruta);
        fs.writeSync(fd, cabecera(["PaxHeaders/" + (++indice), ""], pax.length, a.mtime, "x"));
        fs.writeSync(fd, pax);
        fs.writeSync(fd, Buffer.alloc((BLOQUE - pax.length % BLOQUE) % BLOQUE));
      }
      fs.writeSync(fd, cabecera(partes ?? ["PaxFiles/" + indice, ""], a.bytes, a.mtime));
      const origen = fs.openSync(path.join(carpeta, ...a.ruta.split("/")), "r");
      try {
        const trozo = Buffer.alloc(64 * 1024);
        let leidos = 0, n;
        while ((n = fs.readSync(origen, trozo, 0, trozo.length, null)) > 0) { fs.writeSync(fd, trozo, 0, n); leidos += n; }
        if (leidos !== a.bytes) throw new Error(`El archivo cambió mientras se empaquetaba: ${a.ruta}`);
      } finally { fs.closeSync(origen); }
      const resto = a.bytes % BLOQUE;
      if (resto) fs.writeSync(fd, Buffer.alloc(BLOQUE - resto));
      bytes += a.bytes;
    }
    fs.writeSync(fd, Buffer.alloc(BLOQUE * 2));
    fs.fsyncSync(fd);
    completo = true;
  } finally {
    fs.closeSync(fd);
    if (!completo) fs.rmSync(parcial, { force: true });
  }
  fs.renameSync(parcial, destino);
  return { archivos: lista.length, bytes };
}

// Nombres que Windows no acepta (Analizar): caracteres <>:"|?*, reservados (CON, PRN, AUX, NUL, COM1-9, LPT1-9) y
// los que terminan en punto o espacio. Se saltan y se cuentan; el resto del paquete sigue.
const RESERVADO = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
export function nombreValidoWindows(parte) {
  return !/[<>:"|?*]/.test(parte) && !RESERVADO.test(parte) && !/[. ]$/.test(parte);
}

// Saca los archivos a la carpeta. Nunca pisa uno que ya exista (el disco de la PC manda sobre la copia).
// Devuelve {restaurados, existentes, omitidos}: omitidos = nombres inválidos para Windows o fuera de la carpeta.
export function desempaquetar(archivo, carpeta) {
  const fd = fs.openSync(archivo, "r");
  const cab = Buffer.alloc(BLOQUE);
  fs.mkdirSync(carpeta, { recursive: true });
  const raiz = fs.realpathSync(carpeta);
  let rutaPax = null;
  let pos = 0, restaurados = 0, existentes = 0, omitidos = 0;
  try {
    for (;;) {
      if (fs.readSync(fd, cab, 0, BLOQUE, pos) < BLOQUE) throw new Error("Paquete incompleto");
      if (cab.every((x) => x === 0)) {
        if (rutaPax !== null) throw new Error("Falta archivo después de pax");
        break;
      }
      pos += BLOQUE;
      const texto = (d, l) => cab.toString("utf8", d, d + l).replace(/\0.*$/s, "");
      const nombre = texto(0, 100), prefijo = texto(345, 155), tipo = texto(156, 1);
      const tamTexto = texto(124, 12).trim();
      if (!/^[0-7]+$/.test(tamTexto)) throw new Error(`Paquete dañado: tamaño no válido en el bloque ${pos / BLOQUE - 1}`);
      const tam = parseInt(tamTexto, 8);
      if (rutaPax !== null && tipo !== "0" && tipo !== "") throw new Error("Secuencia pax no válida");
      if (tipo === "x") {
        rutaPax = leerRuta(fd, pos, tam);
        pos += Math.ceil(tam / BLOQUE) * BLOQUE;
        continue;
      }
      const ruta = rutaPax ?? (prefijo ? prefijo + "/" + nombre : nombre);
      rutaPax = null;
      const partes = ruta.split("/");
      const esArchivo = tipo === "0" || tipo === "";
      const valida = esArchivo && partes.every((p) => p && p !== "." && p !== ".." && nombreValidoWindows(p)) && !/[\\\0-\x1f]/.test(ruta);
      if (esArchivo && !valida) omitidos++;
      if (valida) {
        const destino = path.resolve(raiz, ...partes);
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        // El padre real (sin junctions ni enlaces) tiene que seguir dentro de la carpeta (Analizar)
        const padreReal = fs.realpathSync(path.dirname(destino));
        if (padreReal !== raiz && !padreReal.startsWith(raiz + path.sep)) { omitidos++; pos += Math.ceil(tam / BLOQUE) * BLOQUE; continue; }
        if (fs.existsSync(destino)) existentes++;
        else {
          const salida = fs.openSync(`${destino}.tmp`, "w");
          try {
            const trozo = Buffer.alloc(64 * 1024);
            let faltan = tam;
            while (faltan > 0) {
              const n = fs.readSync(fd, trozo, 0, Math.min(trozo.length, faltan), pos + (tam - faltan));
              if (n <= 0) throw new Error(`Paquete incompleto en ${ruta}`);
              fs.writeSync(salida, trozo, 0, n); faltan -= n;
            }
          } finally { fs.closeSync(salida); }
          fs.renameSync(`${destino}.tmp`, destino);
          restaurados++;
        }
      }
      pos += Math.ceil(tam / BLOQUE) * BLOQUE;
    }
  } finally { fs.closeSync(fd); }
  return { restaurados, existentes, omitidos };
}
