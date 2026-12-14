// Dos pantallas, sin servidor intermediario. La clave privada nunca abandona la consulta.
// La identificación del firmante se hace presencialmente, no mediante un certificado.
export const motivosFirma = {
  asistencia: "Constancia de asistencia",
  consentimiento: "Consentimiento informado",
  documento: "Firma del documento",
  informeConsentimiento: "Consentimiento e informe médico",
} as const;
export type MotivoFirma = keyof typeof motivosFirma;
export type Punto = [number, number];
export type Trazos = Punto[][];
export const DURACION = 5 * 60 * 1000;
export const maxPuntos = 190;
const prefijo = "ZA1.";
const curva = { name: "ECDH", namedCurve: "P-256" };
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const leer = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
const bytes = (s: string) => new TextEncoder().encode(s);
// Códigos estables para las pantallas ya instaladas. Las versiones que solo
// conocen 0, 1 y 2 rechazan el 3 sin convertirlo en otro acto.
const tipos: readonly MotivoFirma[] = ["asistencia", "consentimiento", "documento", "informeConsentimiento"];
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
  if (!/^ZP1\.[0123]\.[A-Za-z0-9_-]{87}$/.test(valor)) throw Error("Escanea la solicitud de firma que muestra ZamorApp.");
  const pub = leer(valor.split(".")[2]);
  if (pub[0] !== 4) throw Error("Código no válido.");
  const numero = String(new DataView(pub.buffer).getUint32(1) % 1000000).padStart(6, "0");
  return { valor, pub, motivo: tipos[Number(valor[4])], numero };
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

export async function sellarRespuesta(valor: string, trazos: Trazos, aceptaAmbos = false) {
  const solicitud = solicitudDe(valor);
  if (solicitud.motivo === "informeConsentimiento" && aceptaAmbos !== true) {
    throw Error("Confirma que leíste el consentimiento y el informe médico y que deseas firmar esta versión.");
  }
  validar(trazos);
  const datos = Uint8Array.from(trazos.flatMap(t => [t.length, ...t.flat()]));
  const llaves = await par();
  const key = await clave(llaves.privateKey, solicitud.pub);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(valor) }, key, datos);
  return prefijo + b64(new Uint8Array([...await publica(llaves), ...iv, ...new Uint8Array(cifrado)]));
}

export async function pedirFirma(motivo: MotivoFirma, contenido: string, reloj = () => performance.now()) {
  const llaves = await par();
  const s = solicitudDe("ZP1." + tipos.indexOf(motivo) + "." + b64(await publica(llaves)));
  const resumen = await huella(contenido);
  const limite = reloj() + DURACION;
  let consumida = false;
  function comprobar() {
    if (consumida || reloj() >= limite) throw Error("La solicitud venció o ya fue utilizada. Genera otra.");
  }
  return {
    ...s, resumen, cancelar: () => { consumida = true; },
    async recibir(codigo: string, contexto: string) {
      comprobar();
      if (await huella(contexto) !== resumen) throw Error("Cambió el contenido. Hay que volver a leerlo y firmarlo.");
      if (!/^ZA1\.[A-Za-z0-9_-]{130,690}$/.test(codigo)) throw Error("No es una respuesta de ZamorApp.");
      let datos;
      try {
        const r = leer(codigo.slice(prefijo.length));
        const key = await clave(llaves.privateKey, r.slice(0,65));
        datos = new Uint8Array(await crypto.subtle.decrypt({
          name: "AES-GCM", iv: r.slice(65,77), additionalData: bytes(s.valor),
        },key,r.slice(77)));
      } catch { throw Error("Este QR no corresponde a la solicitud activa."); }
      const trazos: Trazos = [];
      for (let i = 0; i < datos.length;) {
        const n = datos[i++];
        if (!n || i + n * 2 > datos.length) throw Error("Trazo incompleto.");
        const t: Punto[] = [];
        for (let j=0; j<n; j++) t.push([datos[i++], datos[i++]]);
        trazos.push(t);
      }
      validar(trazos);
      comprobar();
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
