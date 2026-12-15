import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Inbox, Plus } from "lucide-react";
import { rutaPermitidaPorRol } from "@/lib/acceso-enfermeria";
import { agendaInicio, tareasInicio } from "@/lib/panel";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { fechaLarga } from "@/lib/mensajes";
import { textoPropuesta } from "@/lib/propuesta";
import type { Sesion } from "@/lib/sesion";
import { AtenderDesdeInicio } from "./atender-desde-inicio";

const utc = (fecha: string) => new Date(fecha + "T12:00:00Z");
const lunes = (fecha: string) => sumarDias(fecha, -((utc(fecha).getUTCDay() + 6) % 7));
const valida = (s?: string): s is string => typeof s === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(s)
  && Number.isFinite(utc(s).getTime()) && sumarDias(s, 0) === s;
const numero = (s: string) => utc(s).getUTCDate();
const mes = (s: string) => utc(s).toLocaleDateString("es-VE", { month: "long", timeZone: "UTC" });
const nombres = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const abrirDia = (d: string) => "/atencion?dia=" + d;
const ir = (d: string) => "/panel?semana=" + lunes(d) + "&dia=" + d;
type Cita = Awaited<ReturnType<typeof agendaInicio>>[number];
const pendiente = (c: Cita) => ["Por confirmar", "Horario propuesto"].includes(c.estado);
const destino = (c: Cita, sinGestion: boolean) => !sinGestion && pendiente(c) ? "/atencion/por-confirmar" : abrirDia(c.fecha) + "#cita-" + c.id;

function Fila({ cita: c, sinGestion }: { cita: Cita; sinGestion: boolean }) {
  return <li><Link className="za-fila" href={destino(c, sinGestion)} prefetch={false}>
    <time>{c.hora || "Sin hora"}</time>
    <span className="za-paciente"><strong>{c.paciente}</strong><small>{c.empresa}</small>
      <span className="za-motivo-movil">{c.motivo}</span>
      {c.propuesta && <small className="za-propuesta">{textoPropuesta(c.propuesta)}</small>}
    </span>
    <span className="za-motivo">{c.motivo}</span>
    <span className="za-estado" data-estado={c.estado}>{c.estado}</span>
    <ChevronRight className="za-flecha" />
  </Link></li>;
}

