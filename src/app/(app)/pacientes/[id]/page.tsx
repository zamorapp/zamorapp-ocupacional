import { admiteActividad } from "@/lib/candados";
import type { Metadata } from "next";
import Link from "next/link";
import { textoLateralidad } from "@/lib/lateralidad";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, BellRing, CalendarClock, HeartPulse, Pencil, Printer, ShieldAlert } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PanelAdministracion } from "@/components/app/panel-administracion";
import { FormAmbito } from "./form-ambito";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CONSULTAS_DEMO,
  ESTILO_APTITUD,
  ETIQUETA_APTITUD,
  ETIQUETA_ESTADO,
  GRUPOS_RIESGO,
  edad,
  fecha,
  iniciales,
} from "@/lib/pacientes";
import { obtenerTrabajador } from "@/lib/pacientes-datos";
import { listarConsultas } from "@/lib/consultas";
import { ETIQUETA_ESTADO_CONSULTA } from "@/lib/consultas-tipos";
import { obtenerSesion } from "@/lib/sesion";
import { esRolEmpresa } from "@/lib/sesion-roles";
import { listarAdjuntos } from "@/lib/adjuntos";
import { Adjuntos } from "@/components/app/adjuntos";
import { EnviarEstudio } from "@/components/app/enviar-estudio";
import { itemsDeLista, opciones, type Item } from "@/lib/listas";
import { EnlacePaciente } from "../../atencion/enlace-paciente";
import { EnvioPaciente } from "./envio-paciente";
import { extrasEnlace, resumenPerfiles } from "@/lib/registro-documentos-servidor";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EmpleoAnterior } from "@/lib/historia-laboral";
import { HistoriaLaboral } from "./historia-laboral";
import { EvaluacionExterna } from "./evaluacion-externa";
import { BotonConsulta } from "./boton-consulta";
import { EliminarTrabajador } from "./eliminar-trabajador";
import { PasarAEmpresa } from "@/components/app/pasar-a-empresa";
import { listarEmpresas } from "@/lib/empresas";
import { TablaConsultasClinicas } from "@/components/app/tabla-consultas-clinicas";
import { consultasDelServicio } from "@/lib/historia-clinica-servidor";
import { rutaPeriodo, sintesis } from "@/lib/historia-clinica";
import { accesoInformePrivado } from "@/lib/material-informe-servidor";
import { copiasDeConsulta } from "@/lib/reimpresion";
import { MenuImprimir } from "@/components/app/menu-imprimir";
import { FrescoAlVolver } from "@/components/app/fresco-al-volver";
import Cargando from "../../loading";
import { NotificacionesRiesgo } from "@/components/app/notificacion-riesgos";
import { type NotificacionRiesgo, ROLES_NOTIFICAN } from "@/lib/notificacion-riesgos";
import { cn } from "@/lib/utils";
import { ahora, hoyCaracas } from "@/lib/fecha";
import { alertasDeTrabajador } from "@/lib/alertas";
import { AlertasPaciente } from "./alertas-paciente";
import { puedeProgramarEvaluacion } from "@/lib/proxima-evaluacion";
import { MenuProximaEvaluacion } from "../../atencion/proxima-evaluacion";
import { AvisoDistancia } from "./aviso-distancia";
import { seguimientosDistancia } from "@/lib/telemedicina";
import { BotonIndicacion, ListaIndicaciones } from "./indicaciones";
import { indicacionesDeTrabajador } from "@/lib/indicaciones-datos";
import { Vacaciones } from "./vacaciones";
import { InactivarTrabajador, ReingresarTrabajador } from "./estado-laboral";
import { periodosDeTrabajador } from "../acciones";
import type { Vacacion } from "./vacaciones-acciones";
import { atencionesDeTrabajador } from "@/lib/enfermeria";
import { ListaAtenciones } from "../../enfermeria/lista-atenciones";
import { lineaDeTiempo, MARCAS_DEMO, marcasDeConsultas, type MarcaTiempo } from "@/lib/linea-tiempo";
import { LineaTiempo } from "./linea-tiempo";
import { puedeEditarFichaPersonal } from "@/lib/ficha-personal";
import { SeguimientoMedico } from "@/components/ocupacional/seguimiento-medico";
import { empresaActivaId } from "@/lib/empresa-activa";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ seguimiento?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await obtenerTrabajador((await params).id);
  return { title: t ? `${t.nombres} ${t.apellidos}` : "Paciente" };
}

