import "server-only";
import { crearClienteServidor } from "@/lib/supabase/server";
import { puedeFirmarRegistro } from "@/lib/registro-documentos-servidor";
import type { Sesion } from "@/lib/sesion";
import type { DatosDocumento } from "./documentos";
import { clasificarMaterial, esFotoClinica, esRevaloracion, MAX_PIE, type MaterialInforme } from "./material-informe";

export function accesoInformePrivado(sesion: Sesion, d: DatosDocumento) {
  return !!sesion.orgId && !sesion.demo && puedeFirmarRegistro(sesion) && !d.firmadaEnSame &&
    (d.medicoId === sesion.usuarioId || sesion.rol === "gerente_medico" || sesion.rol === "administrador");
}

export async function materialClinico(org: string, d: DatosDocumento): Promise<MaterialInforme> {
  const { id: consulta, revision, fecha } = d.datos;
  const { id: trabajador, empresaId } = d.trabajador;
  const comparar = esRevaloracion(d.motivo);
  const vacio: MaterialInforme = { fotos: [], comparar, anteriores: false, ejemplares: [], incompleto: true };
  const sb = await crearClienteServidor();
  const archivosDePersona = (contar = false) => sb.from("adjuntos")
    .select("id,nombre,ruta,tipo_mime,descripcion,consulta_id,creado_en", contar ? { count: "exact" } : {})
    .eq("org_id", org).eq("trabajador_id", trabajador).order("creado_en").order("id");
  // Un listado parcial podría ocultar un consentimiento ya firmado.
  const { data, error, count } = await archivosDePersona(true).eq("consulta_id", consulta);
  if (error || !data || count === null || data.length !== count) return vacio;
  const { fotos, bloque, ejemplares, anteriores, ambiguo } = clasificarMaterial(data, consulta, revision);
  if (ambiguo) return vacio;

  // Al cerrar, la base protege los adjuntos de la consulta. Las copias de
  // impresión posteriores se archivan en la ficha privada, por consulta y revisión.
  if (d.datos.estado === "firmada") {
    const prefijo = "ejemplar-informe-" + consulta + "-r" + revision + "-";
    const copias = await archivosDePersona().is("consulta_id", null)
      .eq("tipo_mime", "application/pdf").like("nombre", prefijo + "%.pdf");
    if (copias.error) return vacio;
    ejemplares.push(...(copias.data ?? []).filter(a => /^\d{6}\.pdf$/.test(a.nombre.slice(prefijo.length)) &&
      a.descripcion === "Informe médico · Ejemplar firmado por el trabajador · Revisión " + revision));
  }

  const fechas = new Map([[consulta, { fecha, hora: d.hora ?? "" }]]);
  if (comparar && empresaId) {
    const historial = await sb.from("consultas").select("id,fecha,hora_inicio")
      .eq("org_id", org).eq("trabajador_id", trabajador).eq("empresa_id", empresaId)
      .eq("estado", "firmada").neq("id", consulta).lte("fecha", fecha).order("fecha", { ascending: false });
    if (historial.error) return vacio;
    for (const c of historial.data ?? []) {
      if (c.fecha < fecha || (c.fecha === fecha && c.hora_inicio && d.hora && c.hora_inicio < d.hora)) {
        fechas.set(c.id, { fecha: c.fecha, hora: c.hora_inicio ?? "" });
      }
    }
    if (fechas.size > 1) {
      const previas = await archivosDePersona().in("tipo_mime", ["image/jpeg", "image/png"])
        .not("consulta_id", "is", null).neq("consulta_id", consulta);
      if (previas.error) return vacio;
      fotos.push(...(previas.data ?? []).filter(a => a.consulta_id && fechas.has(a.consulta_id) && esFotoClinica(a)));
    }
  }
  const archivos = [...fotos, ...(bloque ? [bloque] : []), ...ejemplares];
  if (!archivos.length) return { ...vacio, anteriores, incompleto: false };
  if (archivos.some(a => !a.ruta.startsWith(org + "/" + trabajador + "/"))) return vacio;
  const { data: enlaces, error: fallo } = await sb.storage.from("adjuntos").createSignedUrls(archivos.map(a => a.ruta), 1800);
  if (fallo || !enlaces) return vacio;
  const urls = new Map(enlaces.map(a => [a.path, a.signedUrl]));
  if (archivos.some(a => !urls.get(a.ruta))) return vacio;
  return {
    comparar, fotos: fotos.map(a => ({ id: a.id, url: urls.get(a.ruta)!, consulta: a.consulta_id!,
      ...fechas.get(a.consulta_id!)!, actual: a.consulta_id === consulta, nota: (a.descripcion ?? "").trim().slice(0, MAX_PIE) })),
    consentimiento: bloque ? urls.get(bloque.ruta)! : undefined,
    anteriores, incompleto: false,
    ejemplares: ejemplares.reverse().map(a => ({ id: a.id, url: urls.get(a.ruta)!, fecha: a.creado_en })),
  };
}
