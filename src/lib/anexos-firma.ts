import type { DatosDocumento } from "./documentos";
import { esParticular } from "./particulares";
import { tieneTratamiento } from "./recipe";
import { recomendacionesLaborales, type DocTrabajador } from "./whatsapp-trabajador";

// Un anexo de firma es una impresión de esta atención, nunca otro expediente,
// una guía genérica, una versión histórica ni un archivo subido por el paciente.
const tipos = [
  "atencion", "constancia", "recipe", "orden", "referencia", "reposo",
  "reubicacion", "recomendaciones-laborales", "certificado", "preoperatoria",
  "oam", "informe-trabajador", "libre",
] as const satisfies readonly DocTrabajador[];
// La historia de una atención es de uso clínico. No se añade a DocTrabajador
// ni a la lista de hojas que se pueden compartir por enlace o con la empresa.
export const HISTORIA_CONSULTA = "historia-consulta";
export type TipoAnexoFirma = (typeof tipos)[number] | typeof HISTORIA_CONSULTA;
export const rutaCierreFirma = (consulta: string) =>
  `/imprimir/informe/${consulta}?clinica=1&firmar=atencion,${HISTORIA_CONSULTA}`;

// Ningún parámetro de diagnóstico adicional, copias de empresa, versiones,
// borradores o enlaces de otros documentos se admite en la ruta conjunta.
export function rutaFirmaConjunta(tipo: string, consulta: Record<string, unknown>) {
  return tipo === "informe" && consulta.clinica === "1" &&
    Object.entries(consulta).every(([k, v]) => ["clinica", "firmar", "impreso", "sin", "rev"].includes(k) && typeof v === "string");
}

export function anexosDisponibles(
  { datos, motivo, empresa }: Pick<DatosDocumento, "datos" | "motivo" | "empresa">,
  recipeCompleto: boolean,
): TipoAnexoFirma[] {
  if (datos.estado !== "firmada") return [];
  const laboral = !!empresa && !esParticular(empresa);
  const disponibles: Record<TipoAnexoFirma, boolean> = {
    atencion: true,
    [HISTORIA_CONSULTA]: true,
    constancia: !!datos.aptitud.clasificacion,
    recipe: tieneTratamiento(datos) && recipeCompleto,
    orden: datos.paraclinicos.some(p => p.nombre.trim()),
    referencia: datos.interconsultas.some(r => r.especialidad.trim()),
    reposo: datos.reposo.activo && !!datos.reposo.desde && !!datos.reposo.hasta,
    reubicacion: laboral && datos.reubicacion.activa,
    "recomendaciones-laborales": laboral && recomendacionesLaborales(datos).tieneContenido,
    certificado: !!(datos.sano || datos.conclusiones.trim() || datos.aptitud.clasificacion),
    preoperatoria: /preoper/i.test(motivo?.nombre ?? datos.motivoTexto),
    oam: laboral && motivo?.grupo === "preventivo",
    "informe-trabajador": true,
    libre: !!datos.informeLibre.cuerpo.trim(),
  };
  const orden: TipoAnexoFirma[] = [tipos[0], HISTORIA_CONSULTA, ...tipos.slice(1)];
  return orden.filter(t => disponibles[t]);
}

// La URL solo indica qué hojas se solicitan. Las opciones presentes y sus
// títulos se determinan en el servidor con la misma consulta del informe.
export function seleccionFirma(valor: unknown, disponibles: readonly TipoAnexoFirma[]): TipoAnexoFirma[] | null {
  if (valor === undefined) return [];
  if (typeof valor !== "string" || !valor || valor.length > 256) return null;
  const pedidos = valor.split(",");
  const elegidos = disponibles.filter(t => pedidos.includes(t));
  // No omitir silenciosamente hojas repetidas, desconocidas o sin contenido.
  if (elegidos.length !== pedidos.length) return null;
  return elegidos;
}