export default async function FichaPaciente({ params, searchParams }: Props) {
  const t = await obtenerTrabajador((await params).id);
  if (!t) notFound();
  const sesion = await obtenerSesion();
  const esEnfermeria = sesion.rol === "enfermeria";
  if (esEnfermeria && !admiteActividad(sesion, "historia")) notFound();
  const registro = !esEnfermeria || admiteActividad(sesion, "registro");
  const signos = !esEnfermeria || admiteActividad(sesion, "signos");
  const descargas = !esEnfermeria || admiteActividad(sesion, "descargas");
  const seleccionada = await empresaActivaId();
  const seguimiento = sesion.demo || (sesion.clinico && ["medico","gerente_medico"].includes(sesion.rol ?? "")
    && Boolean(t.empresaId) && !t.empresaInactiva && (!seleccionada || seleccionada === t.empresaId));
  const abrirSeguimiento = seguimiento && (await searchParams).seguimiento === "1";
  const consultasGuardadas = sesion.demo ? [] : await listarConsultas({ trabajadorId: t.id, limite: 100 });
  const puedeEnviarDocumentos = !sesion.demo && sesion.clinico && sesion.rol !== "enfermeria" && !esRolEmpresa(sesion.rol);
  const consultas = sesion.demo
    ? (CONSULTAS_DEMO[t.id] ?? []).map((c, i) => ({ id: String(i), demo: true, fecha: c.fecha, motivo: c.motivo, tipo: c.tipo, detalle: c.medico, aptitud: c.aptitud, reposo: false, tratamiento: false }))
    : consultasGuardadas.map((c) => ({ id: c.id, demo: false, fecha: c.fecha, motivo: c.motivo ?? "Sin motivo", tipo: c.tipo, detalle: ETIQUETA_ESTADO_CONSULTA[c.estado], aptitud: c.aptitud, resultadoLaboral: c.resultadoLaboral, reposo: c.tieneReposo, tratamiento: c.tieneTratamiento }));
  // Línea de tiempo: solo fecha, tipo y resultado (nada clínico); cada rol con lo que su RLS le deja leer
  const marcasTiempo: MarcaTiempo[] = sesion.demo
    ? [...marcasDeConsultas(consultas), ...(MARCAS_DEMO[t.id] ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha))
    : await lineaDeTiempo(t.id, sesion.clinico, sesion.rol ?? null, consultas);
  const verAdjuntos = !sesion.demo && Boolean(sesion.orgId) && !esRolEmpresa(sesion.rol);
  // Atenciones y evolución de enfermería: parte de su historia, solo para el personal de salud
  const enfermeria = sesion.clinico && !sesion.demo ? await atencionesDeTrabajador(t.id) : [];
  const [adjuntos, empleos, catalogoEstudios, registroAcceso, atenciones] = verAdjuntos
    ? await Promise.all([
        listarAdjuntos(t.id),
        crearClienteServidor().then((s) => s.from("historia_laboral").select("*").eq("trabajador_id", t.id).order("creado_en")).then((r) => (r.data ?? []) as EmpleoAnterior[]),
        // Auditoría: queda registrado quién abrió la historia (la base ignora a quien no es personal de salud)
        // Catálogo de paraclínicos: clase de cada estudio del historial (imagen, funcional, laboratorio)
        itemsDeLista(sesion.orgId, "paraclinico", true),
        crearClienteServidor().then((s) => s.rpc("registrar_acceso", { p_trabajador: t.id })),
        t.empresaId && descargas ? consultasDelServicio(sesion, t.id, t.empresaId, false).catch(() => undefined) : null,
      ])
    : [[], [] as EmpleoAnterior[], [] as Item[], null, null];
  const clinicas = !registroAcceso || registroAcceso.error ? null : atenciones?.map(c => {
    const resumen = sintesis(c, t.fechaNacimiento);
    const permitido = c.firma_origen !== "same" && accesoInformePrivado(sesion, { medicoId: c.medico_id, firmadaEnSame: null });
    // El visor vuelve a verificar la revisión y al médico antes de entregar el PDF.
    const previas = adjuntos.flatMap(a => a.nombre.startsWith("ejemplar-informe-" + c.id + "-r")
      ? [Number(/-r([1-9]\d{0,5})-/.exec(a.nombre)?.[1])] : []);
    const original = permitido ? copiasDeConsulta(adjuntos, sesion.orgId!, t.id, c.id, c.revision,
      c.estado === "firmada", previas, "informe")[0] : undefined;
    return { id: c.id, fecha: c.fecha, tipo: c.tipo, estado: c.estado, motivo: resumen.motivo, dx: resumen.dx,
      sano: resumen.sano, sinClasificar: resumen.sinClasificar, tratamiento: resumen.tratamiento,
      reposos: resumen.reposos, procedimientos: resumen.procedimientos, aptitud: resumen.aptitud,
      resultado: resumen.resultado, permiteFirma: permitido, original };
  });
  // RR. HH.: solo nombre y clase de cada estudio del catálogo (para elegir qué envía)
  const estudiosRrhh = sesion.rol === "gerente_empresa" && !sesion.demo && sesion.orgId
    ? (await itemsDeLista(sesion.orgId, "paraclinico", true)).map((i) => ({ id: i.id, nombre: i.nombre, grupo: i.grupo, datos: typeof i.datos?.clase === "string" ? { clase: i.datos.clase } : null }))
    : [];
  // Grupo sanguíneo: dato de salud, solo para el personal del servicio (decisión de Cesar; la base tampoco se lo entrega a RR. HH.)
  const verSalud = sesion.demo || ["administrador", "gerente_medico", "medico", "enfermeria", "recepcion"].includes(sesion.rol ?? "");
  // Notificación de riesgos del puesto (LOPCYMAT art. 56.3)
  const conBase = !sesion.demo && Boolean(sesion.orgId);
  const ambitos = conBase && sesion.titularAdministrativo && t.empresaId
    ? await crearClienteServidor().then(async db => {
        const empresaId = t.empresaId!;
        const [config, proyectos, sedes, asignaciones] = await Promise.all([
          db.from("empresas").select("gestiona_proyectos, gestiona_sucursales, es_particular, activa").eq("id",empresaId).maybeSingle(),
          db.from("proyectos_empresa").select("id, nombre, contrato").eq("empresa_id",empresaId).order("contrato"),
          db.from("sedes").select("id, nombre").eq("empresa_id",empresaId).eq("activa",true).order("nombre"),
          db.from("asignaciones_empresa").select("id, desde, hasta, proyectos_empresa(nombre), sedes(nombre)")
            .eq("trabajador_id",t.id).eq("empresa_id",empresaId).order("desde",{ascending:false}).limit(20),
        ]);
        const c = config.data;
        if (!c?.activa || c.es_particular || (!c.gestiona_proyectos && !c.gestiona_sucursales)) return null;
        return { empresaId, proyectos: c.gestiona_proyectos ? (proyectos.data ?? []).map(p=>({id:p.id,nombre:`${p.contrato} · ${p.nombre}`})) : [],
          sedes: c.gestiona_sucursales ? sedes.data ?? [] : [],
          historial: asignaciones.data as unknown as { id: string; desde: string; hasta: string | null; proyectos_empresa: { nombre: string } | null; sedes: { nombre: string } | null }[] | null,
          error: Boolean(proyectos.error || sedes.error || asignaciones.error),
        };
      }) : null;
  const [{ data: tp }, { data: notifs }, { data: vacs }] = conBase
    ? await crearClienteServidor().then((s) => Promise.all([
        s.from("trabajadores").select("puesto_id, puestos(nombre, evaluado_en), empresas(dias_post_vacacional)").eq("id", t.id).single(),
        s.from("notificaciones_riesgo").select("id, puesto_id, puesto, entregada_en, firmada_en, contenido").eq("trabajador_id", t.id).order("entregada_en", { ascending: false }).order("creado_en", { ascending: false }).limit(20),
        s.from("vacaciones").select("id, desde, regreso").eq("trabajador_id", t.id).order("regreso", { ascending: false }).limit(10),
      ]))
    : [{ data: null }, { data: null }, { data: null }];
  const puestoActual = tp as unknown as { puesto_id: string | null; puestos: { nombre: string; evaluado_en: string | null } | null; empresas: { dias_post_vacacional: number } | null } | null;
  // Vacaciones y post vacacional: las anotan el servicio y RR. HH. (no son datos de salud)
  const vacaciones = (vacs ?? []) as Vacacion[];
  const anotaVacaciones = ["administrador", "gerente_medico", "medico", "enfermeria", "recepcion", "gerente_empresa"].includes(sesion.rol ?? "");
  const notificaciones: NotificacionRiesgo[] = (notifs ?? []).map((n) => ({ id: n.id, puestoId: n.puesto_id, puesto: n.puesto, entregadaEn: n.entregada_en, firmadaEn: n.firmada_en, contenido: n.contenido }));
  const examenVencido = t.proximoExamen !== null && t.proximoExamen < hoyCaracas();
  // Alertas para la próxima evaluación: solo el personal clínico (la base no se las entrega a nadie más)
  const alertas = conBase && sesion.clinico ? await alertasDeTrabajador(t.id) : [];
  // Consulta a distancia archivada (no volvió en el plazo) y sin control: si vuelve, se ofrece abrir el control enlazado
  const archivadas = conBase && sesion.clinico && ["administrador", "gerente_medico", "medico"].includes(sesion.rol ?? "") ? (await seguimientosDistancia(true)).filter((s) => s.trabajadorId === t.id && !s.controlId) : [];
  // Indicación o récipe sin consulta (Cesar, 10-nov): no cuenta como consulta; solo el personal clínico las ve
  const indicaciones = conBase && sesion.clinico ? await indicacionesDeTrabajador(t.id) : [];
  const porCumplir = indicaciones.filter((x) => x.estado === "pendiente");
  const emiteIndicacion = conBase && sesion.clinico && ["administrador", "gerente_medico", "medico"].includes(sesion.rol ?? "");
  const proyectosExterna = emiteIndicacion && t.empresaId
    ? await crearClienteServidor().then(db => db.from("proyectos_empresa").select("id,contrato,nombre")
        .eq("empresa_id", t.empresaId!).order("contrato"))
    : null;
  // Empresa inactiva: la ficha y toda su historia se ven; para atenderlo de nuevo se pasa a una empresa activa
  // Inactivo o egresado: «Reingresar» (misma u otra empresa) reemplaza a «Pasar a otra empresa»
  const fuera = t.estado === "inactivo" || t.estado === "egresado";
  // «Enviar enlace» (Cesar, 06-nov): al trabajador ya registrado, para que pida su consulta solo con su cédula y el motivo
  const enviaEnlace = registro && conBase && verSalud && !fuera;
  const listasEnlace = enviaEnlace ? await opciones(sesion.orgId, ["motivo_consulta", "grupo_paraclinicos", "paraclinico", "recomendacion_paciente"]) : null;
  const empresasActivas = conBase && sesion.titularAdministrativo && (t.empresaInactiva || fuera)
    ? (await listarEmpresas()).map((e) => ({ id: e.id, nombre: e.razonSocial }))
    : null;
  const pasarA = t.empresaInactiva && !fuera ? empresasActivas : null;
  // Inactivar: lo decide el servicio de salud (la base también lo exige)
  const puedeInactivar = conBase && sesion.rol !== "enfermeria" && !fuera && (sesion.clinico || sesion.rol === "administrador");
  const periodos = conBase ? await periodosDeTrabajador(t.id) : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Link href="/pacientes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Pacientes
      </Link>
      {/* Con la caché de 30 s, volver a la ficha nunca muestra resultados o consultas de antes */}
      <FrescoAlVolver generada={`${t.id}-${ahora()}`} cargando={<Cargando />}>

      {/* Encabezado fijo de la ficha: identidad y aptitud vigente */}
      <Card className="py-5">
        <CardContent className="flex flex-wrap items-center gap-5 px-5">
          <Avatar className="size-16">
            <AvatarFallback className="bg-primary text-xl font-semibold text-primary-foreground">{iniciales(t)}</AvatarFallback>
          </Avatar>
          <div className="min-w-56 flex-1">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {t.nombres} {t.apellidos}
              {alertas.length > 0 && (
                <span role="img" aria-label="Tiene una alerta para esta evaluación" title="Tiene una alerta para esta evaluación" className="ml-2 inline-flex align-[-1px]">
                  <BellRing className="size-4 text-aviso-texto" aria-hidden />
                </span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono">{t.cedula}</span> · Historia {t.historia}{edad(t.fechaNacimiento) !== null && ` · ${edad(t.fechaNacimiento)} años`}{t.sexo && ` · ${t.sexo === "F" ? "Femenino" : "Masculino"}`}
            </p>
            <p className="mt-1 truncate text-sm">
              {t.cargo}{t.cargo && t.empresa && " · "}
              {t.empresaId && !sesion.demo && sesion.titularAdministrativo
                ? <Link href={`/empresas/${t.empresaId}`} className="underline-offset-2 hover:underline">{t.empresa}</Link>
                : t.empresa}
              {t.empresaInactiva && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Empresa inactiva</span>}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="text-xs text-muted-foreground">Aptitud vigente</span>
            {t.aptitud ? (
              <span className={cn("rounded-full px-3 py-1 text-sm font-medium", ESTILO_APTITUD[t.aptitud])}>{ETIQUETA_APTITUD[t.aptitud]}</span>
            ) : (
              <span className="text-sm text-muted-foreground">Sin evaluar</span>
            )}
            <span className="text-xs text-muted-foreground">desde {fecha(t.aptitudFecha)}</span>
          </div>
          <div className="flex w-full flex-wrap gap-2 xl:w-auto">
            {conBase && registro && puedeEditarFichaPersonal(sesion.rol) && (
              <Button variant="outline" asChild className="flex-1 xl:flex-none">
                <Link href={`/pacientes/${t.id}/editar`}><Pencil /> Editar datos personales</Link>
              </Button>
            )}
            {/* RR. HH. envía estudios al expediente; solo los ve el personal de salud (entregar_estudio) */}
            {sesion.rol === "gerente_empresa" && !sesion.demo && sesion.orgId && (
              <EnviarEstudio orgId={sesion.orgId} trabajadorId={t.id} nombre={`${t.nombres} ${t.apellidos}`} catalogo={estudiosRrhh} />
            )}
            {!esRolEmpresa(sesion.rol) && (
              <>
                {/* Enfermería no abre consultas del médico: registra su atención o su evolución */}
                {esEnfermeria ? signos && (
                  <Button asChild className="flex-1 xl:flex-none">
                    <Link href={`/enfermeria?trabajador=${t.id}#nueva`}><HeartPulse /> Atención de enfermería</Link>
                  </Button>
                ) : (
                  <BotonConsulta trabajadorId={t.id} habilitado={!sesion.demo && t.estado !== "inactivo"} distancia={emiteIndicacion} />
                )}
                {emiteIndicacion && <EvaluacionExterna trabajadorId={t.id} hoy={hoyCaracas()}
                  puedeFacturar={sesion.titularAdministrativo}
                  documentos={adjuntos.filter(a => a.tipo_mime === "application/pdf").map(({ id, nombre }) => ({ id, nombre }))}
                  proyectos={(proyectosExterna?.data ?? []).map(p => ({ id: p.id, nombre: `${p.contrato} · ${p.nombre}` }))}
                />}
                {emiteIndicacion && <BotonIndicacion trabajadorId={t.id} nombre={`${t.nombres} ${t.apellidos}`} />}
                {(listasEnlace || puedeEnviarDocumentos) && (() => {
                  const preparacion = listasEnlace ? {
                    habilitado: true,
                    empresas: [],
                    motivos: listasEnlace.motivo_consulta.map((m) => ({ id: m.id, nombre: m.nombre })),
                    perfiles: resumenPerfiles(listasEnlace.grupo_paraclinicos, listasEnlace.paraclinico),
                    ...extrasEnlace(listasEnlace.paraclinico, listasEnlace.recomendacion_paciente),
                    puedeFirmar: sesion.clinico && ["administrador", "gerente_medico", "medico"].includes(sesion.rol ?? ""),
                    para: { id: t.id, nombre: `${t.nombres} ${t.apellidos}`, telefono: t.telefono, empresaId: t.empresaId ?? null, empresa: t.empresa },
                  } : undefined;
                  return puedeEnviarDocumentos
                    ? <EnvioPaciente consultas={consultasGuardadas.map((c) => ({ id: c.id, fecha: c.fecha, hora: c.hora, motivo: c.motivo ?? "Sin motivo", estado: ETIQUETA_ESTADO_CONSULTA[c.estado] }))}
                        consultarHistorial={consultasGuardadas.length === 100 ? t.id : undefined}
                        servicio={sesion.organizacion} preparacion={preparacion} />
                    : preparacion && <EnlacePaciente sinGestion={!sesion.titularAdministrativo} {...preparacion} />;
                })()}
                {sesion.clinico && descargas && (
                  <Button variant="outline" asChild className="flex-1 xl:flex-none">
                    <Link prefetch={false} href={clinicas?.some(c => c.estado !== "borrador") ? rutaPeriodo(t.id, "historia") : `/imprimir/historia/${t.id}`}
                      target="_blank" rel="noopener noreferrer"><Printer />{clinicas?.some(c => c.estado !== "borrador") ? "Historia clínica laboral" : "Imprimir historia"}</Link>
                  </Button>
                )}
                {sesion.clinico && descargas && (
                  <Button variant="outline" asChild className="flex-1 xl:flex-none">
                    <Link href={`/imprimir/historia-laboral/${t.id}`} target="_blank"><BriefcaseBusiness /> Cargos y empleos</Link>
                  </Button>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {sesion.titularAdministrativo && (ambitos || fuera || pasarA || (!esRolEmpresa(sesion.rol) && (puedeInactivar || (!sesion.demo && sesion.clinico && sesion.rol === "administrador")))) && (
        <PanelAdministracion>
          {ambitos && (ambitos.error ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar los proyectos y las sucursales.</p> : <>
            <FormAmbito empresaId={ambitos.empresaId} trabajadorId={t.id} proyectos={ambitos.proyectos} sedes={ambitos.sedes} hoy={hoyCaracas()} />
            {Boolean(ambitos.historial?.length) && <ul className="space-y-1 text-sm">
              {ambitos.historial?.map(a => <li key={a.id}>
                {fecha(a.desde)}{a.hasta ? ` hasta antes del ${fecha(a.hasta)}` : " en adelante"} · {a.proyectos_empresa?.nombre ?? "Nómina general"} · {a.sedes?.nombre ?? "Sin sucursal"}
              </li>)}
            </ul>}
          </>)}
          {fuera && <ReingresarTrabajador
            trabajadorId={t.id}
            nombre={`${t.nombres} ${t.apellidos}`}
            estado={t.estado as "inactivo" | "egresado"}
            salida={t.fechaSalida ?? null}
            motivo={t.motivoInactivo ?? null}
            empresaActual={{ id: t.empresaId ?? "", nombre: t.empresa, activa: !t.empresaInactiva }}
            empresas={empresasActivas}
            hoy={hoyCaracas()}
          />}
          {pasarA && <PasarAEmpresa trabajadorId={t.id} empresaActual={t.empresa} empresas={pasarA} />}
          <div className="flex flex-wrap gap-2">
            {!esRolEmpresa(sesion.rol) && puedeInactivar && <InactivarTrabajador trabajadorId={t.id} nombre={`${t.nombres} ${t.apellidos}`} hoy={hoyCaracas()} />}
            {!sesion.demo && sesion.clinico && sesion.rol === "administrador" && <EliminarTrabajador trabajadorId={t.id} nombre={`${t.nombres} ${t.apellidos}`} />}
          </div>
        </PanelAdministracion>
      )}

      {examenVencido && (
        <div className="flex items-center gap-3 rounded-lg border border-alerta/30 bg-alerta/10 px-4 py-3 text-sm">
          <ShieldAlert className="size-5 shrink-0 text-alerta-texto" />
          Examen periódico vencido desde el {fecha(t.proximoExamen)}.
        </div>
      )}

      {alertas.length > 0 && (
        <AlertasPaciente alertas={alertas} puedeDescartar={["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "")} />
      )}
      {archivadas.length > 0 && <AvisoDistancia seguimiento={archivadas[0]} />}

      {porCumplir.length > 0 && (
        <Card className="gap-0 border-primary/30 py-0" data-bloque="ordenes-por-cumplir">
          <CardHeader className="px-5 pt-4 pb-0"><CardTitle className="text-base">Por cumplir en enfermería</CardTitle></CardHeader>
          <CardContent className="px-5"><ListaIndicaciones trabajadorId={t.id} puedeCumplir={signos} puedeImprimir={descargas} items={porCumplir} puedeAnular={emiteIndicacion} compacta /></CardContent>
        </Card>
      )}

      <Tabs key={t.id + String(abrirSeguimiento)} defaultValue={abrirSeguimiento ? "seguimiento" : "resumen"} className="min-w-0">
        <TabsList className="max-w-full flex-wrap justify-start group-data-[orientation=horizontal]/tabs:h-auto">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          {seguimiento && <TabsTrigger value="seguimiento">Seguimiento médico</TabsTrigger>}
          <TabsTrigger value="laboral">Laboral y riesgos</TabsTrigger>
          <TabsTrigger value="consultas">Consultas ({clinicas?.length ?? consultas.length})</TabsTrigger>
          {conBase && sesion.clinico && <TabsTrigger value="indicaciones">Indicaciones y récipes ({indicaciones.length})</TabsTrigger>}
          {sesion.clinico && !sesion.demo && <TabsTrigger value="enfermeria">Enfermería ({enfermeria.length})</TabsTrigger>}
          {verAdjuntos && <TabsTrigger value="historia">Historia laboral · Cargos y empleos ({empleos.length})</TabsTrigger>}
          {verAdjuntos && <TabsTrigger value="resultados">Estudios ({adjuntos.length})</TabsTrigger>}
        </TabsList>

        {seguimiento && <TabsContent value="seguimiento" className="mt-4 min-w-0">
          <SeguimientoMedico key={t.id + t.empresaId} trabajadorId={t.id} empresaId={t.empresaId ?? "demo"}
            puestoId={puestoActual?.puesto_id} demo={sesion.demo} />
        </TabsContent>}
        <TabsContent value="resumen" className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <LineaTiempo marcas={marcasTiempo} hoy={hoyCaracas()} />
          <Card>
            <CardHeader><CardTitle className="text-base">Datos personales</CardTitle></CardHeader>
            <CardContent>
              <Datos filas={[
                ["Fecha de nacimiento", fecha(t.fechaNacimiento)],
                ...(verSalud ? [["Grupo sanguíneo", t.grupoSanguineo] as [string, string | null]] : []),
                ["Lateralidad", textoLateralidad(t.lateralidad)],
                ["Teléfono", t.telefono],
                ["Correo", t.correo],
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Vigilancia de la salud</CardTitle></CardHeader>
            <CardContent>
              <Datos filas={[
                ["Estado", ETIQUETA_ESTADO[t.estado]],
                ["Última aptitud", fecha(t.aptitudFecha)],
                ["Próximo examen", fecha(t.proximoExamen)],
                ["Tipo de paciente", t.tipoPaciente],
              ]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="laboral" className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Puesto actual</CardTitle></CardHeader>
            <CardContent>
              <Datos filas={[
                ["Empresa", t.empresa],
                ["Dependencia", t.dependencia],
                ["Cargo", t.cargo || null],
                ["Turno", t.turno],
                ["Ingreso", fecha(t.fechaIngreso)],
              ]} />
            </CardContent>
          </Card>
          {periodos.length > 0 && (
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-base">Empresas y períodos anteriores</CardTitle></CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {periodos.map((p, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0">
                      <span><span className="font-medium">{p.empresa}</span>{p.cargo && <span className="text-muted-foreground"> · {p.cargo}</span>}</span>
                      <span className="text-muted-foreground">
                        {p.desde ? fecha(p.desde) : "Sin fecha"} – {fecha(p.hasta)} · {p.cierre === "inactivo" ? "Inactivo" : p.cierre === "egresado" ? "Egreso" : "Cambio de empresa"}
                        {p.motivo && ` (${p.motivo})`}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle className="text-base">Riesgos del puesto</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {GRUPOS_RIESGO.map(([clave, nombre]) => {
                const lista = t.riesgos[clave] ?? [];
                return (
                  <div key={clave} className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className="w-28 shrink-0 text-muted-foreground">{nombre}</span>
                    {lista.length ? lista.map((r) => (
                      <span key={r} className="rounded-md bg-muted px-2 py-0.5">{r}</span>
                    )) : <span className="text-muted-foreground/60">—</span>}
                  </div>
                );
              })}
            </CardContent>
          </Card>
          {conBase && (
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-base">Vacaciones y post vacacional</CardTitle></CardHeader>
              <CardContent>
                <Vacaciones trabajadorId={t.id} iniciales={vacaciones} diasPost={puestoActual?.empresas?.dias_post_vacacional ?? 5} hoy={hoyCaracas()} editable={anotaVacaciones} fechasPosv={consultas.filter((c) => /post\s*-?\s*vacacional/i.test(c.motivo)).map((c) => c.fecha.slice(0, 10))} />
              </CardContent>
            </Card>
          )}
          {conBase && (
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-base">Notificación de riesgos (LOPCYMAT art. 56.3)</CardTitle></CardHeader>
              <CardContent>
                <NotificacionesRiesgo
                  key={notificaciones.map((n) => n.id).join()}
                  elimina={!sesion.demo && sesion.rol === "administrador" && Boolean(sesion.clinico)}
                  trabajadorId={t.id}
                  puesto={{ id: puestoActual?.puesto_id ?? null, nombre: puestoActual?.puestos?.nombre ?? "", evaluadoEn: puestoActual?.puestos?.evaluado_en ?? null }}
                  iniciales={notificaciones}
                  edita={ROLES_NOTIFICAN.includes(sesion.rol ?? "")}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="consultas" className="mt-4 min-w-0">
          {clinicas ? <>
            <TablaConsultasClinicas trabajador={t.id} filas={clinicas}
              programar={admiteActividad(sesion, "citas") && !t.empresaInactiva && puedeProgramarEvaluacion(sesion) ? t.nombres + " " + t.apellidos : undefined} />
            <Link prefetch={false} className="mt-3 inline-block text-sm text-primary underline" href={`/imprimir/historia/${t.id}`}
              target="_blank" rel="noopener noreferrer">Ver formato detallado anterior</Link>
          </> : <>
          {atenciones === undefined && <p className="mb-3 text-sm" role="alert">No se pudo comprobar la historia completa. Vuelve a cargar la ficha para ver los diagnósticos.</p>}
          <Card className="py-0">
            {consultas.length === 0 ? (
              <div className="grid place-items-center gap-2 py-14 text-muted-foreground">
                <CalendarClock className="size-7" /> Sin consultas registradas.
              </div>
            ) : (
              <ul className="divide-y">
                {consultas.map((c) => (
                  <li key={c.id} className="relative flex flex-wrap items-center gap-4 px-5 py-3 transition hover:bg-muted/40">
                    {!c.demo && <Link href={`/atencion/${c.id}`} className="absolute inset-0" aria-label="Abrir consulta" />}
                    <span className="w-24 font-mono text-sm text-muted-foreground">{fecha(c.fecha)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{c.motivo}</div>
                      <div className="text-xs capitalize text-muted-foreground">{c.tipo} · {c.detalle}</div>
                    </div>
                    {c.aptitud && (
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTILO_APTITUD[c.aptitud])}>{ETIQUETA_APTITUD[c.aptitud]}</span>
                    )}
                    {!c.demo && descargas && <MenuImprimir consultaId={c.id} aptitud={Boolean(c.aptitud)} reposo={c.reposo} tratamiento={c.tratamiento} preoperatoria={/preoper/i.test(c.motivo)} compacto />}
                    {!c.demo && admiteActividad(sesion, "citas") && !t.empresaInactiva && puedeProgramarEvaluacion(sesion) && <MenuProximaEvaluacion consultaId={c.id} paciente={`${t.nombres} ${t.apellidos}`} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          </>}
        </TabsContent>
        {conBase && sesion.clinico && (
          <TabsContent value="indicaciones" className="mt-4">
            <Card className="py-0">
              <ListaIndicaciones trabajadorId={t.id} puedeCumplir={signos} puedeImprimir={descargas} items={indicaciones} puedeAnular={emiteIndicacion} />
            </Card>
          </TabsContent>
        )}
        {sesion.clinico && !sesion.demo && (
          <TabsContent value="enfermeria" className="mt-4">
            <Card>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">Tensión, tratamientos, curas, procedimientos y evolución de enfermería de este trabajador.</p>
                  {signos && <Button asChild size="sm" variant="outline"><Link href={`/enfermeria?trabajador=${t.id}#nueva`}><HeartPulse /> Nueva atención</Link></Button>}
                </div>
                <ListaAtenciones puedeRegistrar={signos} atenciones={enfermeria} puedeBorrarTodo={sesion.rol === "administrador" || sesion.rol === "gerente_medico"} vacio="Sin atenciones de enfermería." />
              </CardContent>
            </Card>
          </TabsContent>
        )}
        {verAdjuntos && (
          <TabsContent value="historia" className="mt-4">
            <Card><CardContent><HistoriaLaboral soloLectura={esEnfermeria} trabajadorId={t.id} empleos={empleos} /></CardContent></Card>
          </TabsContent>
        )}
        {verAdjuntos && (
          <TabsContent value="resultados" className="mt-4">
            <Card><CardContent><Adjuntos soloLectura={esEnfermeria} puedeAbrir={descargas} orgId={sesion.orgId!} trabajadorId={t.id} iniciales={adjuntos} catalogo={catalogoEstudios} consultas={consultas.filter((c) => !c.demo)} /></CardContent></Card>
          </TabsContent>
        )}
      </Tabs>
      </FrescoAlVolver>
    </div>
  );
}

function Datos({ filas }: { filas: [string, string | null][] }) {
  return (
    <dl className="divide-y text-sm">
      {filas.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2 first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
