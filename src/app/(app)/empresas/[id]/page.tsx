import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, Building2, PersonStanding, Printer, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Semaforo } from "@/components/app/semaforo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listarEmpresas } from "@/lib/empresas";
import { opciones } from "@/lib/listas";
import { estructuraEmpresa, horasEmpresa } from "@/lib/puestos";
import { claveRiesgo, GRUPOS, nivelRiesgo, riesgoMaximo } from "@/lib/puestos-tipos";
import { obtenerSesion } from "@/lib/sesion";
import { cn } from "@/lib/utils";
import { FormEmpresa } from "../nueva-empresa";
import { PanelAdministracion } from "@/components/app/panel-administracion";
import { FormSucursal } from "./form-sucursal";
import { FormProyecto } from "./form-proyecto";
import { NuevaCita } from "../../atencion/nueva-cita";
import { hoyCaracas } from "@/lib/fecha";
import { InvitarRrhh } from "../invitar-rrhh";
import { Dependencias } from "./dependencias";
import { HorasTrabajadas } from "./horas-trabajadas";
import { EditorPuesto } from "./editor-puesto";
import { CargarLogo } from "@/components/app/cargar-logo";
import { BotonNotificarPuesto } from "@/components/app/notificacion-riesgos";
import { ROLES_NOTIFICAN } from "@/lib/notificacion-riesgos";
import { crearClienteServidor } from "@/lib/supabase/server";
import { guardarLogoEmpresa } from "../acciones";
import { envioAutoEmpresa, ROLES_ENVIO_AUTO } from "@/lib/envio-auto";
import { listarContactos } from "@/lib/envios";
import { EnvioAutoConstancias } from "./envio-auto";
import { BotonDepurarNomina, DepurarNomina } from "./depurar-nomina";
import { revisionDepuracion } from "./depurar-nomina-acciones";
import { NuevaEvaluacion } from "../../ergonomia/nueva-evaluacion";
import { ROLES_ERGONOMIA } from "@/lib/ergonomia";
import { programasDeEmpresa } from "@/lib/vigilancia-programas";
import { ROLES_PROGRAMAS } from "@/lib/agentes/roles";
import { ROLES_VIGILANCIA_PROYECTOS } from "@/lib/vigilancia-proyectos";
import { ProgramasVigilancia } from "./programas";

export const metadata: Metadata = { title: "Empresa" };
export const dynamic = "force-dynamic";

