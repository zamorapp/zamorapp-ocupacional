import { CompartirOrden } from "@/components/app/compartir-orden";
import type { Metadata } from "next";
import Link from "next/link";
import { Brain, CalendarClock, CheckCircle2, ClipboardList, Clock, Download, FileSpreadsheet, Inbox, ShieldAlert, Stethoscope, UserPlus, Users } from "lucide-react";
import { NuevaSolicitud } from "@/components/app/nueva-solicitud";
import { Pasos, pasosCita, pasosSolicitud } from "@/components/app/pasos";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listarCitas } from "@/lib/citas";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { empresaActivaId } from "@/lib/empresa-activa";
import { listarEmpresas } from "@/lib/empresas";
import { opciones } from "@/lib/listas";
import { ESTILO_APTITUD, ETIQUETA_APTITUD, fecha } from "@/lib/pacientes";
import { listarTrabajadores } from "@/lib/pacientes-datos";
import { obtenerSesion, primerNombre } from "@/lib/sesion";
import { empresaSoloLectura } from "@/lib/sesion-roles";
import { listarSolicitudes } from "@/lib/solicitudes";
import { ETIQUETA_SOLICITUD } from "@/lib/solicitudes-tipos";
import { cn } from "@/lib/utils";
import { CancelarSolicitud } from "./cancelar";
import { Refrescar } from "./refrescar";
import { HistorialAptitud } from "@/components/app/historial-aptitud";
import { SolicitarCita } from "./solicitar-cita";
import { puedePortal } from "@/lib/permisos-portal";
import { AnotarVacaciones } from "./anotar-vacaciones";
import { Propuestas, type GrupoPropuesta } from "./propuestas";
import { Bienvenida } from "@/components/app/bienvenida-portal";
import { datosOrganizacion } from "@/lib/organizacion";
import { listarPsicosocialesEmpresa } from "@/lib/psicosocial-datos";
import { ordenesDeCitas } from "@/lib/ordenes";
import { listarRiesgosEmpresa } from "@/lib/riesgos-datos";
import { crearClienteServidor } from "@/lib/supabase/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Portal" };
export const dynamic = "force-dynamic";

const ESTADO: Record<string, { texto: string; clase: string }> = {
  solicitada: { texto: "Solicitada", clase: "bg-aviso/20 text-aviso-texto" },
  citado: { texto: "Confirmada", clase: "bg-primary/15 text-primary" },
  en_espera: { texto: "En el servicio", clase: "bg-aviso/20 text-aviso-texto" },
  en_consulta: { texto: "En consulta", clase: "bg-primary text-primary-foreground" },
  atendido: { texto: "Atendido", clase: "bg-ok/15 text-ok-texto" },
  no_asistio: { texto: "No asistió", clase: "bg-alerta/15 text-alerta-texto" },
  cancelada: { texto: "Cancelada", clase: "bg-alerta/15 text-alerta-texto" },
};

