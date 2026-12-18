import { notFound } from "next/navigation";
import Link from "next/link";
import { FileCheck2 } from "lucide-react";
import { obtenerSesion } from "@/lib/sesion";
import { puedeFirmarRegistro } from "@/lib/registro-documentos-servidor";
import { obtenerTrabajador } from "@/lib/pacientes-datos";
import { crearClienteServidor } from "@/lib/supabase/server";
import { datosDeMedico, obtenerDocumento, type DatosDocumento } from "@/lib/documentos";
import { examenDeDocumento } from "@/lib/consentimiento-informe";
import { hoyCaracas } from "@/lib/fecha";
import { atencionesDelPeriodo, corta, edadEnConsulta, idValido, leerPeriodo, permiteConfirmarSano,
  rutaPeriodo, sintesis, TITULOS_HISTORIA, type AlcancePeriodo } from "@/lib/historia-clinica";
import { consultasDelServicio, documentosDelServicio } from "@/lib/historia-clinica-servidor";
import { imagenesMedico } from "../../componentes";
import { VisorFirmado } from "../../firmado/visor-firmado";
import { FormularioPeriodo, SelectorConsultas } from "../selector-consultas";
import { PanelPeriodo } from "../panel";
import { HojaPeriodo } from "../hoja";

export const dynamic = "force-dynamic";
export const metadata = { title: "Expediente clínico · ZamorApp", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string,string | string[] | undefined>> };

function Aviso({ id, texto }: { id: string; texto: string }) {
  return <main className="mx-auto max-w-xl space-y-4 p-6 print:hidden">
    <h1 className="text-lg font-bold">Historia clínica laboral</h1>
    <p role="alert">{texto}</p>
    <Link href={rutaPeriodo(id, "historia")} prefetch={false} className="mr-4 font-semibold underline">Ver todas las atenciones</Link>
    <Link href={"/pacientes/" + id} prefetch={false} className="underline">Volver a la ficha</Link>
  </main>;
}

