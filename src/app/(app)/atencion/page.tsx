import { admiteActividad } from "@/lib/candados";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { soloMias } from "@/lib/panel-rol";
import { BookOpen, CalendarCog, History, ChevronLeft, ChevronRight, ClipboardList, FileSpreadsheet, ScanText, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MasAcciones } from "@/components/app/mas-acciones";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarCitas, listarSolicitudes } from "@/lib/citas";
import { ahora, hoyCaracas, sumarDias } from "@/lib/fecha";
import { listarConsultas } from "@/lib/consultas";
import { ETIQUETA_ESTADO_CONSULTA } from "@/lib/consultas-tipos";
import { opciones } from "@/lib/listas";
import { ESTILO_APTITUD, ETIQUETA_APTITUD, fecha } from "@/lib/pacientes";
import { obtenerSesion } from "@/lib/sesion";
import { empresaActivaId } from "@/lib/empresa-activa";
import { listarEmpresas } from "@/lib/empresas";
import { cn } from "@/lib/utils";
import { vinculoCita } from "@/lib/cita-lote-id";
import { ColaAtencion } from "./cola-atencion";
import { AvisoPospuesta, BotonPosponer } from "./posponer";
import { EnVivo } from "@/components/app/en-vivo";
import { datosOrganizacion } from "@/lib/organizacion";
import { PLANTILLA_CITA } from "@/lib/mensajes";
import { NuevaCita } from "./nueva-cita";
import { recordarResultados } from "@/lib/recordatorios";
import { trabajadoresConAlerta } from "@/lib/alertas";
import { puedeProgramarEvaluacion } from "@/lib/proxima-evaluacion";
import { MenuProximaEvaluacion } from "./proxima-evaluacion";
import { vigilarPlazos } from "@/lib/centinela";
import { NuevaConsulta } from "./nueva-consulta";
import { Solicitudes, type Contacto } from "./solicitudes";
import { crearClienteServidor } from "@/lib/supabase/server";
import { EnlacePaciente, PorRevisar } from "./enlace-paciente";
import { BandejaCargando, BandejaSinLeer } from "./bandeja-enlace";
import { listarSolicitudesPaciente } from "./paciente-enlace-acciones";
import { extrasEnlace, resumenPerfiles } from "@/lib/registro-documentos-servidor";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { RefrescarAlVolver } from "@/components/app/refrescar-al-volver";

export const metadata: Metadata = { title: "Atención médica" };
export const dynamic = "force-dynamic";

const ESTILO_ESTADO = {
  borrador: "bg-aviso/20 text-aviso-texto",
  cerrada: "bg-ok/15 text-ok-texto",
  firmada: "bg-primary/15 text-primary",
};

const FILTROS_INICIO = {
  abiertas: { estado: "borrador", titulo: "Consultas abiertas", detalle: "Empezadas y sin cerrar · todas las empresas", vacio: "No hay consultas abiertas." },
  "por-firmar": { estado: "cerrada", titulo: "Consultas por firmar", detalle: "Cerradas sin firma · todas las empresas", vacio: "No hay consultas por firmar." },
} as const;

