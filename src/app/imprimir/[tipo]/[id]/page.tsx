import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { copiaDeUrl, datosCompletarRecipe, faltantesRecipe, obtenerDocumento, opcionesDeUrl } from "@/lib/documentos";
import { CompletarRecipe } from "../../completar-recipe";
import { opcionesDe, revisionDeUrl } from "@/lib/documentos-opciones";
import { OpcionesImpresion } from "../../opciones";
import { FirmaEnDocumento } from "@/components/firma/documento";
import { anexosDisponibles, rutaFirmaConjunta, seleccionFirma, rutaCierreFirma } from "@/lib/anexos-firma";
import { SelectorFirmas } from "../../selector-firmas";
import { BarraImpresion } from "../../barra";
import { permiteOriginal, rutaConAsistencia } from "@/lib/material-informe";
import { ConAsistencia } from "../../asistencia-original";
import { archivoDeFirma } from "@/lib/reimpresion-servidor";
import { esTipoFirmado } from "@/lib/reimpresion";
import { Reimpresion } from "@/components/firma/reimpresion";
import { accesoInformePrivado, materialClinico } from "@/lib/material-informe-servidor";
import { proximaEvaluacionDeConsulta } from "@/lib/alertas";
import { AvisosInforme } from "../../material-consulta";
import { ConstanciaAtencion, Informe, Referencia } from "../../documentos";
import { TIPOS } from "../../tipos";
import { ControlTension, PlanAlimentacion } from "../../indicaciones";
import { Bienestar } from "../../bienestar";
import { OpcionesIndicaciones } from "../../opciones-indicaciones";
import { clavesPlan, diasTa } from "@/lib/indicaciones-preventivas";
import { esDocTrabajador, numeroVersion, opcionesPorDocumento, seleccionImpresion } from "@/lib/whatsapp-trabajador";
import { obtenerSesion } from "@/lib/sesion";
import { temasBienestar } from "@/lib/bienestar";
import { leerCambios } from "@/lib/cambios-hoja";
import { conVersion } from "@/lib/hojas-version";
import { versionesHojas } from "@/lib/hojas-version-servidor";
import { crearClienteServidor } from "@/lib/supabase/server";
import { describirAnexo, AnexoClinico } from "../../anexos-clinicos";
import { examenDeDocumento } from "@/lib/consentimiento-informe";


type Props = { params: Promise<{ tipo: string; id: string }>; searchParams: Promise<{ dx?: string; sin?: string; copia?: string; dias?: string; plan?: string; tema?: string; dieta?: string; c?: string; rev?: string; borrador?: string; version?: string; items?: string; clinica?: string; firmar?: string; asistencia?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tipo } = await params;
  return { title: TIPOS[tipo as keyof typeof TIPOS]?.titulo ?? "Documento" };
}

// Alterna solo «dx» y conserva el resto de las opciones de la URL (sin, copia, rev…)
function conDx(q: Record<string, string | undefined>, activo: boolean) {
  const p = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === "string"));
  if (activo) p.set("dx", "1");
  else p.delete("dx");
  return p;
}

