"use client";

import { CompartirOrden } from "@/components/app/compartir-orden";
import { createContext, useContext, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { BellRing, CalendarCheck2, CheckCircle2, Clock, Loader2, Stethoscope, Ticket, UserCheck, UserX, X } from "lucide-react";
import { fechaLarga, llenar } from "@/lib/mensajes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Cita, EstadoCita } from "@/lib/citas";
import { cn } from "@/lib/utils";
import { atenderCitaEnEspera } from "./acciones";
import { cambiarEstadoCita } from "./citas-acciones";
import { confirmar } from "@/components/app/confirmar";
import { BotonPosponer } from "./posponer";
import { MenuProximaEvaluacion } from "./proxima-evaluacion";
import { ConfirmacionAgente } from "./confirmacion-agente";
import { BotonWhatsAppCita } from "./whatsapp-cita";
import { ahora as horaReal } from "@/lib/fecha";

// Tiempo de espera: normal, aviso desde 20 min y alerta desde 40 min
const tonoEspera = (min: number) => (min >= 40 ? "text-alerta-texto" : min >= 20 ? "text-aviso-texto" : "text-muted-foreground");

const minutosDesde = (iso: string | null, ahora: number) => (iso ? Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60e3)) : 0);

// Trabajadores con «Alerta para la próxima evaluación» pendiente (solo llega lleno para el personal clínico)
const ConAlerta = createContext<Set<string>>(new Set());

function Fila({ c, children, detalle, arrastrable, sinGestion, extra }: { c: Cita; extra?: React.ReactNode; sinGestion?: boolean; children?: React.ReactNode; detalle?: React.ReactNode; arrastrable?: boolean }) {
  const provisional = c.porConfirmar && c.estado === "citado";
  return (
    <li
      id={"cita-" + c.id}
      draggable={arrastrable}
      onDragStart={arrastrable ? (e) => { e.dataTransfer.setData("text/cita", c.id); e.dataTransfer.effectAllowed = "move"; } : undefined}
      // Provisional: borde punteado y la palabra «Por confirmar» (no solo el color)
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5", arrastrable && "cursor-grab active:cursor-grabbing", provisional && "mx-1 my-1 rounded-md border border-dashed border-aviso px-3")}
    >
      <span className="w-12 font-mono text-sm text-muted-foreground">{c.hora ?? "—"}</span>
      <div className="min-w-36 flex-1 basis-36">
        <Link href={`/pacientes/${c.trabajadorId}`} className="font-medium leading-tight hover:text-primary">{c.paciente}</Link>
        {useContext(ConAlerta).has(c.trabajadorId) && (
          <span role="img" aria-label="Tiene una alerta para esta evaluación" title="Tiene una alerta para esta evaluación" className="ml-1.5 inline-flex align-[-2px]">
            <BellRing className="size-3.5 text-aviso-texto" aria-hidden />
          </span>
        )}
        {provisional && sinGestion && <span className="ml-1.5 text-xs text-aviso-texto">Por confirmar</span>}
        {provisional && !sinGestion && <Link href="/atencion/por-confirmar" className="ml-1.5 rounded-full bg-aviso/20 px-2 py-px align-[1px] text-[11px] font-semibold whitespace-nowrap text-aviso-texto hover:underline">Por confirmar</Link>}
        <div className="text-xs text-muted-foreground">{c.motivo}{c.telemedicina && " · Telemedicina"}{c.motivo && c.cedula ? " · " : ""}{c.cedula && <span className="whitespace-nowrap">{c.cedula}</span>}{detalle}</div>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-0.5">{children}</div>
      {extra}
    </li>
  );
}

// Píldora «Faltan N resultados» de la consulta de la cita (no bloquea nada: solo recuerda)
function Faltan({ n }: { n?: number }) {
  if (!n) return null;
  return <span className="ml-1.5 rounded-full bg-aviso/20 px-2 py-px text-[11px] font-semibold whitespace-nowrap text-aviso-texto">Faltan {n} resultado{n === 1 ? "" : "s"}</span>;
}