export default async function Atencion({ searchParams }: { searchParams: Promise<{ dia?: string; empresas?: string; ver?: string; nueva?: string }> }) {
  const [{ dia: diaParam, empresas: verEmpresas, ver: verParam, nueva }, sesion] = await Promise.all([searchParams, obtenerSesion()]);
  const hoy = hoyCaracas();
  const dia = diaParam && /^\d{4}-\d{2}-\d{2}$/.test(diaParam) ? diaParam : hoy;
  const desde = sumarDias(hoy, -30);
  // «Ver 30 días» desde Últimos atendidos (Inicio): las consultas de todas las empresas, sin la empresa activa
  const todas = verEmpresas === "todas";
  const registro = admiteActividad(sesion, "registro");
  const rapidas = verParam === "rapidas" && sesion.clinico && sesion.titularAdministrativo;
  // «Consultas abiertas» y «Por firmar» del Inicio: la lista exacta que cuenta la tarjeta (misma regla que inicio_conteos)
  const ver = verParam && verParam in FILTROS_INICIO ? FILTROS_INICIO[verParam as keyof typeof FILTROS_INICIO] : null;
  const listaConsultas = () => ver
    ? listarConsultas({ estados: [ver.estado], sinImportadas: true, todas: true, limite: 500, medicoId: soloMias(sesion) ? sesion.usuarioId : undefined })
    : listarConsultas({ desde, todas, rapidas });
  const [consultas, citas, listas, solicitudes, org, , , empresas, activa] = await Promise.all([
    sesion.demo || (sesion.rol === "enfermeria" && !sesion.clinico) ? [] : listaConsultas(),
    sesion.demo ? [] : listarCitas(dia),
    opciones(sesion.orgId, ["motivo_consulta", "grupo_paraclinicos", "paraclinico", "recomendacion_paciente"]),
    sesion.demo || !sesion.titularAdministrativo ? [] : listarSolicitudes(),
    datosOrganizacion(),
    recordarResultados(sesion),
    vigilarPlazos(sesion),
    listarEmpresas(),
    empresaActivaId(),
  ]);
  // Campanita junto al nombre: trabajadores de la cola con una alerta para esta evaluación (solo personal clínico)
  const conAlerta = sesion.clinico ? [...await trabajadoresConAlerta([...new Set(citas.map((c) => c.trabajadorId))])] : [];
  const vinculos = sesion.titularAdministrativo && sesion.rol === "administrador" && !sesion.demo
    ? Object.fromEntries(citas.filter(c => c.estado === "citado" && !c.porConfirmar && !c.propuesta && c.fecha > hoy)
      .map(c => [c.id, vinculoCita(c.id, c.trabajadorId, c.empresaId, !!c.telemedicina)]))
    : undefined;
  const puedeProgramar = puedeProgramarEvaluacion(sesion);
  // Para registrar ahí mismo a un paciente nuevo (la misma lista que ya pidió el menú: va una sola consulta)
  const opcionesEmpresa = empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }));
  const deHoy = consultas.filter((c) => c.fecha === hoy).length;
  const abiertas = ver ? null : consultas.filter((c) => c.estado === "borrador").length;
  // Contacto de cada empresa con teléfono: el WhatsApp de un toque al proponer otra hora
  const contactos: Record<string, Contacto> = {};
  const empresasSolicitud = [...new Set(solicitudes.map((c) => c.empresaId))];
  if (empresasSolicitud.length) {
    const { data } = await (await crearClienteServidor()).from("empresa_contactos").select("empresa_id, nombre, telefono, recibe_consulta")
      .in("empresa_id", empresasSolicitud).eq("activo", true).not("telefono", "is", null).order("recibe_consulta").limit(200);
    for (const k of data ?? []) if (!contactos[k.empresa_id]) contactos[k.empresa_id] = { nombre: k.nombre, telefono: k.telefono };
  }
  const etiquetaDia = new Intl.DateTimeFormat("es-VE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(dia + "T12:00:00Z"));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border bg-linear-to-br from-primary/10 via-card to-card p-4 sm:p-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Atención médica</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">{ver ? ver.titulo : <><span><strong className="text-foreground">{deHoy}</strong> {deHoy === 1 ? "consulta" : "consultas"} hoy</span><span aria-hidden="true">·</span><span><strong className="text-foreground">{abiertas}</strong> en curso</span></>} <RefrescarAlVolver generada={ahora()} /></p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <MasAcciones className="sm:inline-flex">
            {sesion.titularAdministrativo && <DropdownMenuItem asChild><Link href="/configuracion/horario"><CalendarCog /> Disponibilidad</Link></DropdownMenuItem>}
            {sesion.rol !== "enfermeria" && <DropdownMenuItem asChild><Link href="/atencion/citas-lote"><FileSpreadsheet /> Citas por lote</Link></DropdownMenuItem>}
            {sesion.clinico && sesion.rol !== "enfermeria" && !sesion.demo && <DropdownMenuItem asChild><Link href="/atencion/resultados-lote"><ScanText /> Resultados por lote</Link></DropdownMenuItem>}
            {sesion.titularAdministrativo && <DropdownMenuItem asChild><Link href="/atencion/hojas"><BookOpen /> Hojas para el paciente</Link></DropdownMenuItem>}
            {registro && !sesion.demo && <DropdownMenuItem asChild><Link href="/atencion/enlaces"><History /> Historial de enlaces</Link></DropdownMenuItem>}
          </MasAcciones>
          {registro && <EnlacePaciente sinGestion={!sesion.titularAdministrativo} habilitado={!sesion.demo} empresas={opcionesEmpresa} motivos={listas.motivo_consulta.map((m) => ({ id: m.id, nombre: m.nombre }))}
            perfiles={resumenPerfiles(listas.grupo_paraclinicos, listas.paraclinico)} {...extrasEnlace(listas.paraclinico, listas.recomendacion_paciente)}
            puedeFirmar={sesion.clinico && ["administrador", "gerente_medico", "medico"].includes(sesion.rol ?? "")} />}
          <NuevaCita puedeRegistrar={registro} abrirAlEntrar={nueva === "1" && !sesion.demo} principal={sesion.rol === "recepcion"} habilitado={!sesion.demo} fecha={dia} motivos={listas.motivo_consulta.map((m) => ({ id: m.id, nombre: m.nombre, grupo: m.grupo }))} empresas={opcionesEmpresa} empresaActiva={empresas.some((e) => e.id === activa) ? activa : null} />
          {sesion.rol !== "enfermeria" && <div className="max-sm:order-first max-sm:basis-full max-sm:[&_button]:w-full"><NuevaConsulta secundaria={sesion.rol === "recepcion"} habilitado={!sesion.demo} empresas={opcionesEmpresa} empresaActiva={empresas.some((e) => e.id === activa) ? activa : null} /></div>}
        </div>
      </header>

      {sesion.demo && (
        <div className="flex items-center gap-3 rounded-lg border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm">
          <ShieldAlert className="size-5 text-aviso-texto" /> Conecta Supabase para registrar citas y consultas.
        </div>
      )}

      <AvisoPospuesta />

      {/* Cola de atención del día */}
      <section aria-labelledby="titulo-cola" className="space-y-4 rounded-2xl border bg-muted/30 p-3 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="titulo-cola" className="text-xl font-semibold tracking-tight">Cola de atención</h2>
          <div className="flex items-center gap-1 rounded-lg border bg-card p-0.5">
            <Button variant="ghost" size="icon" className="size-8" asChild><Link href={`/atencion?dia=${sumarDias(dia, -1)}`} aria-label="Día anterior"><ChevronLeft /></Link></Button>
            <span className="px-2 text-sm first-letter:uppercase">{dia === hoy ? "Hoy" : etiquetaDia}</span>
            <Button variant="ghost" size="icon" className="size-8" asChild><Link href={`/atencion?dia=${sumarDias(dia, 1)}`} aria-label="Día siguiente"><ChevronRight /></Link></Button>
          </div>
          {dia !== hoy && <Link href="/atencion" className="text-sm text-primary hover:underline">Volver a hoy</Link>}
          <span className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
            {!sesion.demo && sesion.orgId && (
              <span className="flex items-center gap-1.5" title="La cola se actualiza sola cuando alguien registra una llegada o una cita">
                <span className="size-2 animate-pulse rounded-full bg-ok" /> En vivo
                <EnVivo tabla="citas" orgId={sesion.orgId} />
              </span>
            )}
            {citas.length} {citas.length === 1 ? "cita" : "citas"}
          </span>
        </div>
        <ColaAtencion vinculos={vinculos} sinGestion={!sesion.titularAdministrativo} citas={citas} esHoy={dia === hoy} conAlerta={conAlerta} puedeProgramar={puedeProgramar} pendientes={Object.fromEntries(consultas.filter((c) => c.pendientes).map((c) => [c.id, c.pendientes]))} mensaje={{ servicio: org.nombre, plantilla: org.ajustes.mensaje_cita ?? PLANTILLA_CITA }} />
      </section>

      {/* Los enlaces de pacientes se cargan aparte para que la cola no espere la nube en Escritorio. */}
      <Suspense fallback={<BandejaCargando />}>
        <BandejaEnlace empresas={opcionesEmpresa} motivos={listas.motivo_consulta.map((m) => ({ id: m.id, nombre: m.nombre }))} hoy={hoy} />
      </Suspense>

      {sesion.titularAdministrativo && <Solicitudes solicitudes={solicitudes} contactos={contactos} servicio={org.nombre} url={URL_PUBLICA} />}

      {/* Consultas recientes */}
      <section id="consultas" className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-lg font-semibold">{ver ? `${ver.titulo} (${consultas.length})` : rapidas ? "Consultas rápidas · últimos 30 días" : "Consultas de los últimos 30 días"}</h2>
          {!ver && sesion.clinico && sesion.titularAdministrativo && (
            <Link href={rapidas ? "/atencion#consultas" : "/atencion?ver=rapidas#consultas"} className="text-sm text-primary hover:underline">
              {rapidas ? "Ver todas las consultas" : "Ver consultas rápidas"}
            </Link>
          )}
          {ver && <span className="text-sm text-muted-foreground">{ver.detalle}{consultas.length >= 500 ? " · se muestran las 500 más recientes" : ""}</span>}
          {ver && <Link href="/atencion#consultas" className="text-sm text-primary hover:underline">Ver las de 30 días</Link>}
          {!ver && activa && (todas
            ? <Link href="/atencion#consultas" className="text-sm text-primary hover:underline">Solo la empresa elegida</Link>
            : <Link href="/atencion?empresas=todas#consultas" className="text-sm text-primary hover:underline">Ver todas las empresas</Link>)}
          {todas && <span className="text-sm text-muted-foreground">De todas las empresas</span>}
        </div>
        <Card className="overflow-hidden py-0">
          {consultas.length === 0 ? (
            <div className="grid place-items-center gap-2 py-12 text-center text-muted-foreground">
              <ClipboardList className="size-8" />
              {ver ? ver.vacio : rapidas ? "No hay consultas rápidas en este período." : "Aún no hay consultas. Atiende desde la cola, con Nueva consulta o desde la ficha de un paciente."}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-5">Fecha</TableHead>
                  <TableHead>Paciente</TableHead>
                  <TableHead className="hidden md:table-cell">Motivo</TableHead>
                  <TableHead className="hidden lg:table-cell">Aptitud</TableHead>
                  <TableHead className="pr-5">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consultas.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5">
                      <div className="font-mono text-sm">{fecha(c.fecha)}</div>
                      <div className="text-xs text-muted-foreground">{c.hora}</div>
                    </TableCell>
                    <TableCell>
                      <Link href={`/atencion/${c.id}`} className="font-medium hover:text-primary">{c.paciente}</Link>
                      <div className="text-xs text-muted-foreground">{c.cedula} · {c.empresa}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {c.motivo ?? <span className="text-muted-foreground">Sin motivo</span>}
                      <div className="text-xs capitalize text-muted-foreground">{c.tipo}</div>
                      {sesion.titularAdministrativo && c.consultaRapida && <span className="text-xs font-medium text-primary">Consulta rápida sin cobro</span>}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {c.aptitud ? (
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTILO_APTITUD[c.aptitud])}>{ETIQUETA_APTITUD[c.aptitud]}</span>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="pr-5">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ESTILO_ESTADO[c.estado])}>{ETIQUETA_ESTADO_CONSULTA[c.estado]}</span>
                      {puedeProgramar && <MenuProximaEvaluacion consultaId={c.id} paciente={c.paciente} />}
                      {c.pendientes > 0 && <div className="mt-1 text-xs font-medium whitespace-nowrap text-aviso-texto">Faltan {c.pendientes} resultado{c.pendientes === 1 ? "" : "s"}</div>}
                      {c.estado === "borrador" && !sesion.demo && <div className="mt-1"><BotonPosponer consultaId={c.id} paciente={c.paciente} variante="texto" /></div>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </section>
    </div>
  );
}

// Pacientes por enlace: se pide aparte para no frenar la página (ver arriba). Nunca lanza dentro del Suspense:
// si la nube no responde, la tarjeta lo dice con «Reintentar» en vez de girar para siempre.
async function BandejaEnlace(p: { empresas: { id: string; nombre: string }[]; motivos: { id: string; nombre: string }[]; hoy: string }) {
  const { sinLeer, ...porEnlace } = await listarSolicitudesPaciente().catch(() => ({ porRevisar: [], enviados: [], coincidencias: {}, sinLeer: true }));
  if (sinLeer) return <BandejaSinLeer />;
  return <PorRevisar {...porEnlace} {...p} ahora={ahora()} />;
}