export default async function Imprimir({ params, searchParams }: Props) {
  const { tipo, id } = await params;
  const consulta = await searchParams;
  const { dx, sin, copia, dias, plan, tema, dieta, c, rev } = consulta;
  const rutaConjunta = rutaFirmaConjunta(tipo, consulta);
  const conActa = permiteOriginal(tipo, consulta);
  if (consulta.asistencia !== undefined && !conActa) notFound();
  if (consulta.firmar !== undefined && !rutaConjunta) notFound();
  const t = TIPOS[tipo as keyof typeof TIPOS];
  if (!t) notFound();
  const sesion = await obtenerSesion();
  const version = numeroVersion(consulta.version);
  if (consulta.version !== undefined && (!version || !sesion.clinico || sesion.demo || sesion.rol === "enfermeria" || consulta.borrador !== undefined || !esDocTrabajador(tipo))) notFound();
  const base = await obtenerDocumento(id, version);
  if (!base) notFound();
  if (consulta.borrador !== undefined) {
    if (tipo !== "constancia" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(consulta.borrador) ||
        !sesion.orgId || !sesion.clinico || base.datos.estado !== "firmada" || !base.datos.aptitud.clasificacion) notFound();
    const supabase = await crearClienteServidor();
    const { data } = await supabase.from("agentes_borradores").select("id")
      .eq("id", consulta.borrador).eq("org_id", sesion.orgId).eq("tipo", "constancia").eq("estado", "emitido")
      .eq("revisado_por", sesion.usuarioId).eq("consulta_id", id).eq("consulta_revision", base.datos.revision).maybeSingle();
    if (!data) notFound();
  }
  let datos = base.datos;
  let referencias: Set<number> | undefined;
  if (consulta.items !== undefined) {
    const items = seleccionImpresion(consulta.items);
    if (!version || !items || (tipo !== "referencia" && tipo !== "orden")) notFound();
    const opciones = opcionesPorDocumento(datos)[tipo];
    if ([...items].some((i) => !opciones.some((o) => o.indice === i))) notFound();
    if (tipo === "referencia") referencias = items;
    else datos = { ...datos, paraclinicos: datos.paraclinicos.filter((_, i) => items.has(i)) };
  }
  const d = { ...base, datos, impreso: { ...base.impreso, mostrarRevision: version !== undefined || revisionDeUrl(rev) }, sin: opcionesDeUrl(sin), copia: copiaDeUrl(copia, base.org.ajustes) };
  const privada = !version && !consulta.borrador && accesoInformePrivado(sesion, d);
  const puedeFirmar = privada && d.datos.estado === "firmada";
  // El envío al trabajador fija también la revisión vigente en la URL. Nunca
  // proyectar la alerta de hoy sobre una revisión archivada ni una copia laboral.
  const proxima = (tipo === "informe" || tipo === "informe-trabajador") && !consulta.borrador &&
    sesion.orgId && !d.impreso.historica && accesoInformePrivado(sesion, d)
    ? await proximaEvaluacionDeConsulta(sesion.orgId, d.trabajador.id, id)
    : null;
  const material = tipo === "informe" && consulta.clinica === "1" && privada && sesion.orgId
    ? await materialClinico(sesion.orgId, d, conActa)
    : null;
  if (conActa) {
    if (!puedeFirmar || !material?.actaAsistencia || material.incompleto || d.impreso.historica) notFound();
    return <ConAsistencia key={JSON.stringify([id, datos.revision, material.actaAsistencia])} volver={`/atencion/${id}`}
      titulo={`Informe y comprobante de asistencia · ${d.trabajador.nombre}`} url={material.actaAsistencia}>
      <div id="panel-fotos" className="mx-auto max-w-[216mm] print:hidden" />
      <Informe d={d} material={material} identificar={false} proxima={proxima} />
    </ConAsistencia>;
  }
  const revisarArchivo = privada && !d.impreso.historica && (puedeFirmar || datos.revision > 1);
  const copias = revisarArchivo && esTipoFirmado(tipo)
    ? (await archivoDeFirma(sesion, d, tipo))?.lista ?? null : [];
  const faltan = tipo === "recipe" ? faltantesRecipe(d) : [];
  const disponibles = rutaConjunta && puedeFirmar && material && !material.incompleto && !d.impreso.historica
    ? anexosDisponibles(d, faltantesRecipe(d).length === 0)
    : [];
  const seleccion = seleccionFirma(consulta.firmar, disponibles);
  if (!seleccion) notFound();
  const anexos = seleccion.map(describirAnexo);
  // Dieta y bienestar: la versión propia del servicio, con los cambios de esta consulta encima
  const versiones = tipo === "dieta" || tipo === "bienestar" ? await versionesHojas(await crearClienteServidor()) : null;
  const trabajador = !anexos.length && !consulta.borrador && esDocTrabajador(tipo) && sesion.clinico && !sesion.demo && sesion.rol !== "enfermeria" ? { consultaId: id, tipo, version, servicio: d.org.nombre || sesion.organizacion } : null;

  return (
    <div className="min-h-dvh bg-neutral-100 print:bg-white">
      <BarraImpresion key={JSON.stringify([id, consulta, datos.revision])} volver={consulta.borrador ? "/borradores" : `/atencion/${id}`} titulo={`${t.titulo} · ${d.trabajador.nombre}`} bloqueado={faltan.length > 0 || material?.incompleto} trabajador={trabajador} anexosFirma={anexos} tieneOriginal={!!copias?.length} />
      <Reimpresion copias={copias} consulta={id} revision={datos.revision} />
      {puedeFirmar && !material && tipo === "informe" && <p className="mx-auto mb-3 max-w-[216mm] print:hidden">
        <Link className="font-semibold underline" prefetch={false} href={rutaCierreFirma(id)}>Revisar informe, historia de esta atención y constancia para una sola firma</Link>
      </p>}
      {material && d.datos.estado !== "firmada" && <p className="mx-auto mb-2 max-w-[216mm] rounded border bg-white p-3 text-sm print:hidden">
        Para pedir la firma del trabajador en este informe, primero firma la consulta como profesional.
      </p>}
      {material && <AvisosInforme material={{ ...material, ejemplares: material.ejemplares.filter(e => !copias?.some(c => c.id === e.id)) }} />}
      {material?.asistenciaDisponible && !anexos.length && <Link href={rutaConAsistencia(id)} prefetch={false}
        className="mx-auto mb-3 block max-w-[216mm] rounded-lg bg-white p-3 text-sm font-semibold text-teal-900 underline print:hidden">
        Ver informe con constancia original de asistencia adjunta
      </Link>}
      {disponibles.length > 0 && <SelectorFirmas key={JSON.stringify([id, consulta, datos.revision])} disponibles={disponibles.map(describirAnexo)} elegidos={anexos} />}
      {material && <div id="panel-fotos" className="mx-auto max-w-[216mm] print:hidden" />}
      {faltan.length > 0 ? (
        <CompletarRecipe {...await datosCompletarRecipe(d)} />
      ) : (
        <>
          {puedeFirmar && !material?.incompleto && (tipo !== "informe" || !!material) && tipo !== "orden" && tipo !== "oam" &&
            <FirmaEnDocumento key={JSON.stringify([tipo,id,consulta,d.datos.revision])} consulta={id} tipo={tipo} revision={d.datos.revision ?? 1}
              examen={examenDeDocumento(d)} org={sesion.orgId!} trabajador={d.trabajador.id} nombre={d.trabajador.nombre} fecha={d.datos.fecha} titulo={t.titulo} anexos={anexos} />}
          <OpcionesImpresion disponibles={opcionesDe(tipo)} copia={tipo === "constancia" ? d.copia : undefined} revision={base.impreso.revision} />
          {tipo === "atencion" && d.datos.diagnosticos.length > 0 && (
            <div className="mx-auto -mt-3 mb-4 flex max-w-[216mm] justify-end px-1 text-sm print:hidden">
              <Link href={`/imprimir/atencion/${id}?${conDx(consulta, dx !== "1")}`} replace className="rounded-full border bg-white px-3 py-1 hover:border-primary">
                {dx === "1" ? "Quitar diagnóstico (versión para la empresa)" : "Incluir diagnóstico (solo para el trabajador)"}
              </Link>
            </div>
          )}
          {(tipo === "control-ta" || tipo === "dieta" || tipo === "bienestar") && <OpcionesIndicaciones tipo={tipo} />}
          {tipo === "atencion" ? <ConstanciaAtencion d={d} diagnostico={dx === "1"} firmaIndividual={puedeFirmar} />
            : tipo === "referencia" ? <Referencia d={d} seleccion={referencias} />
            : tipo === "control-ta" ? <ControlTension d={d} dias={diasTa(dias)} />
            : tipo === "dieta" ? <PlanAlimentacion d={d} dieta={dieta} planes={clavesPlan(plan)} cambios={conVersion(versiones, { dieta }, leerCambios(c))} />
            : tipo === "bienestar" ? <Bienestar d={d} temas={temasBienestar(tema)} cambios={conVersion(versiones, { temas: temasBienestar(tema) }, leerCambios(c))} />
            : tipo === "informe" ? <Informe d={d} material={material} proxima={proxima} firmaConjunto={anexos.length > 0} />
            : tipo === "informe-trabajador" ? <Informe d={d} variante="trabajador" proxima={proxima} />
            : <t.Componente d={d} />}
          {anexos.map(({ tipo, titulo }) => (
            <section key={tipo} data-firma-anexo={tipo} data-titulo-firma={titulo} aria-label={titulo}>
              <AnexoClinico tipo={tipo} d={d} proxima={proxima} consentimiento={material?.consentimiento} />
            </section>
          ))}
        </>
      )}
    </div>
  );
}
