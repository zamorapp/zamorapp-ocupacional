// Dos pantallas, sin servidor intermediario. La clave privada nunca abandona la consulta.
// La identificación del firmante se hace presencialmente, no mediante un certificado.
export const motivosFirma = {
  asistencia: "Constancia de asistencia",
  consentimiento: "Consentimiento informado",
  documento: "Firma del documento",
  informeConsentimiento: "Consentimiento e informe médico",
  informeAnexos: "Informe y documentos de la consulta",
  informeAnexosConsentimiento: "Consentimiento, informe y documentos",
} as const;
export type MotivoFirma = keyof typeof motivosFirma;
export type Punto = [number, number];
export type Trazos = Punto[][];
export const DURACION = 5 * 60 * 1000;
export const maxPuntos = 190;
const prefijoRespuesta = (decidirResultados: boolean) => decidirResultados ? "ZA2." : "ZA1.";
const curva = { name: "ECDH", namedCurve: "P-256" };
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const leer = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
const bytes = (s: string) => new TextEncoder().encode(s);
// Solo añadir al final. Un lector anterior rechazará el acto desconocido.
const tipos: readonly MotivoFirma[] = [
  "asistencia", "consentimiento", "documento", "informeConsentimiento",
  "informeAnexos", "informeAnexosConsentimiento",
];
export const huella = async (texto: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(texto))), v => v.toString(16).padStart(2, "0")).join("");
const par = () => crypto.subtle.generateKey(curva, false, ["deriveKey"]);
const publica = async (par: CryptoKeyPair) => new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
async function clave(llave: CryptoKey, remoto: Uint8Array<ArrayBuffer>) {
  const otra = await crypto.subtle.importKey("raw", remoto, curva, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: otra }, llave, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export function solicitudDe(codigo: string) {
  // El fragmento no incluye nombres, cédulas, datos de la atención ni el texto.
  const valor = codigo.slice(codigo.lastIndexOf("#") + 1);
  // ZP2 exige una decisión sobre el envío. Una pantalla que solo conoce ZP1 debe rechazarlo.
  if (!/^(?:ZP1\.[0-5]|ZP2\.[2-5])\.[A-Za-z0-9_-]{87}$/.test(valor)) throw Error("Escanea la solicitud de firma que muestra ZamorApp.");
  const pub = leer(valor.split(".")[2]);
  if (pub[0] !== 4) throw Error("Código no válido.");
  const numero = String(new DataView(pub.buffer).getUint32(1) % 1000000).padStart(6, "0");
  return { valor, pub, motivo: tipos[Number(valor[4])], numero, decidirResultados: valor.startsWith("ZP2.") };
}

function validar(trazos: Trazos) {
  const puntos = trazos.flat();
  if (!trazos.length || trazos.length > 25 || puntos.length > maxPuntos || trazos.some(t => !t.length) ||
      puntos.some(([x,y]) => !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 255 || y < 0 || y > 127)) {
    throw Error("Repite la firma con menos trazos.");
  }
  const recorrido = trazos.reduce((s, t) => s + t.slice(1).reduce((d,[x,y],i) => d + Math.hypot(x-t[i][0],y-t[i][1]),0),0);
  if (puntos.length < 3 || recorrido < 12) throw Error("Dibuja tu firma antes de confirmar.");
}

export async function sellarRespuesta(valor: string, trazos: Trazos, aceptaAmbos = false, autorizaResultados?: boolean) {
  const solicitud = solicitudDe(valor);
  if ((solicitud.motivo === "informeAnexos" || solicitud.motivo === "informeAnexosConsentimiento") && aceptaAmbos !== true) {
    throw Error("Revisa cada documento de la lista y confirma si deseas firmarlos juntos.");
  }
  if (solicitud.motivo === "informeConsentimiento" && aceptaAmbos !== true) {
    throw Error("Confirma que leíste el consentimiento y el informe médico y que deseas firmar esta versión.");
  }
  if (solicitud.decidirResultados) {
    if (aceptaAmbos !== true || typeof autorizaResultados !== "boolean") {
      throw Error("Confirma la lectura y decide si autorizas el envío de resultados.");
    }
  } else if (autorizaResultados !== undefined) {
    throw Error("Esta solicitud no incluye una decisión sobre el envío de resultados.");
  }
  validar(trazos);
  // El primer byte de ZA2 y el trazo se cifran y autentican juntos. ZA1 conserva su formato.
  const decision = solicitud.decidirResultados ? [autorizaResultados ? 1 : 0] : [];
  const datos = Uint8Array.from([...decision, ...trazos.flatMap(t => [t.length, ...t.flat()])]);
  const llaves = await par();
  const key = await clave(llaves.privateKey, solicitud.pub);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(solicitud.valor) }, key, datos);
  return prefijoRespuesta(solicitud.decidirResultados) + b64(new Uint8Array([...await publica(llaves), ...iv, ...new Uint8Array(cifrado)]));
}

