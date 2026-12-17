// La activación requiere un par elegido por el titular. El programa de instalación no vincula cuentas.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { crearIndice, marcaDrive, sha } from "../escritorio/puerta/referencias-respaldo.mjs";
import { conservarVigentes, nombreCorte, verificarDestino } from "./control-diario.mjs";

function guardar(archivo, valor) {
  const temporal = archivo + "." + randomUUID() + ".tmp";
  try {
    const texto = JSON.stringify(valor);
    fs.writeFileSync(temporal, texto, {flag: "wx", mode: 0o600, flush: true});
    if (sha(fs.readFileSync(temporal)) !== sha(texto)) throw Error();
    fs.renameSync(temporal, archivo);
  } finally { if (fs.existsSync(temporal)) fs.unlinkSync(temporal); }
}

export function indexar(control, local, externo, activar = false) {
  const diaria = path.dirname(externo), privada = path.dirname(diaria);
  const raiz = path.dirname(privada), nombre = path.basename(local);
  if (nombre !== path.basename(externo) || !nombreCorte.test(nombre) ||
      fs.realpathSync(path.dirname(local)) === fs.realpathSync(diaria) ||
      ![local, externo].every(f => fs.lstatSync(f).isFile())) throw Error("Par de archivos incorrecto");
  const trabajo = activar ? control + "." + randomUUID() + ".tmp" : control;
  if (activar) {
    if (fs.existsSync(control)) throw Error("Ya hay un control configurado");
    if (!["Mi unidad", "My Drive"].includes(path.basename(raiz)) ||
        fs.realpathSync(privada) !== path.resolve(privada) || fs.realpathSync(diaria) !== path.resolve(diaria)) throw Error("Usa una carpeta privada de Mi unidad");
    fs.mkdirSync(trabajo, {recursive: true, mode: 0o700});
  }
  try {
    if (activar) guardar(path.join(trabajo, "config.json"), {
      version: 1, nombre: path.basename(privada), privada: marcaDrive(privada),
      diaria: marcaDrive(diaria), raiz: marcaDrive(raiz)
    });
    verificarDestino(trabajo, diaria);
    const id = marcaDrive(externo);
    const indice = crearIndice(fs.readFileSync(local), fs.readFileSync(externo));
    if ("respaldo-" + indice.fecha.slice(0,19).replace(/[T:]/g, "-") + ".json.gz" !== nombre) throw Error("Fecha distinta");
    const archivo = path.join(trabajo, "referencias.json");
    if (fs.existsSync(archivo)) {
      const previa = JSON.parse(fs.readFileSync(archivo, "utf8"));
      const orden = Date.parse(indice.fecha) - Date.parse(previa.fecha);
      if (!Number.isFinite(orden) || orden < 0 || (orden === 0 && previa.digest !== indice.digest)) throw Error("Corte anterior o discrepante");
    }
    verificarDestino(trabajo, diaria);
    if (marcaDrive(externo) !== id) throw Error("Cambió el archivo de Drive");
    guardar(archivo, indice);
    if (activar) fs.renameSync(trabajo, control);
    return {ok:true, corte:indice.fecha, huellas:true, drive:true, enlaces:indice.enlaces.length};
  } finally {
    if (activar && fs.existsSync(trabajo)) {
      for (const f of ["config.json", "referencias.json"]) {
        const archivo = path.join(trabajo, f);
        if (fs.existsSync(archivo)) fs.unlinkSync(archivo);
      }
      fs.rmdirSync(trabajo);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [modo, local, externo] = process.argv.slice(2);
  try {
    if (process.platform !== "win32" || !["--activar", "--verificado"].includes(modo)) throw Error();
    const control = path.join(process.env.LOCALAPPDATA, "zamorApp", "control-respaldo");
    const resultado = indexar(control, local, externo, modo === "--activar");
    if (modo === "--verificado") conservarVigentes(control, path.dirname(local), path.dirname(externo));
    console.log(JSON.stringify(resultado));
  } catch {
    console.log(JSON.stringify({ok:false, aviso:"Revisar perfil, destino, huellas y fecha de la copia diaria."}));
    process.exitCode = 1;
  }
}