export default async function Portal() {
  const hoy = hoyCaracas();
  const [sesion, citas, trabajadores, empresas, activa, listas, solicitudes, psicosociales, ordenes, mapasRiesgo] = await Promise.all([
    obtenerSesion(),
    listarCitas(sumarDias(hoy, -14), sumarDias(hoy, 90)),
    listarTrabajadores(),
    listarEmpresas(true),
    empresaActivaId(),
    obtenerSesion().then((s) => opciones(s.orgId, ["motivo_consulta", "tipo_solicitud"])),
    listarSolicitudes({ limite: 20 }),
    listarPsicosocialesEmpresa(),
    ordenesDeCitas(),
    listarRiesgosEmpresa().catch(() => []),
  ]);
  // Otra hora propuesta por el servicio: una tarjeta para responder (varios trabajadores de la misma propuesta juntos)
  const grupos = new Map<string, GrupoPropuesta>();
  for (const c of citas) {
    const p = c.estado === "solicitada" ? c.propuesta : null;
    if (!p) continue;
    const k = [c.empresaId, c.motivo, p.fecha, p.desde, p.hasta, p.modo, p.nota].join("·");
    const g = grupos.get(k) ?? { ids: [], nombres: [], empresaId: c.empresaId, motivo: c.motivo, propuesta: p };
    g.ids.push(c.id); g.nombres.push(c.paciente);
    grupos.set(k, g);
  }
  const org = await datosOrganizacion();
  const empresa = empresas.find((e) => e.id === activa) ?? (empresas.length === 1 ? empresas[0] : null);
  const deHoy = citas.filter((c) => c.fecha === hoy && c.estado !== "cancelada");
  const proximas = citas.filter((c) => c.fecha > hoy && ["solicitada", "citado"].includes(c.estado));
  const evaluados = trabajadores
    .filter((t) => t.aptitud && t.aptitudFecha)
    .sort((a, b) => (b.aptitudFecha ?? "").localeCompare(a.aptitudFecha ?? ""))
    .slice(0, 8);
  // Supervisor, delegado, auditor y trabajador solo consultan: pedir citas, cargar nómina y solicitudes es de RR. HH.
  const gestiona = !empresaSoloLectura(sesion.rol);
  // Órdenes y relación del mes: RR. HH., auditor y el servicio (supervisor, delegado y trabajador no la ven)
  // y el administrador puede quitárselas a cada persona (Usuarios y roles): consultas, relación del mes y descargas
  const veRelacion = !["supervisor", "delegado_prevencion", "trabajador"].includes(sesion.rol ?? "") && puedePortal(sesion, "relacion");
  const pideCitas = gestiona && puedePortal(sesion, "citas");
  const descarga = puedePortal(sesion, "descargas");
  const vigentes = trabajadores.filter((t) => t.estado === "activo" || t.estado === "reposo");
  const vencidos = vigentes.filter((t) => t.proximoExamen && t.proximoExamen < hoy).length;
  const aviso = sumarDias(hoy, empresa?.diasAvisoExamen ?? 30);
  const porVencer = vigentes.filter((t) => t.proximoExamen && t.proximoExamen >= hoy && t.proximoExamen <= aviso).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Refrescar org={sesion.demo?null:sesion.orgId} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{empresa?.razonSocial ?? "Portal de empresas"}</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hola, {primerNombre(sesion.nombre)}</h1>
        </div>
        {/* Celular: «Solicitar cita» primero y a todo el ancho; las demás en dos columnas parejas */}
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap [&_a]:max-sm:w-full [&>*]:max-sm:min-w-0 max-sm:[&_button]:w-full">
          {sesion.rol === "gerente_empresa" && !sesion.demo && (
            <Button variant="outline" asChild><Link href="/portal/facturas">Facturas de honorarios</Link></Button>
          )}
          {sesion.rol === "gerente_empresa" && !sesion.demo && puedePortal(sesion, "nomina") && (
            <Button variant="outline" asChild><Link href="/portal/nomina"><ClipboardList /> Actualizar nómina</Link></Button>
          )}
          {gestiona && <Button variant="outline" asChild><Link href="/pacientes/importar"><FileSpreadsheet /> Cargar nómina</Link></Button>}
          <Button variant="outline" asChild><Link href="/pacientes"><UserPlus /> Trabajadores</Link></Button>
          {gestiona && <AnotarVacaciones />}
          {pideCitas && <div className="col-span-2 max-sm:order-first sm:contents"><SolicitarCita motivos={listas.motivo_consulta.map((m) => ({ id: m.id, nombre: m.nombre }))} manana={sumarDias(hoy, 1)} empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }))} empresaActiva={empresa?.id ?? null} /></div>}
        </div>
      </div>
      {sesion.rol === "gerente_empresa" && !sesion.demo && sesion.orgId && (
        <Suspense fallback={null}><EvaluacionesFirmadas org={sesion.orgId} empresa={activa} descargas={descarga} /></Suspense>
      )}

      {!sesion.demo && <Bienvenida servicio={org.nombre} />}

      <Propuestas grupos={[...grupos.values()]} manana={sumarDias(hoy, 1)} gestiona={gestiona} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { t: "Trabajadores", v: trabajadores.filter((x) => x.estado !== "egresado").length, i: Users },
          { t: "Citas hoy", v: deHoy.length, i: CalendarClock },
          { t: "Próximas citas", v: proximas.length, i: Clock },
          { t: "Exámenes vencidos", v: vencidos, i: Stethoscope, d: porVencer ? `${porVencer} vencen en ${empresa?.diasAvisoExamen ?? 30} días` : undefined },
        ].map(({ t, v, i: Icono, d }) => (
          <Card key={t} className="gap-1 py-4">
            <CardContent className="px-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icono className="size-4" /> {t}</div>
              <div className="text-3xl font-semibold">{v}</div>
              {d && <div className="text-xs text-aviso-texto">{d}</div>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="size-5 text-primary" /> Hoy en el servicio médico</CardTitle></CardHeader>
          <CardContent className="px-0">
            {deHoy.length === 0 ? <p className="px-6 py-6 text-center text-sm text-muted-foreground">Sin citas para hoy.</p> : (
              <ul className="divide-y">
                {deHoy.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                    <span className="w-12 font-mono text-muted-foreground">{c.hora ?? "—"}</span>
                    <div className="min-w-0 flex-1"><div className="font-medium">{c.paciente}</div><div className="text-xs text-muted-foreground">{c.motivo ?? "Sin motivo"}{c.telemedicina && " · Telemedicina"}</div><Pasos pasos={pasosCita(c)} className="mt-0.5" /></div>
                    {pideCitas && ordenes.has(c.id) && ["solicitada", "citado"].includes(c.estado) && <CompartirOrden cita={c.id} />}
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTADO[c.estado]?.clase)}>{ESTADO[c.estado]?.texto}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="px-6 pt-2 text-[11px] text-muted-foreground">Se actualiza automáticamente mientras tienes el portal abierto.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock className="size-5 text-primary" /> Próximas citas y solicitudes</CardTitle></CardHeader>
          <CardContent className="px-0">
            {proximas.length === 0 ? <p className="px-6 py-6 text-center text-sm text-muted-foreground">Sin citas próximas.{gestiona ? " Usa «Solicitar cita»." : ""}</p> : (
              <ul className="divide-y">
                {proximas.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                    <span className="w-24 font-mono text-muted-foreground">{fecha(c.fecha)}{c.hora && ` ${c.hora}`}</span>
                    <div className="min-w-0 flex-1"><div className="font-medium">{c.paciente}</div><div className="text-xs text-muted-foreground">{c.motivo ?? "Sin motivo"}{c.telemedicina && " · Telemedicina"}</div><Pasos pasos={pasosCita(c)} className="mt-0.5" /></div>
                    {pideCitas && ordenes.has(c.id) && ["solicitada", "citado"].includes(c.estado) && <CompartirOrden cita={c.id} />}
                    {ordenes.get(c.id) && <a href={`/imprimir/orden/${ordenes.get(c.id)!.id}`} className="rounded-full border border-primary/40 px-2.5 py-0.5 font-mono text-xs font-medium text-primary hover:bg-primary/10" title="Ver e imprimir la orden de evaluación">Orden {String(ordenes.get(c.id)!.numero).padStart(5, "0")}</a>}
                    {c.estado === "solicitada" && c.propuesta
                      ? <a href="#propuestas" className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">Responder hora propuesta</a>
                      : <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTADO[c.estado]?.clase)}>{ESTADO[c.estado]?.texto}</span>}
                    {gestiona && c.estado === "solicitada" && <CancelarSolicitud id={c.id} />}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base"><CheckCircle2 className="size-5 text-ok-texto" /> Evaluaciones recientes</CardTitle>
          {veRelacion && <Link href="/portal/ordenes" className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><ClipboardList className="size-4" /> Órdenes y relación de atendidos</Link>}
        </CardHeader>
        <CardContent className="px-0">
          {evaluados.length === 0 ? <p className="px-6 py-6 text-center text-sm text-muted-foreground">Aún no hay evaluaciones.</p> : (
            <ul className="divide-y">
              {evaluados.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                  <span className="w-24 font-mono text-muted-foreground">{fecha(t.aptitudFecha)}</span>
                  <Link href={`/pacientes/${t.id}`} className="min-w-0 flex-1 font-medium hover:text-primary">{t.nombres} {t.apellidos}<span className="block text-xs font-normal text-muted-foreground">{t.cargo}</span></Link>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTILO_APTITUD[t.aptitud!])}>{ETIQUETA_APTITUD[t.aptitud!]}</span>
                  <span className="text-xs text-muted-foreground">vence {fecha(t.proximoExamen)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="px-6 pt-2 text-[11px] text-muted-foreground">Por confidencialidad médica solo se muestra la aptitud y las restricciones, nunca diagnósticos.</p>
        </CardContent>
      </Card>

      {psicosociales.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Brain className="size-5 text-primary" /> Evaluaciones de riesgos psicosociales</CardTitle></CardHeader>
          <CardContent className="px-0">
            <ul className="divide-y">
              {psicosociales.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                  <span className="w-24 font-mono text-muted-foreground">{fecha(p.cerradaEn ?? p.inicio)}</span>
                  <span className="min-w-0 flex-1 font-medium">{p.titulo}<span className="block text-xs font-normal text-muted-foreground">{p.empresa}</span></span>
                  {descarga && <Button variant="outline" size="sm" asChild><a href={`/imprimir/psicosocial/${p.id}`}><Download /> Informe</a></Button>}
                </li>
              ))}
            </ul>
            <p className="px-6 pt-2 text-[11px] text-muted-foreground">Resultados agregados del cuestionario anónimo: nunca respuestas de una persona.</p>
          </CardContent>
        </Card>
      )}

      {mapasRiesgo.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="size-5 text-primary" /> Identificación de riesgos y mapa de riesgos</CardTitle></CardHeader>
          <CardContent className="px-0">
            <ul className="divide-y">
              {mapasRiesgo.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                  <span className="w-24 font-mono text-muted-foreground">{fecha(p.cerradaEn ?? p.fecha)}</span>
                  <span className="min-w-0 flex-1 font-medium">{p.titulo}<span className="block text-xs font-normal text-muted-foreground">{p.empresa}</span></span>
                  {descarga && <Button variant="outline" size="sm" asChild><a href={`/imprimir/riesgos/${p.id}`}><Download /> Informe y mapa</a></Button>}
                </li>
              ))}
            </ul>
            <p className="px-6 pt-2 text-[11px] text-muted-foreground">Riesgos de cada puesto y su mapa, para publicarlos en el sitio de trabajo (LOPCYMAT art. 56.3).</p>
          </CardContent>
        </Card>
      )}

      <Card id="solicitudes" className="scroll-mt-20">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base"><Inbox className="size-5 text-primary" /> Solicitudes al servicio médico</CardTitle>
          {gestiona && <NuevaSolicitud tipos={listas.tipo_solicitud.map((t) => ({ id: t.id, nombre: t.nombre }))} empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }))} />}
        </CardHeader>
        <CardContent className="px-0">
          {solicitudes.length === 0 ? <p className="px-6 py-6 text-center text-sm text-muted-foreground">¿Necesitas un informe, una copia o una constancia? Usa «Nueva solicitud».</p> : (
            <ul className="divide-y">
              {solicitudes.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm">
                  <span className="w-24 font-mono text-muted-foreground">{fecha(s.creadoEn.slice(0, 10))}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{s.tipo}{s.trabajador && <span className="font-normal text-muted-foreground"> · {s.trabajador}</span>}</div>
                    <div className="line-clamp-2 text-xs text-muted-foreground">{s.soloSalud ? "Respuesta con datos médicos: la recibe el personal de salud de la empresa." : s.respuesta ? `Respuesta: ${s.respuesta}` : s.detalle}</div>
                    <Pasos pasos={pasosSolicitud(s)} className="mt-0.5" />
                  </div>
                  {s.documento && !s.soloSalud && descarga && <Button variant="outline" size="sm" asChild><a href={`/api/solicitudes/${s.id}?descargar=1`}><Download /> Descargar documento</a></Button>}
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ETIQUETA_SOLICITUD[s.estado].clase)}>{ETIQUETA_SOLICITUD[s.estado].texto}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

async function EvaluacionesFirmadas({ org, empresa, descargas }: { org: string; empresa: string | null; descargas: boolean }) {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("evaluaciones_firmadas_rrhh", {
    p_org: org, ...(empresa ? { p_empresa: empresa } : {}),
  }, { get: true });
  const filas = data as { consulta_id: string; trabajador: string; fecha: string; constancia_lista: boolean }[] | null;
  return (
    <Card id="evaluaciones-firmadas" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><CheckCircle2 className="size-5 text-primary" /> Evaluaciones firmadas</CardTitle>
      </CardHeader>
      <CardContent>
        {error ? <p role="status" className="text-sm text-muted-foreground">Para consultar las evaluaciones firmadas hace falta conexión.</p>
          : filas?.length ? <ul className="divide-y">
            {filas.map((f) => (
              <li key={f.consulta_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{f.trabajador}</p>
                  <p className="text-sm text-muted-foreground">{fecha(f.fecha)} · Consulta firmada</p>
                </div>
                {descargas && (f.constancia_lista
                  ? <Button size="sm" variant="outline" asChild><a href={`/api/portal/constancias/${f.consulta_id}`}><Download /> Descargar constancia</a></Button>
                  : <span className="text-sm text-muted-foreground">Constancia aún no disponible</span>)}
              </li>
            ))}
          </ul> : <p className="text-sm text-muted-foreground">No hay evaluaciones realizadas o firmadas recientemente.</p>}
        {descargas && <HistorialAptitud key={org + empresa} org={org} empresa={empresa}/>}
        {descargas && <a className="mt-3 inline-block text-sm text-primary underline" href="#solicitudes">Otros documentos en Solicitudes</a>}
      </CardContent>
    </Card>
  );
}