export async function pedirFirma(motivo: MotivoFirma, contenido: string, reloj = () => performance.now(), decidirResultados = false) {
  const llaves = await par();
  const s = solicitudDe((decidirResultados ? "ZP2." : "ZP1.") + tipos.indexOf(motivo) + "." + b64(await publica(llaves)));
  const prefijo = prefijoRespuesta(s.decidirResultados);
  const resumen = await huella(contenido);
  const limite = reloj() + DURACION;
  let consumida = false;
  let autorizaResultados: boolean | undefined;
  function comprobar() {
    if (consumida || reloj() >= limite) throw Error("La solicitud venció o ya fue utilizada. Genera otra.");
  }
  return {
    ...s, resumen, cancelar: () => { consumida = true; },
    get autorizaResultados() { return autorizaResultados; },
    async recibir(codigo: string, contexto: string) {
      comprobar();
      if (await huella(contexto) !== resumen) throw Error("Cambió el contenido. Hay que volver a leerlo y firmarlo.");
      if (!codigo.startsWith(prefijo) || !/^[A-Za-z0-9_-]{130,690}$/.test(codigo.slice(prefijo.length))) throw Error("No es una respuesta de ZamorApp para esta solicitud.");
      let datos;
      try {
        const r = leer(codigo.slice(prefijo.length));
        const key = await clave(llaves.privateKey, r.slice(0,65));
        datos = new Uint8Array(await crypto.subtle.decrypt({
          name: "AES-GCM", iv: r.slice(65,77), additionalData: bytes(s.valor),
        },key,r.slice(77)));
      } catch { throw Error("Este QR no corresponde a la solicitud activa."); }
      if (s.decidirResultados && datos[0] !== 0 && datos[0] !== 1) throw Error("Falta una decisión válida sobre los resultados.");
      const trazos: Trazos = [];
      for (let i = s.decidirResultados ? 1 : 0; i < datos.length;) {
        const n = datos[i++];
        if (!n || i + n * 2 > datos.length) throw Error("Trazo incompleto.");
        const t: Punto[] = [];
        for (let j=0; j<n; j++) t.push([datos[i++], datos[i++]]);
        trazos.push(t);
      }
      validar(trazos);
      comprobar();
      if (s.decidirResultados) autorizaResultados = datos[0] === 1;
      consumida = true;
      return trazos;
    },
  };
}
export type SolicitudFirma = Awaited<ReturnType<typeof pedirFirma>>;

// Reduce puntos próximos, sin unir los levantamientos del dedo.
export function simplificar(trazos: Trazos) {
  function linea(t: Punto[], e: number): Punto[] {
    if (t.length <= 2) return t;
    const [x,y] = t[0], [a,b] = t[t.length-1];
    const dx=a-x, dy=b-y;
    let max = e, indice = 0;
    for (let i=1;i<t.length-1;i++) {
      const [u,v]=t[i];
      const k = Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(u-x-k*dx,v-y-k*dy);
      if (d>max) { max=d; indice=i; }
    }
    return indice ? [...linea(t.slice(0,indice+1),e).slice(0,-1), ...linea(t.slice(indice),e)] : [t[0],t[t.length-1]];
  }
  for (const tolerancia of [.42,.7,1,1.5,2]) {
    const resultado = trazos.map(t => linea(t,tolerancia));
    if (resultado.flat().length <= maxPuntos) return resultado;
  }
  return trazos;
}

// El lienzo puede ganar espacio por cualquier lado. Al girar el teléfono,
// conserva la escala en ambos ejes y deja dentro todos los trazos anteriores.
export function marcoFirma(ancho: number, alto: number, trazos: Trazos) {
  let mitadX = 130, mitadY = 66;
  for (const linea of trazos) for (const [x,y] of linea) {
    mitadX = Math.max(mitadX, Math.abs(x - 128) + 2);
    mitadY = Math.max(mitadY, Math.abs(y - 64) + 2);
  }
  const unidad = Math.max(2 * mitadX / ancho, 2 * mitadY / alto);
  return { ancho: ancho * unidad, alto: alto * unidad };
}

// Mantiene el formato de los QR y documentos existentes (256 × 128).
// Solo trasladar o reducir la tinta si salió del marco original.
export function encajarFirma(trazos: Trazos): Trazos {
  let izq = Infinity, der = -Infinity, arriba = Infinity, abajo = -Infinity;
  for (const linea of trazos) for (const [x,y] of linea) {
    izq = Math.min(izq,x); der = Math.max(der,x);
    arriba = Math.min(arriba,y); abajo = Math.max(abajo,y);
  }
  if (izq >= 0 && der <= 255 && arriba >= 0 && abajo <= 127) return trazos;
  const escala = Math.min(1, 255 / (der - izq), 127 / (abajo - arriba));
  const centroX = (izq + der) / 2, centroY = (arriba + abajo) / 2;
  return trazos.map(linea => linea.map(([x,y]): Punto => [
    Math.max(0, Math.round(127.5 + (x - centroX) * escala)),
    Math.max(0, Math.round(63.5 + (y - centroY) * escala)),
  ]));
}

export function pintarFirma(c: HTMLCanvasElement, trazos: Trazos, marco = { ancho: 260, alto: 132 }) {
  const g = c.getContext("2d")!;
  g.clearRect(0,0,c.width,c.height);
  g.save();
  g.scale(c.width/marco.ancho,c.height/marco.alto);
  g.translate(marco.ancho/2 - 128, marco.alto/2 - 64);
  g.lineCap = g.lineJoin = "round";
  g.lineWidth = 1.7;
  g.strokeStyle = "#102e55";
  for (const t of trazos) {
    g.beginPath();
    g.moveTo(t[0][0], t[0][1]);
    for (const [x,y] of t) g.lineTo(x,y);
    if (t.length === 1) g.lineTo(t[0][0]+.1,t[0][1]);
    g.stroke();
  }
  g.restore();
}
export function imagenFirma(trazos: Trazos) {
  const canvas=document.createElement("canvas");
  canvas.width=1040; canvas.height=528;
  pintarFirma(canvas,trazos);
  return canvas.toDataURL("image/png");
}