export async function AgendaSemanal({ semana, dia, sesion }: { semana?: string; dia?: string; sesion: Sesion }) {
  const hoy = hoyCaracas();
  const inicio = lunes(valida(semana) ? semana : valida(dia) ? dia : hoy);
  const fin = sumarDias(inicio, 6);
  const elegido = valida(dia) && dia >= inicio && dia <= fin ? dia : inicio === lunes(hoy) ? hoy : inicio;
  const [agenda, inicial] = await Promise.all([agendaInicio(inicio, fin), tareasInicio(sesion)]);
  const enfoque = { ...inicial, tareas: inicial.tareas.filter(t => rutaPermitidaPorRol(sesion.rol, t.href, sesion.titularAdministrativo, sesion.estadoActividades?.habilitadas ?? [])) };
  const dias = nombres.map((nombre, i) => {
    const fecha = sumarDias(inicio, i);
    return { nombre, fecha, citas: agenda.filter(c => c.fecha === fecha) };
  });
  const citas = dias.find(d => d.fecha === elegido)!.citas;
  const espera = citas.filter(c => c.estado === "En espera").sort((a, b) => (a.llegada ?? "").localeCompare(b.llegada ?? ""));
  const siguiente = elegido < hoy ? undefined : espera[0] ?? citas.find(c => c.estado === "En consulta")
    ?? citas.find(c => ["Confirmada", "Citado"].includes(c.estado)) ?? citas.find(pendiente);
  const sinGestion = !sesion.titularAdministrativo;
  const medico = sesion.clinico && sesion.rol !== "enfermeria" && !sesion.demo;
  const continuar = siguiente?.estado === "En consulta" && medico && siguiente.consultaId;
  const tareas = enfoque.tareas.map(t => <Link key={t.titulo} href={t.href} className="za-tarea" title={t.detalle}>
    <span>{t.titulo}</span><b className={t.urgente && t.valor > 0 ? "text-aviso-texto" : ""}>{t.valor}</b><ChevronRight />
  </Link>);
  const nueva = abrirDia(elegido) + "&nueva=1";
  const total = enfoque.tareas.reduce((s, t) => s + t.valor, 0);
  return <section id="agenda-semanal" className="za-agenda" aria-label="Agenda semanal">
    <div className="za-titulo">
      <div><p>{fechaLarga(elegido)}</p><h1>Agenda semanal</h1></div>
      <Link href={nueva} className="za-nueva"><Plus /> Nueva cita</Link>
    </div>
    <div className="za-cuadricula">
      <section className="za-semana za-panel">
        <nav className="za-rango" aria-label="Semanas de la agenda">
          <Link href={ir(sumarDias(elegido, -7))} scroll={false} prefetch={false} aria-label="Semana anterior"><ChevronLeft /></Link>
          <h2>{numero(inicio)}{mes(inicio) !== mes(fin) && " de " + mes(inicio)} – {numero(fin)} de {mes(fin)}{fin.slice(0,4) !== hoy.slice(0,4) && " de " + fin.slice(0,4)}</h2>
          <Link href={ir(sumarDias(elegido, 7))} scroll={false} prefetch={false} aria-label="Semana siguiente"><ChevronRight /></Link>
        </nav>
        <nav className="za-dias" aria-label="Abrir un día de atención">
          {dias.map(d => <Link key={d.fecha} href={ir(d.fecha)} prefetch={false} scroll={false}
            aria-label={fechaLarga(d.fecha) + ", " + d.citas.length + (d.citas.length === 1 ? " cita" : " citas")}
            aria-current={d.fecha === elegido ? "date" : undefined} data-hoy={d.fecha === hoy}>
            <span>{d.nombre}</span><b>{numero(d.fecha)}</b><small>{d.citas.length} {d.citas.length === 1 ? "cita" : "citas"}</small>
          </Link>)}
        </nav>
      </section>
      <section className="za-siguiente">
        <h2><CalendarCheck /> {elegido === hoy && siguiente ? "Siguiente consulta" : "Agenda del día"}</h2>
        <div>
          <h3>{siguiente?.paciente ?? (citas.length ? "Jornada finalizada" : "Sin citas")}</h3>
          <p>{siguiente ? (siguiente.hora || "Sin hora") + " · " + siguiente.motivo : fechaLarga(elegido)}</p>
          {siguiente && <small>{siguiente.empresa} · {siguiente.estado}</small>}
        </div>
        {medico && elegido === hoy && siguiente?.estado === "En espera" && siguiente.trabajadorId
          ? <AtenderDesdeInicio cita={siguiente.id} trabajador={siguiente.trabajadorId} motivo={siguiente.motivoId} />
          : <Link className="za-accion" href={continuar ? "/atencion/" + continuar : siguiente ? destino(siguiente, sinGestion) : abrirDia(elegido)}>
            {continuar ? "Continuar consulta" : siguiente && pendiente(siguiente) ? "Revisar solicitud" : "Ver atención"}<ArrowRight />
          </Link>}
      </section>
      <section className="za-lista za-panel" aria-live="polite">
        <div className="za-subtitulo"><h2>{elegido === hoy ? "Citas de hoy" : fechaLarga(elegido)} <b>{citas.length}</b></h2>
          {elegido !== hoy ? <Link href="/panel" scroll={false}>Volver a hoy</Link> : <span>{numero(hoy)} de {mes(hoy)}</span>}
        </div>
        {citas.length ? <ul>{citas.map(c => <Fila sinGestion={sinGestion} key={c.id} cita={c} />)}</ul>
          : <div className="za-vacio"><CalendarDays />{agenda.length ? "No hay citas para esta fecha." : "Sin citas ni solicitudes para esta semana."}<Link href={nueva}>Programar cita</Link></div>}
      </section>
      <section className="za-pendientes za-panel">
        <div className="za-pendientes-pc"><h2>Por revisar</h2>{tareas}</div>
        <details className="za-pendientes-movil"><summary><Inbox /> Por revisar <b>{total}</b><ChevronDown /></summary>{tareas}</details>
      </section>
    </div>
    <div className="za-pie">
      <details key={inicio}><summary>Ver toda la semana <ChevronDown /></summary>
        {dias.filter(d => d.citas.length).map(d => <section key={d.fecha} className="za-panel za-lista">
          <div className="za-subtitulo"><h2><Link href={abrirDia(d.fecha)}>{fechaLarga(d.fecha)}</Link></h2></div>
          <ul>{d.citas.map(c => <Fila sinGestion={sinGestion} key={c.id} cita={c} />)}</ul>
        </section>)}
        {!agenda.length && <p>Sin citas ni solicitudes para esta semana.</p>}
      </details>
      <nav><Link href="/atencion">Cola de hoy</Link>{!sinGestion && <Link href="/atencion/por-confirmar">Citas por confirmar</Link>}</nav>
    </div>
  </section>;
}
