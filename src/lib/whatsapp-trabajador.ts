// Documentos personales que el servicio médico manda al teléfono del trabajador por WhatsApp (enlace /t/<token>, 7 días).
// Lo usan la barra de impresión (cliente) y la acción del servidor; la base repite las mismas reglas
// (migraciones 20261030891000_enlaces_trabajador.sql y 20261030896000_enlaces_trabajador_paquete.sql).
// Un envío = un enlace con los documentos que el médico marca. Los clínicos (clinico: true) exigen la consulta firmada y
// piden al abrirlos los 4 últimos dígitos de la cédula; las hojas educativas no.
import type { DatosConsulta } from "@/lib/consultas-tipos";

export const DOCS_TRABAJADOR = {
  recipe: { nombre: "tratamiento e indicaciones", corto: "Tratamiento e indicaciones", clinico: true },
  "informe-trabajador": { nombre: "informe médico", corto: "Informe médico", clinico: true },
  informe: { nombre: "informe completo de consulta", corto: "Informe completo de consulta", clinico: true },
  preoperatoria: { nombre: "evaluación preoperatoria", corto: "Evaluación preoperatoria", clinico: true },
  constancia: { nombre: "constancia de aptitud", corto: "Constancia de aptitud", clinico: true },
  atencion: { nombre: "constancia de atención médica", corto: "Constancia de atención", clinico: true },
  certificado: { nombre: "certificado de salud", corto: "Certificado de salud", clinico: true },
  reposo: { nombre: "reposo médico", corto: "Reposo médico", clinico: true },
  orden: { nombre: "orden de exámenes", corto: "Orden de exámenes", clinico: true },
  oam: { nombre: "orden de atención médica ocupacional", corto: "Orden de atención ocupacional", clinico: true },
  referencia: { nombre: "referencia médica", corto: "Referencia", clinico: true },
  libre: { nombre: "informe médico personalizado", corto: "Informe médico personalizado", clinico: true },
  "recomendaciones-laborales": { nombre: "recomendaciones y limitaciones laborales", corto: "Recomendaciones y limitaciones laborales", clinico: true },
  reubicacion: { nombre: "recomendación de reubicación laboral", corto: "Reubicación laboral", clinico: true },
  "control-ta": { nombre: "hoja de control de la tensión arterial", corto: "Control de tensión", clinico: false },
  dieta: { nombre: "plan de alimentación", corto: "Plan de alimentación", clinico: false },
  bienestar: { nombre: "hoja de recomendaciones de bienestar", corto: "Recomendaciones de bienestar", clinico: false },
} as const;
export type DocTrabajador = keyof typeof DOCS_TRABAJADOR;
export const esDocTrabajador = (t: string): t is DocTrabajador => Object.hasOwn(DOCS_TRABAJADOR, t);
export const GRUPOS_DOCUMENTOS = [
  { titulo: "Órdenes, exámenes y referencias", documentos: ["orden", "referencia", "oam", "preoperatoria"] },
  { titulo: "Tratamiento y seguimiento", documentos: ["recipe", "control-ta"] },
  { titulo: "Informes, constancias y reposos", documentos: ["informe-trabajador", "informe", "libre", "atencion", "constancia", "certificado", "reposo"] },
  { titulo: "Recomendaciones y medidas ocupacionales", documentos: ["recomendaciones-laborales", "reubicacion"] },
  { titulo: "Alimentación y bienestar", documentos: ["dieta", "bienestar"] },
] as const satisfies readonly { titulo: string; documentos: readonly DocTrabajador[] }[];

export function numeroVersion(v: string | undefined): number | undefined {
  return typeof v === "string" && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : undefined;
}

export type TipoSeleccion = "referencia" | "orden";
export type DocumentoSeleccionable = { indice: number; nombre: string; detalle?: string | null };
export function opcionesPorDocumento(d: Pick<DatosConsulta, "interconsultas" | "paraclinicos">): Record<TipoSeleccion, DocumentoSeleccionable[]> {
  return {
    referencia: d.interconsultas.flatMap((r, indice) => r.especialidad?.trim()
      ? [{ indice, nombre: r.especialista?.nombre ? `${r.especialidad} · ${r.especialista.nombre}` : r.especialidad, detalle: r.motivo }]
      : []),
    orden: d.paraclinicos.map((e, indice) => ({ indice, nombre: e.nombre, detalle: e.grupo })),
  };
}

export function seleccionImpresion(valor: string | undefined): Set<number> | null {
  if (typeof valor !== "string" || valor.length > 4000 || !/^\d{1,6}(,\d{1,6})*$/.test(valor)) return null;
  return new Set(valor.split(",").map(Number));
}

export function recomendacionesLaborales(d: Pick<DatosConsulta, "aptitud" | "recomendacionesTrabajador" | "reubicacion">) {
  const recomendaciones = [...new Set([d.recomendacionesTrabajador.trim(), d.aptitud.observacion.trim()].filter(Boolean))];
  const limitaciones = [...new Set(d.aptitud.limitaciones.map((l) => l.trim()).filter(Boolean))];
  const medidas = d.reubicacion.activa ? d.reubicacion.restricciones.trim() : "";
  return { recomendaciones, limitaciones, medidas, tieneContenido: Boolean(recomendaciones.length || limitaciones.length || medidas) };
}

export const DIAS_ENLACE_TRABAJADOR = 7;