export function ColaAtencion({ vinculos, sinGestion = false, citas, esHoy, mensaje, pendientes = {}, conAlerta = [], puedeProgramar = false }: { vinculos?: Record<string, string>; sinGestion?: boolean; citas: Cita[]; esHoy: boolean; mensaje: { servicio: string; plantilla: string }; pendientes?: Record<string, number>; conAlerta?: string[]; puedeProgramar?: boolean }) {
  const claveAlertas = conAlerta.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const alertas = useMemo(() => new Set(conAlerta), [claveAlertas]);
  // Recordatorio de cita por WhatsApp (se abre en el WhatsApp del usuario, listo para enviar)
  const textoRecordatorio = (c: Cita) =>
    llenar(mensaje.plantilla, { nombre: c.paciente, cedula: c.cedula, fecha: fechaLarga(c.fecha), hora: c.hora ?? "la hora acordada", motivo: c.motivo, empresa: c.empresa, servicio: mensaje.servicio });
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => horaReal());
  useEffect(() => {
    const t = setInterval(() => setAhora(horaReal()), 30e3);
    return () => clearInterval(t);
  }, []);

  const estado = (c: Cita, e: "en_espera" | "no_asistio" | "cancelada") => iniciar(async () => {
    const r = await cambiarEstadoCita(c.id, e, c.fecha, c.horaExacta ?? c.hora);
    setError(r.ok ? null : r.mensaje);
  });
  const atender = (c: Cita) =>
    iniciar(async () => {
      const r = await atenderCitaEnEspera(c.id, c.trabajadorId, c.motivoId ?? undefined);
      if (r && !r.ok) setError(r.mensaje);
    });

  const de = (...e: EstadoCita[]) => citas.filter((c) => e.includes(c.estado));
  const espera = de("en_espera").sort((a, b) => (a.llegada ?? "").localeCompare(b.llegada ?? ""));
  const citados = de("citado");
  const enConsulta = de("en_consulta");
  const cierres = [
    { titulo: "Atendidos", estado: "atendido", etiqueta: "atendido", icono: CheckCircle2, tono: "text-ok-texto", citas: de("atendido") },
    { titulo: "No asistieron", estado: "no_asistio", etiqueta: "no asistió", icono: UserX, tono: "text-muted-foreground", citas: de("no_asistio") },
    { titulo: "Canceladas", estado: "cancelada", etiqueta: "cancelada", icono: X, tono: "text-muted-foreground", citas: de("cancelada") },
  ];

  // Tablero: se arrastra de Citados a En espera (llegó) y de En espera a En consulta (abre la consulta). Los botones hacen lo mismo.
  // El resaltado de la columna se marca en el DOM (sin estado) para no volver a pintar la tarjeta que se arrastra
  const marcar = (e: React.DragEvent<HTMLElement>, si: boolean) => { e.currentTarget.dataset.sobre = si ? "si" : ""; };
  const soltar = (destino: "en_espera" | "en_consulta") => (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    marcar(e, false);
    const c = citas.find((x) => x.id === e.dataTransfer.getData("text/cita"));
    if (!c) return;
    if (destino === "en_espera" && c.estado === "citado" && esHoy) estado(c, "en_espera");
    if (destino === "en_consulta" && c.estado === "en_espera") atender(c);
  };

  const Columna = ({ titulo, icono: Icono, n, tono, children, destino }: { titulo: string; icono: typeof Clock; n: number; tono: string; children: React.ReactNode; destino?: "en_espera" | "en_consulta" }) => (
    <Card
      className="gap-0 overflow-hidden py-0 shadow-none transition-shadow data-[sobre=si]:ring-2 data-[sobre=si]:ring-primary"
      onDragOver={destino ? (e) => { e.preventDefault(); marcar(e, true); } : undefined}
      onDragLeave={destino ? (e) => marcar(e, false) : undefined}
      onDrop={destino ? soltar(destino) : undefined}
    >
      <CardHeader className={cn("flex flex-row items-center gap-3 border-b px-3 py-3 sm:px-4", destino === "en_espera" ? "bg-aviso/12" : destino === "en_consulta" ? "bg-primary/8" : "bg-muted/45")}>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg border bg-card", tono)}><Icono className="size-4" /></span>
        <CardTitle className="font-medium leading-tight">{titulo}</CardTitle>
        <span className={cn("ml-auto shrink-0 text-xl font-semibold tracking-tight tabular-nums", tono)}>{n}</span>
      </CardHeader>
      <CardContent className="px-0">
        {n === 0 ? <p className="px-4 py-4 text-sm text-muted-foreground">Sin pacientes en esta etapa</p> : <ul className="divide-y">{children}</ul>}
      </CardContent>
    </Card>
  );

  return (
    <ConAlerta.Provider value={alertas}>
    <div className="space-y-3">
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className={cn("grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4", ocupado && "pointer-events-none opacity-70")}>
        <Columna titulo={esHoy ? "Citados para hoy" : "Citados"} icono={CalendarCheck2} n={citados.length} tono="text-primary">
          {citados.map((c) => (
            <Fila sinGestion={sinGestion} key={c.id} c={c} arrastrable={esHoy}
              extra={vinculos?.[c.id] && c.estado === "citado" && !c.porConfirmar && !c.propuesta ? (
                <ConfirmacionAgente key={[c.id, c.fecha, c.hora, vinculos[c.id], c.telefono].join("|")} vinculo={vinculos[c.id]} citaId={c.id} fecha={c.fecha} hora={c.hora} />
              ) : null}
              detalle={c.consultaId ? <span className="ml-1.5 rounded-full bg-primary/10 px-2 py-px text-[11px] font-semibold whitespace-nowrap text-primary">Borrador guardado</span> : undefined}>
              {esHoy && <Button size="sm" className="max-sm:min-h-11" onClick={() => estado(c, "en_espera")}><UserCheck /> Registrar llegada</Button>}
              {c.portal && <CompartirOrden cita={c.id} servicio />}
              <BotonWhatsAppCita telefono={c.telefono} trabajadorId={c.trabajadorId} paciente={c.paciente} texto={textoRecordatorio(c)} titulo="Recordar la cita por WhatsApp" />
              {/* Comprobante de cita para el trabajador: fecha, hora, lugar e indicaciones, con el membrete del servicio */}
              <Button size="icon" variant="ghost" className="size-8 max-sm:size-11" asChild title="Comprobante de cita (imprimir o PDF)">
                <Link href={`/imprimir/cita/${c.id}`} target="_blank" aria-label="Comprobante de cita"><Ticket /></Link>
              </Button>
              <BotonPosponer citaId={c.id} paciente={c.paciente} hora={c.hora} />
              <Button size="icon" variant="ghost" className="size-8 max-sm:size-11" title="No asistió" aria-label="No asistió" onClick={() => estado(c, "no_asistio")}><UserX /></Button>
              <Button size="icon" variant="ghost" className="size-8 max-sm:size-11" title="Cancelar cita" aria-label="Cancelar cita" onClick={async () => (await confirmar({ titulo: `¿Cancelar la cita de ${c.paciente}?`, accion: "Cancelar cita", cancelar: "Volver", peligro: true })) && estado(c, "cancelada")}><X /></Button>
            </Fila>
          ))}
        </Columna>

        <Columna titulo="En espera" icono={Clock} n={espera.length} tono="text-aviso-texto" destino={esHoy ? "en_espera" : undefined}>
          {espera.map((c) => {
            const min = minutosDesde(c.llegada, ahora);
            return (
              <Fila sinGestion={sinGestion} key={c.id} c={c} arrastrable detalle={<span className={cn("font-medium tabular-nums", tonoEspera(min))}> · espera {min} min</span>}>
                <Button size="sm" className="max-sm:min-h-11" onClick={() => atender(c)}>{ocupado ? <Loader2 className="animate-spin" /> : <Stethoscope />} Atender</Button>
                <BotonPosponer citaId={c.id} paciente={c.paciente} hora={c.hora} variante="texto" />
              </Fila>
            );
          })}
        </Columna>

        <Columna titulo="En consulta" icono={Stethoscope} n={enConsulta.length} tono="text-primary" destino="en_consulta">
          {enConsulta.map((c) => (
            <Fila sinGestion={sinGestion} key={c.id} c={c} detalle={<Faltan n={c.consultaId ? pendientes[c.consultaId] : 0} />}>
              {c.consultaId && <Button size="sm" className="max-sm:min-h-11" asChild><Link href={`/atencion/${c.consultaId}`}>Continuar atención</Link></Button>}
              {puedeProgramar && c.consultaId && <MenuProximaEvaluacion consultaId={c.consultaId} paciente={c.paciente} />}
              <BotonPosponer citaId={c.id} paciente={c.paciente} hora={c.hora} variante="texto" />
            </Fila>
          ))}
        </Columna>

        <div className="space-y-4">
          {cierres.filter(grupo => grupo.estado === "atendido" || grupo.citas.length > 0).map(grupo => (
            <Columna key={grupo.estado} titulo={grupo.titulo} icono={grupo.icono} n={grupo.citas.length} tono={grupo.tono}>
              {grupo.citas.map(c => (
                <Fila sinGestion={sinGestion} key={c.id} c={c} detalle={<span className={cn("font-medium", grupo.tono)}>
                  {" · "}{grupo.etiqueta}<Faltan n={c.consultaId ? pendientes[c.consultaId] : 0} />
                </span>}>
                  {c.consultaId && <Button size="sm" variant="ghost" asChild><Link href={`/atencion/${c.consultaId}`}>Abrir</Link></Button>}
                  {puedeProgramar && c.consultaId && c.estado === "atendido" && <MenuProximaEvaluacion consultaId={c.consultaId} paciente={c.paciente} />}
                </Fila>
              ))}
            </Columna>
          ))}
        </div>
      </div>
    </div>
    </ConAlerta.Provider>
  );
}