export default async function EmpresaDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ depurar?: string }> }) {
  const { id } = await params;
  const sesion = await obtenerSesion();
  const [empresas, estructura, listas, horas] = await Promise.all([listarEmpresas(true), estructuraEmpresa(id), opciones(sesion.orgId, ["agente_riesgo", "turno", "motivo_consulta"]), horasEmpresa(id)]);
  const empresa = empresas.find((e) => e.id === id);
  if (!empresa) notFound();
  // El logo se lee aparte para no cargar imágenes en las listas de empresas
  const db = sesion.demo ? null : await crearClienteServidor();
  const [datosLogo, sucursales, proyectos] = db ? await Promise.all([
    db.from("empresas").select("logo").eq("id", id).maybeSingle(),
    db.from("sedes").select("id, nombre, direccion, activa").eq("empresa_id", id).eq("org_id", sesion.orgId!).order("nombre"),
    db.from("proyectos_empresa").select("id, contrato, nombre, desde, hasta").eq("empresa_id", id).eq("org_id", sesion.orgId!).order("contrato"),
  ]) : [null, null, null];
  const logo = datosLogo?.data?.logo as string | null ?? null;
  const { dependencias, puestos } = estructura;
  const editaPuestos = !sesion.demo && ["administrador", "coordinador_sst", "gerente_medico"].includes(sesion.rol ?? "");
  const esAdmin = !sesion.demo && sesion.rol === "administrador";
  const evaluaErgonomia = !sesion.demo && ROLES_ERGONOMIA.includes(sesion.rol ?? "");
  // Constancias automáticas a RR. HH.: la ve el personal del servicio; la cambia quien firma con criterio médico
  const veEnvioAuto = !sesion.demo && Boolean(sesion.orgId) && ["administrador", "gerente_medico", "medico", "enfermeria", "recepcion"].includes(sesion.rol ?? "");
  const [envioAuto, contactos] = veEnvioAuto ? await Promise.all([envioAutoEmpresa(id, sesion.orgId!), listarContactos(id)]) : [null, []];
  const contactosWa = contactos.filter((c) => c.telefono).map((c) => ({ nombre: c.nombre, telefono: c.telefono! }));
  // Revisión de nómina con RR. HH. por enlace: la maneja quien actualiza la nómina (administrador o personal de salud)
  // Programas de vigilancia: los ve quien ve la empresa; los editan administrador, gerente médico, médico y coordinador SST (misma regla que la RLS)
  const programas = sesion.demo ? [] : await programasDeEmpresa(id);
  const editaProgramas = !sesion.demo && ROLES_PROGRAMAS.includes(sesion.rol ?? "");
  const depura = !sesion.demo && Boolean(sesion.orgId) && (sesion.clinico || sesion.rol === "administrador");
  const revision = depura ? await revisionDepuracion(id) : null;
  const abrirDepuracion = (await searchParams).depurar === "1";
  const puedeAgendar = !sesion.demo && empresa.activa && !empresa.esParticular &&
    ["administrador", "gerente_medico", "medico", "enfermeria", "recepcion", "coordinador_sst"].includes(sesion.rol ?? "");
  const sinValorar = puestos.filter((p) => Object.values(p.riesgos).some((l) => (l ?? []).length) && !riesgoMaximo(p)).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Link href="/empresas" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Empresas
      </Link>

      <header className="flex flex-wrap items-start gap-4 rounded-2xl border bg-linear-to-br from-primary/10 via-card to-card p-4 sm:p-6">
        <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><Building2 className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{empresa.razonSocial}</h1>
          <p className="text-sm text-muted-foreground">
            {[empresa.rif, empresa.nil && `NIL ${empresa.nil}`, empresa.actividad, empresa.municipio].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm"><Users className="size-4" /> {empresa.trabajadores} trabajadores · {puestos.length} puestos · {dependencias.length} dependencias</p>
        </div>
        {/* En el teléfono los botones van debajo del título, a todo el ancho (no le quitan espacio al nombre) */}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
          {puedeAgendar && <NuevaCita principal habilitado fecha={hoyCaracas()} empresaActiva={id} empresaFija={id}
            empresas={[{ id, nombre: empresa.razonSocial }]}
            motivos={listas.motivo_consulta.map(m => ({ id: m.id, nombre: m.nombre, grupo: m.grupo }))} />}
          <Button variant="outline" asChild><Link href={`/pacientes?nomina=${id}`}><Users /> Ver trabajadores</Link></Button>
          {!sesion.demo && !empresa.esParticular && ["administrador", "gerente_medico"].includes(sesion.rol ?? "") && (
            <Button variant="outline" asChild><Link href={`/imprimir/prestacion-servicios/${id}`}>Constancia de prestación de servicios</Link></Button>
          )}
          {esAdmin && empresa.activa && !empresa.esParticular && (empresa.gestionaProyectos || empresa.gestionaSucursales) && (
            <Button variant="outline" asChild><Link href={`/pacientes/importar?ambito=1&empresa=${id}`}>Importar grupo</Link></Button>
          )}
          <Button variant="outline" asChild><a href="#programas">Programas de vigilancia</a></Button>
          {db && sesion.clinico && !empresa.esParticular && ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "") && (
            <Button variant="outline" asChild><Link href={`/empresas/${id}/indicadores`}>Indicadores generales</Link></Button>
          )}
          {!sesion.demo && !empresa.esParticular && ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "") && (
            <Button variant="outline" asChild><Link href={`/empresas/${id}/vigilancia-proyectos`} prefetch={false}>Vigilancia por proyecto</Link></Button>
          )}
        </div>
      </header>

      {db && !empresa.esParticular && (empresa.gestionaSucursales || Boolean(sucursales?.data?.length)) && (
        <Card>
          <CardHeader><CardTitle>Sucursales</CardTitle></CardHeader>
          <CardContent>
            {sucursales?.error ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar las sucursales.</p> :
              sucursales?.data?.length ? <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sucursales.data.map(sede => <li key={sede.id} className="rounded-lg border p-3">
                  <p className="font-medium">{sede.nombre}{!sede.activa && <span className="ml-2 text-xs text-muted-foreground">Inactiva</span>}</p>
                  {sede.direccion && <p className="text-sm text-muted-foreground">{sede.direccion}</p>}
                  {ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "") &&
                    <Link className="text-sm text-primary hover:underline" href={`/empresas/${id}/indicadores?ambito=sucursal&unidad=${sede.id}`}>Ver indicadores</Link>}
                </li>)}
              </ul> : <p className="text-sm text-muted-foreground">Aún no hay sucursales registradas.</p>}
          </CardContent>
        </Card>
      )}

      {db && !empresa.esParticular && (empresa.gestionaProyectos || Boolean(proyectos?.data?.length)) && (
        <Card>
          <CardHeader><CardTitle>Proyectos por contrato</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {proyectos?.error ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar los proyectos.</p> :
              proyectos?.data?.length ? <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {proyectos.data.map(p => <li key={p.id} className="space-y-1 rounded-lg border p-3">
                  <p className="text-sm text-muted-foreground">Contrato {p.contrato}</p>
                  <p className="font-medium">{p.nombre}</p>
                  {ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "") &&
                    <div className="flex flex-wrap gap-3 text-sm text-primary">
                      {sesion.clinico && <Link className="hover:underline" href={`/empresas/${id}/indicadores?ambito=proyecto&unidad=${p.id}`}>Ver indicadores</Link>}
                      <Link className="hover:underline" href={`/empresas/${id}/vigilancia-proyectos#contrato-${encodeURIComponent(p.contrato)}`}>Borradores del contrato</Link>
                    </div>}
                </li>)}
              </ul> : <p className="text-sm text-muted-foreground">Aún no hay proyectos registrados.</p>}
            {ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "") &&
              <Button variant="outline" asChild><Link href={`/empresas/${id}/indicadores?ambito=consolidado`}>Consolidado de proyectos</Link></Button>}
          </CardContent>
        </Card>
      )}

      {(esAdmin || depura || veEnvioAuto) && <PanelAdministracion abrir={depura && abrirDepuracion}>
        <div className="flex flex-wrap gap-2">
          {esAdmin && <InvitarRrhh empresaId={id} empresa={empresa.razonSocial} contactos={contactosWa} />}
          {depura && <BotonDepurarNomina empresaId={id} empresa={empresa.razonSocial} enNomina={empresa.trabajadores} revision={revision} contactos={contactosWa} abrir={abrirDepuracion} />}
          {esAdmin && <FormEmpresa habilitado empresa={empresa} dependencias={dependencias.map((d) => d.nombre)} />}
        </div>
        {esAdmin && empresa.activa && !empresa.esParticular && empresa.gestionaSucursales && <FormSucursal empresaId={id} />}
        {esAdmin && empresa.activa && !empresa.esParticular && empresa.gestionaProyectos && <FormProyecto empresaId={id} />}
        {esAdmin && (
          <Card className="h-fit">
            <CardHeader><CardTitle className="text-base">Logo para los informes</CardTitle></CardHeader>
            <CardContent>
              <CargarLogo
                inicial={logo}
                editable={esAdmin}
                guardar={guardarLogoEmpresa.bind(null, id)}
                ayuda="Sale a la derecha del membrete en constancias, reposos, informes y demás documentos de los trabajadores de esta empresa. PNG con fondo transparente se ve mejor."
              />
            </CardContent>
          </Card>
        )}
          {veEnvioAuto && (
            <Card className="h-fit">
              <CardHeader><CardTitle className="text-base">Constancias automáticas a RR. HH.</CardTitle></CardHeader>
              <CardContent>
                <EnvioAutoConstancias empresaId={id} inicial={envioAuto} editable={ROLES_ENVIO_AUTO.includes(sesion.rol ?? "")} anotaClave={["administrador", "gerente_medico"].includes(sesion.rol ?? "")}
                  correos={[...new Set(contactos.map((c) => c.correo?.toLowerCase()).filter((c): c is string => Boolean(c)))]} />
              </CardContent>
            </Card>
          )}
        {revision && <DepurarNomina key={`${revision.id}-${revision.actualizado_en}-${revision.estado}-${revision.abierto_en}`} empresaId={id} revision={revision} />}
      </PanelAdministracion>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="h-fit">
            <CardHeader><CardTitle className="text-base">Dependencias o departamentos</CardTitle></CardHeader>
            <CardContent><Dependencias empresaId={id} dependencias={dependencias} editable={esAdmin} /></CardContent>
          </Card>
          <Card className="h-fit">
            <CardHeader><CardTitle className="text-base">Horas hombre trabajadas</CardTitle></CardHeader>
            <CardContent><HorasTrabajadas empresaId={id} inicial={horas} trabajadoresActuales={empresa.trabajadores} editable={editaPuestos} /></CardContent>
          </Card>
          <Card id="programas" className="h-fit scroll-mt-20">
            <CardHeader><CardTitle className="text-base">Programas de vigilancia</CardTitle></CardHeader>
            <CardContent>
              <ProgramasVigilancia empresaId={id} programas={programas} dependencias={dependencias} editable={editaProgramas}
                puestos={puestos.map((p) => ({ id: p.id, nombre: p.nombre }))} />
            </CardContent>
          </Card>
        </div>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">Puestos de trabajo y matriz de riesgos</h2>
            {sinValorar > 0 && <span className="rounded-full bg-aviso/20 px-2.5 py-0.5 text-xs font-medium text-aviso-texto">{sinValorar} sin valorar</span>}
            <div className="ml-auto">
              {editaPuestos && <EditorPuesto empresaId={id} dependencias={dependencias} agentes={listas.agente_riesgo} turnos={listas.turno} />}
            </div>
          </div>

          {puestos.length === 0 ? (
            <div className="grid place-items-center gap-2 rounded-2xl border border-dashed bg-card py-14 text-center text-muted-foreground">
              <Briefcase className="size-8" />
              Sin puestos. Se crean solos al importar la nómina o con Nuevo puesto.
            </div>
          ) : (
            <div className="space-y-3">
              {puestos.map((p) => {
                const max = riesgoMaximo(p);
                return (
                  <Card key={p.id} className="gap-3 py-4">
                    <CardContent className="space-y-3 px-5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">{p.nombre}</span>
                        {p.codigo && <span className="rounded bg-muted px-1.5 font-mono text-xs text-muted-foreground">{p.codigo}</span>}
                        <span className="text-sm text-muted-foreground">{[p.dependencia, p.turno, `${p.trabajadores} trab.`].filter(Boolean).join(" · ")}</span>
                        {max && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", max.clase)}>Riesgo máx.: {max.texto}</span>}
                        <div className="ml-auto flex items-center gap-1">
                          {!sesion.demo && (
                            <Button variant="ghost" size="sm" asChild>
                              <a href={`/imprimir/puesto/${p.id}`} target="_blank" rel="noopener" title="Informe de evaluación del puesto"><Printer /> Informe</a>
                            </Button>
                          )}
                          {evaluaErgonomia && (
                            <NuevaEvaluacion
                              empresas={[]}
                              empresaInicial={id}
                              puestos={{}}
                              fijo={{ empresaId: id, puestoId: p.id, puesto: p.nombre, tareas: p.tareas }}
                              boton={<Button variant="ghost" size="sm" title="Evaluación ergonómica (RULA, REBA)"><PersonStanding /> Ergonomía</Button>}
                            />
                          )}
                          {!sesion.demo && ROLES_NOTIFICAN.includes(sesion.rol ?? "") && <BotonNotificarPuesto puestoId={p.id} trabajadores={p.trabajadores} />}
                          {editaPuestos && <EditorPuesto empresaId={id} puesto={p} dependencias={dependencias} agentes={listas.agente_riesgo} turnos={listas.turno} />}
                        </div>
                      </div>
                      {p.tareas && <p className="line-clamp-2 text-sm text-muted-foreground">{p.tareas}</p>}
                      <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
                        {GRUPOS.map(([g, nombre]) => (
                          <div key={g} className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="w-24 text-muted-foreground">{nombre}</span>
                            {(p.riesgos[g] ?? []).length === 0 ? (
                              <span className="text-muted-foreground/60">—</span>
                            ) : (
                              (p.riesgos[g] ?? []).map((a) => {
                                const n = nivelRiesgo(p.evaluacion[claveRiesgo(g, a)]);
                                return (
                                  <span key={a} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5">
                                    <Semaforo estado={n?.estado ?? "aviso"} className={n ? "" : "opacity-30"} /> {a}
                                  </span>
                                );
                              })
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