// Opciones de la página que viajan al PDF (lo que el médico eligió en pantalla). Solo claves conocidas y valores simples:
// la ruta la vuelve a validar la base.
// c = textos que el médico editó en la hoja (dieta, bienestar), codificados por la propia hoja (#256)
const CLAVES: Record<string, RegExp> = {
  dx: /^[A-Za-z0-9,._-]{1,120}$/,
  sin: /^[A-Za-z0-9,._-]{1,120}$/,
  dias: /^[A-Za-z0-9,._-]{1,120}$/,
  plan: /^[A-Za-z0-9,._-]{1,120}$/,
  dieta: /^[A-Za-z0-9,._-]{1,120}$/,
  tema: /^[A-Za-z0-9,._-]{1,120}$/,
  c: /^[A-Za-z0-9_-]{1,8000}$/,
};
export function consultaSegura(busqueda: string): string {
  const entrada = new URLSearchParams(busqueda);
  const salida = new URLSearchParams();
  for (const [c, patron] of Object.entries(CLAVES)) {
    const v = entrada.get(c);
    if (v && patron.test(v)) salida.set(c, v);
  }
  const q = salida.toString();
  return q ? `?${q}` : "";
}

// Celular venezolano (0414…, 414…, +58 414…) o internacional con código de país; null si no sirve para WhatsApp
export function telefonoTrabajador(t: string | null | undefined): string | null {
  if (typeof t !== "string") return null;
  // El portapapeles de un teléfono puede incluir espacios estrechos y marcas
  // de dirección. No juntar números, extensiones ni texto pegado por error.
  const entrada = t.replace(/[\s\u200e\u200f().\-‐‑–]/gu, "");
  if (!/^\+?\d+$/.test(entrada)) return null;
  const internacional = /^(?:\+|00)/.test(entrada);
  let d = entrada.replace(/^(?:\+|00)/, "");
  if (!internacional && /^0?[24]\d{9}$/.test(d)) d = "58" + d.replace(/^0/, "");
  // Aceptar también +58 (0)414 y 0058 0414. WhatsApp necesita solo dígitos.
  if (/^580[24]\d{9}$/.test(d)) d = "58" + d.slice(3);
  if (d.startsWith("58")) return /^58[24]\d{9}$/.test(d) ? d : null;
  return /^[1-9]\d{9,14}$/.test(d) ? d : null;
}

export function destinoConfirmado(telefono: string, confirmado: string | null) {
  const destino = telefonoTrabajador(telefono);
  return destino && destino === confirmado ? destino : null;
}

export function chatTrabajador(destino: string, texto: string) {
  // Nunca recurrir a un selector de contactos con un enlace clínico.
  if (telefonoTrabajador("+" + destino) !== destino) throw Error("Revisa el celular del trabajador.");
  return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
}

export const mostrarTelefono = (d: string) => (d.startsWith("58") && d.length === 12 ? `0${d.slice(2, 5)}-${d.slice(5)}` : `+${d}`);

const enLista = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

export function mensajeTrabajador(nombre: string, servicio: string, docs: DocTrabajador[]) {
  const primerNombre = nombre.trim().split(/\s+/)[0] ?? "";
  const cedula = docs.some((d) => DOCS_TRABAJADOR[d].clinico) ? " Para abrir los documentos médicos te pedirá los 4 últimos dígitos de tu cédula." : "";
  const que = docs.length === 1 ? `tu ${DOCS_TRABAJADOR[docs[0]].nombre}` : `tus documentos: ${enLista(docs.map((d) => DOCS_TRABAJADOR[d].nombre))}`;
  return `Hola ${primerNombre}, ${servicio} te envía ${que}. Ábrelos y guárdalos en tu teléfono (el enlace dura ${DIAS_ENLACE_TRABAJADOR} días).${cedula}`;
}

// Frases que rotan al pie del mensaje (Configuración › Listas › «Frases para el trabajador», migración 20261030907000).
// Cada envío de la organización toma la siguiente en orden; el médico la cambia («Otra frase»), la edita o la quita.
export const LISTA_FRASES = "frase_trabajador";
export const MAX_FRASE = 300;
export const FRASES_POR_TANDA = 12;
export type Frase = { texto: string; autor: string | null };
export const textoFrase = (f: Frase) => `✨ ${f.texto.trim()}${f.autor ? ` (${f.autor.trim()})` : ""}`;
// Posición de la primera frase de la tanda: avanza con cada envío y da la vuelta al llegar al final
export const inicioFrases = (enviados: number, total: number) => (total > 0 ? ((enviados % total) + total) % total : 0);
// Texto final de WhatsApp: saludo, enlace y, si hay, la frase en un párrafo aparte
export function textoWhatsApp(saludo: string, enlace: string, frase?: string) {
  const f = frase?.trim().slice(0, MAX_FRASE);
  return f ? `${saludo} ${enlace}\n\n${f}` : `${saludo} ${enlace}`;
}
// Opciones que el médico eligió en cada hoja de esta consulta (esquemas de dieta, temas, cambios ?c=…): la página de
// impresión las recuerda en este navegador para que, al enviar varios documentos juntos, cada uno salga como lo dejó.
export const claveOpciones = (consultaId: string, tipo: string, version?: number | null) =>
  `zamorapp:hoja:${consultaId}:${tipo}${version ? `:${version}` : ""}`;

export type EnlaceEnviado = {
  recibidoEn: string | null;
  pdfEntregadoEn: string | null;
  id: string;
  paquete: string | null;
  documento: DocTrabajador;
  telefono: string;
  creado: string;
  vence: string;
  anulado: boolean;
  aperturas: number;
  conCambios: boolean;
  fallos: number;
};

// Envío agrupado (un enlace con uno o más documentos)
export type EnvioTrabajador = { paquete: string; telefono: string; creado: string; vence: string; docs: EnlaceEnviado[] };
