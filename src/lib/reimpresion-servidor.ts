import "server-only";
import { crearClienteServidor } from "@/lib/supabase/server";
import { leerConsultaParaDocumento } from "./consultas";
import { accesoInformePrivado } from "./material-informe-servidor";
import { copiasDeConsulta, fotosPosteriores, type TipoFirmado } from "./reimpresion";
import type { Sesion } from "./sesion";
import type { DatosDocumento } from "./documentos";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const idDeImpresion = (id: unknown): id is string => typeof id === "string" && uuid.test(id);

// Ninguna URL de Storage sale en el listado. Al abrir un archivo se vuelven a
// comprobar la sesión, el autor y la revisión con los registros del servicio.
export async function archivoDeFirma(sesion: Sesion, d: DatosDocumento, vista?: TipoFirmado) {
  const { id, revision, estado } = d.datos;
  const { id: trabajador, empresaId } = d.trabajador;
  const org = sesion.orgId;
  if (!org || !idDeImpresion(id) || !idDeImpresion(trabajador) || !sesion.usuarioId ||
      d.impreso.historica || !accesoInformePrivado(sesion, d)) return null;
  const vigente = await leerConsultaParaDocumento(id);
  if (!vigente || vigente.fila.org_id !== org || vigente.fila.trabajador_id !== trabajador ||
      vigente.fila.empresa_id !== empresaId || vigente.fila.revision !== revision || vigente.fila.estado !== estado) return null;
  const sb = await crearClienteServidor();
  const consulta = () => sb.from("adjuntos").select("id,nombre,tipo_mime,consulta_id,descripcion,ruta,creado_en", { count: "exact" })
    .eq("org_id", org).eq("trabajador_id", trabajador);
  const [copias, imagenes] = await Promise.all([
    consulta().is("consulta_id", null).eq("tipo_mime", "application/pdf").like("nombre", "ejemplar-%-" + id + "-r%.pdf"),
    consulta().eq("consulta_id", id).in("tipo_mime", ["image/jpeg", "image/png"]),
  ]);
  if (copias.error || !copias.data || copias.count !== copias.data.length ||
      imagenes.error || !imagenes.data || imagenes.count !== imagenes.data.length) return null;
  const archivos = [...copias.data, ...imagenes.data];
  const posibles = Array.from(new Set<number>(copias.data.map(a => Number(/-r([1-9]\d{0,5})-/.exec(a.nombre)?.[1]))
    .filter(n => n > 0 && n < revision)));
  const anteriores: number[] = [];
  for (const n of posibles) {
    const version = await leerConsultaParaDocumento(id, n);
    const c = version?.fila;
    if (version?.archivoId && c && c.empresa_id === empresaId && c.org_id === org && c.trabajador_id === trabajador &&
      c.estado === "firmada" && c.firma_origen !== "same" && c.revision === n &&
      accesoInformePrivado(sesion, { medicoId: c.medico_id, firmadaEnSame: null })) anteriores.push(n);
  }
  return { archivos, lista: copiasDeConsulta(archivos, org, trabajador, id, revision, estado === "firmada", anteriores, vista) };
}

export async function abrirEjemplar(sesion: Sesion, d: DatosDocumento, id: string, posteriores: boolean) {
  if (!idDeImpresion(id)) return null;
  const privado = await archivoDeFirma(sesion, d);
  const copia = privado?.lista.find(a => a.id === id);
  const original = privado?.archivos.find(a => a.id === id);
  if (!privado || !copia || !original || (posteriores && !copia.fotos)) return null;
  const version = await leerConsultaParaDocumento(d.datos.id, copia.revision);
  if (!version) return null;
  const fotos = posteriores ? fotosPosteriores(privado.archivos, d.datos.id, copia.creada, sesion.orgId!, d.trabajador.id) : [];
  if (new Set([original, ...fotos].map(a => a.ruta)).size !== 1 + fotos.length) return null;
  const sb = await crearClienteServidor();
  const { data, error } = await sb.storage.from("adjuntos").createSignedUrls([original, ...fotos].map(a => a.ruta), 300);
  if (error || !data) return null;
  const urls = new Map<string, string>(data.flatMap(r => r.path && r.signedUrl ? [[r.path, r.signedUrl] as const] : []));
  if ([original, ...fotos].some(a => !urls.has(a.ruta))) return null;
  const auditoria = await sb.rpc("registrar_acceso", { p_trabajador: d.trabajador.id, p_consulta: d.datos.id });
  if (auditoria.error) return null;
  return { copia, fecha: version.fila.fecha as string, url: urls.get(original.ruta)!,
    fotos: fotos.map(a => ({ fecha: a.creado_en as string, url: urls.get(a.ruta)!, tipo: a.tipo_mime as string })) };
}