export default async function Expediente({ params, searchParams }: Props) {
  const [{ id }, q, sesion] = await Promise.all([params, searchParams, obtenerSesion()]);
  if (!idValido(id) || !sesion.usuarioId || !sesion.orgId || sesion.demo || !puedeFirmarRegistro(sesion)) notFound();
  const t = await obtenerTrabajador(id);
  if (!t?.empresaId || t.id !== id) notFound();
  const todas = await consultasDelServicio(sesion, id, t.empresaId, true).catch(() => undefined);
  if (todas === null) notFound();
  if (todas === undefined) return <Aviso id={id} texto="No se pudo comprobar la historia completa. Revisa la conexión e inténtalo de nuevo." />;
  const hoy = hoyCaracas();
  const inicio = todas.at(-1)?.fecha ?? hoy;
  const originales = q.archivo !== undefined;
  if (originales && (!idValido(q.archivo) || Object.keys(q).length !== 1)) notFound();
  const periodo = leerPeriodo(originales ? {} : q, hoy, inicio);
  if (!periodo) return <Aviso id={id} texto="Revisa el intervalo y la selección de archivos. La fecha final no puede ser posterior a hoy." />;
  const filas = atencionesDelPeriodo(todas, periodo);
  if (periodo.consultas && !filas.length) return <Aviso id={id} texto="Selecciona al menos una consulta finalizada dentro del período. Revisa las fechas y la selección." />;
  const opciones = atencionesDelPeriodo(todas, { ...periodo, consultas: undefined });
  const docs = await documentosDelServicio(sesion, id, t.empresaId, filas).catch(() => null);
  if (!docs) return <Aviso id={id} texto="No se pudo comprobar el archivo clínico. Vuelve a intentarlo." />;
  const sb = await crearClienteServidor();
  if (originales) {
    const a = docs.originales.find(x => x.id === q.archivo);
    if (!a) notFound();
    const { data, error } = await sb.storage.from("adjuntos").createSignedUrl(a.ruta, 300);
    if (error || !data?.signedUrl) return <Aviso id={id} texto="No se pudo abrir el original firmado." />;
    return <VisorFirmado key={a.id} consulta="" periodo={{ trabajador: id, titulo: TITULOS_HISTORIA[a.alcance.modo] }}
      fecha={a.alcance.hasta} fotos={[]} url={data.signedUrl}
      copia={{ id:a.id, tipo:"informe", revision:1, anterior:false, alcance:a.descripcion!, creada:a.creado_en, fotos:0 }} />;
  }
  const { modo, desde, hasta, archivos } = periodo;
  const elegidos = docs.adjuntos.filter(a => archivos.includes(a.id));
  if (elegidos.length !== archivos.length || new Set(elegidos.map(a => a.ruta)).size !== archivos.length) {
    return <Aviso id={id} texto="Hay archivos que no corresponden al período seleccionado o ya no están disponibles. Revisa las fechas y elige nuevamente los anexos." />;
  }
  const filtros = <>
    <FormularioPeriodo key={JSON.stringify(periodo)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="grid gap-1 font-semibold">Formato
          <select name="modo" defaultValue={modo} className="min-h-11 min-w-0 rounded-md border bg-white px-2 font-normal">
            <option value="historia">{TITULOS_HISTORIA.historia}</option>
            <option value="general">{TITULOS_HISTORIA.general}</option>
          </select>
        </label>
        <label className="grid gap-1 font-semibold">Desde
          <input required type="date" name="desde" max={hoy} defaultValue={desde} className="min-h-11 min-w-0 rounded-md border px-2 font-normal" />
        </label>
        <label className="grid gap-1 font-semibold">Hasta
          <input required type="date" name="hasta" max={hoy} defaultValue={hasta} className="min-h-11 min-w-0 rounded-md border px-2 font-normal" />
        </label>
      </div>
      <SelectorConsultas inicial={periodo.consultas} opciones={opciones.map((o, i) => ({ id: o.id,
        etiqueta: [i + 1, corta(o.fecha), o.hora_inicio?.match(/^(?:.*T)?(\d{2}:\d{2})/)?.[1], o.motivo?.nombre || o.tipo].filter(Boolean).join(" · ") }))} />
      <p className="text-sm text-muted-foreground">{filas.length === 1 ? "1 atención finalizada" : filas.length + " atenciones finalizadas"} del servicio médico de esta ficha. Se excluyen los borradores.</p>
      <details className="rounded-lg border px-3 py-2">
        <summary className="cursor-pointer font-semibold">Fotografías y exámenes complementarios ({archivos.length} de {docs.adjuntos.length})</summary>
        <p className="my-2">Marca solo los archivos que deseas incluir. Para ver otros estudios, ajusta primero las fechas.</p>
        <div className="max-h-64 overflow-y-auto">
          {docs.adjuntos.map(a => <label key={a.id} className="flex min-h-11 items-center gap-3 border-t py-2 [overflow-wrap:anywhere]">
            <input type="checkbox" name="anexo" data-consulta={a.consulta_id} value={a.id} className="size-5 shrink-0" defaultChecked={archivos.includes(a.id)} />
            <span>{corta(a.dia)} · {a.tipo_mime === "application/pdf" ? "PDF" : "Imagen"} · {a.nombre}</span>
          </label>)}
          {!docs.adjuntos.length && <p>No hay imágenes o PDF vinculados a estas consultas.</p>}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="min-h-11 rounded-lg border border-teal-800 px-4 font-semibold text-teal-900">Actualizar vista previa</button>
        <Link href={rutaPeriodo(id, modo)} prefetch={false} className="underline">Todo el período sin anexos</Link>
      </div>
    </FormularioPeriodo>
    {docs.originales.length > 0 && <details className="mt-3 rounded-md bg-teal-50 p-3">
      <summary className="cursor-pointer font-semibold text-teal-900">Ejemplares firmados disponibles ({docs.originales.length})</summary>
      {docs.originales.map(a => <Link key={a.id} href={"/imprimir/expediente/" + id + "?archivo=" + a.id}
        prefetch={false} className="mt-1 flex min-h-11 items-center gap-2 text-teal-950 underline">
        <FileCheck2 className="size-4 shrink-0" />{a.descripcion}
      </Link>)}
    </details>}
  </>;
  const ultima = filas.at(-1);
  if (!ultima) return <main className="mx-auto max-w-[216mm] space-y-4 p-4 print:hidden">
    <Link prefetch={false} href={"/pacientes/" + id} className="font-semibold underline">Volver a la ficha</Link>
    {filtros}<p role="status">No hay atenciones finalizadas dentro del período elegido.</p>
  </main>;
  const [base, { data: profesional }] = await Promise.all([
    obtenerDocumento(ultima.id), datosDeMedico(sesion.usuarioId,"consulta",ultima.id),
  ]);
  if (!base || base.trabajador.id !== id || base.trabajador.empresaId !== t.empresaId || base.datos.revision !== ultima.revision ||
      base.datos.estado !== ultima.estado || !base.extra || !base.empresa || !profesional?.nombre_completo || !base.org.nombre) {
    return <Aviso id={id} texto="No se pudo verificar el paciente, el membrete y el profesional de esta sesión. Revisa la ficha antes de imprimir." />;
  }
  const urls = new Map<string,string>();
  if (elegidos.length) {
    const { data, error } = await sb.storage.from("adjuntos").createSignedUrls(elegidos.map(a => a.ruta), 300);
    for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    if (error || elegidos.some(a => !urls.has(a.ruta))) return <Aviso id={id} texto="Faltan archivos de la selección. Revisa los anexos y vuelve a intentarlo." />;
  }
  const d: DatosDocumento = { ...base, medicoDatos: profesional, medico: profesional.nombre_completo,
    medicoId: sesion.usuarioId, firmadaEnSame: null, datos: { ...base.datos, fecha: hoy },
    trabajador: { ...base.trabajador, edad: edadEnConsulta(t.fechaNacimiento, hoy) },
    impreso: { ...base.impreso, revision: 1 } };
  const titulo = TITULOS_HISTORIA[modo];
  const alcance: AlcancePeriodo = { modo, desde, hasta, empresa: t.empresaId, total: filas.length, seleccion: !!periodo.consultas, anexos: elegidos.length };
  const atenciones = filas.map(f => sintesis(f, t.fechaNacimiento));
  const porRevisar = atenciones.flatMap((a,i) => permiteConfirmarSano(a) ? [{ posicion:i+1, fecha:a.fecha, motivo:a.motivo }] : []);
  const firma = { examen: examenDeDocumento(d), org: sesion.orgId, trabajador: id, consulta: ultima.id,
    titulo, tipo: modo === "historia" ? "hcl" : "gral", revision: ultima.revision, fecha: hoy, periodo: alcance, nombre: d.trabajador.nombre };
  const anexos = elegidos.map(a => ({ url: urls.get(a.ruta)!, dia: a.dia, tipo: a.tipo_mime, bytes: Number(a.tamano) }));
  return <PanelPeriodo key={JSON.stringify([id,periodo,filas.map(a => [a.id, a.revision])])}
    archivos={anexos} firma={firma} porRevisar={porRevisar} filtros={filtros} profesional={profesional.nombre_completo}
    conFirma={!!imagenesMedico(d).firma}>
    <HojaPeriodo d={d} periodo={alcance} atenciones={atenciones} />
  </PanelPeriodo>;
}
