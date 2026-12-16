import "server-only";
import { crearClienteServidor } from "@/lib/supabase/server";
import { puedeFirmarRegistro } from "@/lib/registro-documentos-servidor";
import type { Sesion } from "@/lib/sesion";
import type { DatosDocumento } from "./documentos";
import { asistenciaDeConsulta, alcanceEjemplar, originalPara, prefijoEjemplar, clasificarMaterial, esFotoClinica, esRevaloracion, MAX_PIE, type MaterialInforme } from "./material-informe";

export function accesoInformePrivado(sesion: Sesion, d: Pick<DatosDocumento, "medicoId" | "firmadaEnSame">) {
  return !!sesion.orgId && !sesion.demo && puedeFirmarRegistro(sesion) && !d.firmadaEnSame &&
    (d.medicoId === sesion.usuarioId || sesion.rol === "gerente_medico" || sesion.rol === "administrador");
}

// La historia acumulada cambia con cada visita. Solo se enlazan los PDF
// originales de las consultas firmadas a las que el profesional tiene acceso.
export async function originalesDeHistoria(sesion: Sesion, trabajador: string,
  consultas: (Pick<DatosDocumento, "medicoId" | "firmadaEnSame" | "trabajador" | "datos"> | null)[],
  vista: "informe" | "atencion" = "informe") {
  if (!sesion.orgId || !trabajador || sesion.demo || !puedeFirmarRegistro(sesion)) return [];
  const autorizadas = consultas.flatMap(c => c && c.trabajador.id === trabajador &&
    c.datos.estado === "firmada" && accesoInformePrivado(sesion, c) ? [c.datos] : []);
  if (!autorizadas.length) return [];
  const sb = await crearClienteServidor();
  const candidatos = sb.from("adjuntos").select("id,nombre,ruta,tipo_mime,descripcion,consulta_id,creado_en")
    .eq("org_id", sesion.orgId).eq("trabajador_id", trabajador).eq("tipo_mime", "application/pdf")
    .is("consulta_id", null).order("creado_en", { ascending: false });
  const { data, error } = await (vista === "atencion"
    ? candidatos.or("nombre.like.ejemplar-atencion-*.pdf,nombre.like.ejemplar-informe-*.pdf")
    : candidatos.like("nombre", "ejemplar-informe-%.pdf"));
  if (error || !data) return null;
  const originales = data.flatMap(a => {
    if (!a.ruta.startsWith(sesion.orgId + "/" + trabajador + "/")) return [];
    const consulta = autorizadas.find(c => a.nombre.startsWith(prefijoEjemplar(c.id, c.revision)) ||
      (vista === "atencion" && a.nombre.startsWith(prefijoEjemplar(c.id, c.revision, "atencion"))));
    if (!consulta) return [];
    const original = originalPara(a, consulta.id, consulta.revision, vista);
    return original ? [{ ...a, fecha: consulta.fecha, revision: consulta.revision, ...original }] : [];
  });
  if (!originales.length) return [];
  // La primera opción debe ser la copia individual, aunque después se haya firmado un paquete.
  if (vista === "atencion") originales.sort((a, b) => Number(a.tipo === "informe") - Number(b.tipo === "informe"));
  const { data: urls, error: fallo } = await sb.storage.from("adjuntos").createSignedUrls(originales.map(a => a.ruta), 1800);
  if (fallo || !urls) return null;
  const enlaces = new Map(urls.map(u => [u.path, u.signedUrl]));
  return originales.flatMap(a => {
    const url = enlaces.get(a.ruta);
    return url ? [{ id: a.id, fecha: a.fecha, revision: a.revision, tipo: a.tipo, alcance: a.alcance, url, creada: a.creado_en }] : [];
  });
}

export async function materialClinico(org: string, d: DatosDocumento, conAsistencia = false): Promise<MaterialInforme> {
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
  const asistencia = d.datos.estado === "firmada" && !d.impreso.historica
    ? asistenciaDeConsulta(data, org, trabajador, consulta) : null;
  const acta = conAsistencia ? asistencia : null;
  const { fotos, bloque, ejemplares, anteriores, ambiguo } = clasificarMaterial(data, consulta, revision);
  if (ambiguo) return vacio;

  // Al cerrar, la base protege los adjuntos de la consulta. Las copias de
  // impresión posteriores se archivan en la ficha privada, por consulta y revisión.
  if (d.datos.estado === "firmada") {
    const prefijo = prefijoEjemplar(consulta, revision);
    const copias = await archivosDePersona().is("consulta_id", null)
      .eq("tipo_mime", "application/pdf").like("nombre", prefijo + "%.pdf");
    if (copias.error) return vacio;
    ejemplares.push(...(copias.data ?? []).filter(a => alcanceEjemplar(a, consulta, revision)));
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
  const archivos = [...fotos, ...(bloque ? [bloque] : []), ...ejemplares, ...(acta ? [acta] : [])];
  if (!archivos.length) return { ...vacio, asistenciaDisponible: !!asistencia, anteriores, incompleto: false };
  if (archivos.some(a => !a.ruta.startsWith(org + "/" + trabajador + "/"))) return vacio;
  const { data: enlaces, error: fallo } = await sb.storage.from("adjuntos").createSignedUrls(archivos.map(a => a.ruta), 1800);
  if (fallo || !enlaces) return vacio;
  const urls = new Map(enlaces.map(a => [a.path, a.signedUrl]));
  if (archivos.some(a => !urls.get(a.ruta))) return vacio;
  return {
    comparar, fotos: fotos.map(a => ({ id: a.id, url: urls.get(a.ruta)!, consulta: a.consulta_id!,
      ...fechas.get(a.consulta_id!)!, actual: a.consulta_id === consulta, nota: (a.descripcion ?? "").trim().slice(0, MAX_PIE) })),
    asistenciaDisponible: !!asistencia, actaAsistencia: acta ? urls.get(acta.ruta)! : undefined,
    consentimiento: bloque ? urls.get(bloque.ruta)! : undefined,
    anteriores, incompleto: false,
    ejemplares: ejemplares.reverse().map(a => ({ id: a.id, url: urls.get(a.ruta)!, fecha: a.creado_en,
      alcance: alcanceEjemplar(a, consulta, revision) ?? "Informe médico" })),
  };
}
