// Punto de entrada de la puerta local. La ventana de zamorApp la arranca y la detiene.
import fs from "node:fs";
import path from "node:path";
import { CONFIG } from "./config.mjs";
import { Estado } from "./estado.mjs";
import { Motor } from "./motor.mjs";
import { asegurarPuerto } from "./puerto.mjs";
import { Nube } from "./nube.mjs";
import { ColaEnvios, webDeCola } from "./cola-envios.mjs";
import { Replica } from "./replica.mjs";
import { Bandeja } from "./bandeja.mjs";
import { Bloques } from "./bloques.mjs";
import { abrirRegistro } from "./registro.mjs";
import { Respaldo } from "./respaldo.mjs";
import { crearPuerta } from "./servidor.mjs";

fs.mkdirSync(CONFIG.datos, { recursive: true });

// Si el estado no se puede abrir (la llave de Windows se perdió, p. ej. al cambiar de usuario o de PC),
// se aparta la copia y se empieza de cero: todo vuelve a bajar desde la nube. Nada se borra.
function abrirEstado() {
  try {
    return new Estado(CONFIG.datos, CONFIG.llave);
  } catch (e) {
    const aparte = `${CONFIG.datos}-anterior-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`;
    fs.renameSync(CONFIG.datos, aparte);
    fs.mkdirSync(CONFIG.datos, { recursive: true });
    fs.writeFileSync(path.join(CONFIG.datos, "puerta.log"), `${new Date().toISOString()} [puerta] estado ilegible (${e.message}); la copia anterior quedó en ${aparte}\n`);
    return new Estado(CONFIG.datos, CONFIG.llave);
  }
}
const estado = abrirEstado();
// Con tope de 5 MB (más la copia anterior): antes crecía sin límite
const bitacora = abrirRegistro(path.join(CONFIG.datos, "puerta.log"));
// hora de Windows: solo para leer el registro (ningún plazo se mide con ella)
const registro = (m) => bitacora.write(`${new Date().toISOString()} ${String(m).trimEnd()}\n`);
const motor = new Motor(estado);
motor.registro = registro;
const nube = new Nube(estado, registro);
const replica = new Replica(estado, nube, motor, registro);
const bandeja = new Bandeja(estado, nube, motor, replica, registro);
const cola = new ColaEnvios({ nube, motor, web: webDeCola(CONFIG.nube, process.env.ZAMORAPP_WEB), registro });
const bloques = new Bloques(estado, nube, motor, replica, registro);
// Sincronía completa (la usa el botón «Respaldar ahora» antes de copiar la base)
// Orden: sube filas, baja lo de la nube, suben los adjuntos (después de sus filas, así clinico.adjuntos ya está en la
// nube cuando llega el archivo), salen los correos en cola (su fila y su PDF ya subieron), se reponen bloques y se
// anotan respaldos pendientes
let adjuntos = null; // lo crea la puerta (crearPuerta)
const sincronizarRegistros = async () => {
  await nube.comprobar();
  await bandeja.subir();
  await replica.ciclo();
};
const sincronizar = async () => {
  await sincronizarRegistros();
  await sincronizarArchivosYEnvios();
};
const sincronizarArchivosYEnvios = async () => {
  if (adjuntos) await adjuntos.subir().catch((e) => registro(`[adjuntos] ${e.message}`));
  // Los archivos que la PC aún no tiene (subidos desde la web u otra PC), con tope por ciclo y por día
  if (adjuntos) await adjuntos.bajarPendientes(replica.usuarioSincronia()).catch((e) => registro(`[adjuntos] ${e.message}`));
  await cola.barrer();
  await bloques.reponer(); await respaldo.anotarPendientes();
};
const respaldo = new Respaldo({ estado, nube, motor, replica, registro, sincronizar });

async function principal() {
  motor.avance(1, "Preparando esta PC");
  // Primero el puerto: si lo retiene una puerta anterior, su base también sigue viva y hay que esperarla (o cerrarla)
  // antes de arrancar la base de esta
  await asegurarPuerto(CONFIG.puertoPuerta, { registro });
  // La comprobación de red no depende de PostgreSQL. La puerta espera ambos resultados
  // antes de decidir cómo arranca el reloj y de atender a la aplicación.
  motor.avance(2, "Comprobando servicios locales");
  await Promise.all([nube.comprobar(), motor.iniciar()]);
  motor.avance(98, "Abriendo zamorApp");
  nube.reloj.arranque(nube.enLinea); // arranques seguidos sin nube: parte del plazo sin conexión
  // La app trae grabada la dirección de la puerta: este puerto es fijo (ver puerto.mjs)
  const puerto = CONFIG.puertoPuerta;
  await asegurarPuerto(puerto, { espera: 10_000, registro });
  const origen = process.env.ZAMORAPP_ORIGEN || "http://127.0.0.1:54332";
  const puerta = crearPuerta({ estado, nube, motor, replica, bandeja, cola, bloques, respaldo, origen, control: process.env.ZAMORAPP_CONTROL || "", registro });
  adjuntos = puerta.adjuntos;
  // Si otro lo tomó justo entre la revisión y aquí, se sale con el error claro (la ventana lo muestra)
  puerta.once("error", (e) => { registro(`[puerta] no pudo escuchar en ${puerto}: ${e.code || e.message}`); process.stderr.write(`El puerto ${puerto} se ocupó al arrancar (${e.code || e.message}). Vuelve a abrir zamorApp.\n`); motor.detener(); process.exit(1); });
  puerta.listen(puerto, "127.0.0.1", () => {
    registro(`[puerta] lista en 127.0.0.1:${puerto} (base ${motor.puertoBase}, PostgREST ${motor.puertoPostgrest})`);
    // La ventana lee esta línea para saber el puerto final
    process.stdout.write(`PUERTA_LISTA ${puerto}\n`);
  });
  // Los registros tienen prioridad. Una pasada lenta no arranca otra en paralelo.
  let proximaTarea = 0;
  const ciclo = async () => {
    const inicio = performance.now();
    try {
      await sincronizarRegistros();
      if (performance.now() >= proximaTarea) {
        proximaTarea = performance.now() + CONFIG.cadaTareasSincronia;
        await sincronizarArchivosYEnvios();
        // El ensayo aislado puede tardar. Mantener libre el ciclo de sincronización.
        if (!respaldo.enCurso && respaldo.vencido()) {
          void respaldo.hacer({ sincronizar: false, automatico: true })
            .catch(() => registro("[respaldo] No se completó el ciclo automático."));
        }
      }
    } catch (e) {
      registro("[sincronía] ciclo incompleto (" + (e?.code || e?.name || "error") + ")");
    } finally {
      setTimeout(ciclo, Math.max(500, CONFIG.cadaSincronia - (performance.now() - inicio))).unref?.();
    }
  };
  void ciclo();
}

const salir = () => { motor.detener(); process.exit(0); };
process.on("SIGINT", salir);
process.on("SIGTERM", salir);
process.stdin.on("end", salir); // la ventana cierra la entrada al terminar
process.stdin.resume();

principal().catch((e) => { registro(`[puerta] no arrancó: ${e.stack || e.message}`); process.stderr.write(`${e.message}\n`); motor.detener(); process.exit(1); });
