"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sumarDias } from "@/lib/fecha";
import type { Seguimiento } from "@/lib/postvacacional-panel";
import { modificarPost } from "./postvacacional-acciones";

const corta = (f: string) => f.split("-").reverse().join("/");

function Fila({ aviso: a, hoy, enFicha }: { aviso: Seguimiento; hoy: string; enFicha: boolean }) {
  const router = useRouter();
  const [edicion, mostrar] = useState<"fecha" | "apagar" | null>(null);
  const [fecha, cambiar] = useState("");
  const [error, informar] = useState("");
  const [ocupado, iniciar] = useTransition();
  const minimo = a.regreso ?? sumarDias(a.pre, 1);
  const titulo = a.post ? "Evaluación registrada" : a.fuente === "indicada" ? "Fecha indicada" :
    a.fuente === "regreso" ? "Regreso registrado" : a.fuente === "promedio" ? "Fecha estimada" : "Fecha por confirmar";
  const dia = a.post ?? a.fecha;
  const vencida = !a.post && dia && dia <= hoy;

  function guardar(valor?: string) {
    if (!edicion) return;
    const accion = edicion;
    informar("");
    iniciar(async () => {
      try {
        const r = await modificarPost(a.id, a.trabajador, accion, valor);
        if (!r.ok) return informar(r.mensaje);
        mostrar(null);
        router.refresh();
      } catch { informar("No se guardó el cambio. Comprueba la conexión y vuelve a intentarlo."); }
    });
  }

  return <li className="space-y-2 py-3">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        {!enFicha && <Link href={"/pacientes/" + a.trabajador} prefetch={false}
          className="font-semibold text-primary underline underline-offset-2 [overflow-wrap:anywhere]">{a.nombre}</Link>}
        <p className="text-xs text-muted-foreground">{a.empresa} · Prevacacional del {corta(a.pre)}</p>
        <p className={vencida ? "font-semibold text-aviso-texto" : "font-semibold"}>
          {titulo}{dia && " · " + corta(dia)}{vencida && (dia === hoy ? " · Hoy" : " · Fecha pasada")}
        </p>
        {!a.post && a.fuente === "promedio" &&
          <p className="text-xs text-muted-foreground">Promedio de {a.muestras} períodos del trabajador en esta empresa · {a.promedio} días entre evaluaciones.</p>}
        {!a.post && a.fuente === "pendiente" &&
          <p className="text-xs text-muted-foreground">Sin regreso registrado ni dos períodos completos para estimar la fecha.</p>}
        {!a.post && a.fuente === "regreso" &&
          <p className="text-xs text-muted-foreground">Se propone evaluar el día de regreso. Puedes indicar otra fecha.</p>}
        {!a.post && a.manual && a.fuente !== "indicada" &&
          <p className="text-xs text-aviso-texto">Revisa la fecha indicada anteriormente, {corta(a.manual)}. Los datos del período cambiaron.</p>}
      </div>
      {!edicion && <div className="flex flex-wrap items-center gap-2">
        {!a.post && <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={() => {
          cambiar(a.fecha ?? ""); informar(""); mostrar("fecha");
        }}><CalendarDays />{a.fecha ? "Cambiar fecha" : "Indicar fecha"}</Button>}
        <Button type="button" size="sm" variant="ghost" className="min-h-10" onClick={() => { informar(""); mostrar("apagar"); }}>Apagar alerta</Button>
      </div>}
    </div>
    {edicion === "fecha" && <form onSubmit={e => { e.preventDefault(); if (fecha) guardar(fecha); }}
      className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/50 p-3">
      <label className="block min-w-0 text-xs font-medium">Fecha de la evaluación postvacacional
        <Input className="mt-1 h-10 w-full bg-background" required type="date" value={fecha} min={minimo} onChange={e=>cambiar(e.target.value)} />
      </label>
      <Button disabled={ocupado || !fecha} type="submit" className="min-h-10">Guardar fecha</Button>
      {a.manual && <Button type="button" disabled={ocupado} variant="outline" className="min-h-10" onClick={() => guardar("")}>Quitar fecha manual</Button>}
      <Button type="button" disabled={ocupado} variant="ghost" className="min-h-10" onClick={() => mostrar(null)}>Cancelar</Button>
      <p className="w-full text-xs text-muted-foreground">Solo cambia tu alerta. La agenda y las vacaciones se mantienen.</p>
    </form>}
    {edicion === "apagar" && <div className="space-y-2 rounded-lg bg-muted/50 p-3">
      <p>¿Apagar tu alerta de este período? Una nueva prevacacional generará otra alerta.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={ocupado} className="min-h-10" onClick={() => guardar()}>Sí, apagar</Button>
        <Button type="button" disabled={ocupado} variant="outline" className="min-h-10" onClick={() => mostrar(null)}>Cancelar</Button>
      </div>
    </div>}
    {error && edicion && <p role="alert" className="text-alerta-texto">{error}</p>}
  </li>;
}

export function AlertasPost({ avisos, hoy, enFicha = false }: { avisos: Seguimiento[]; hoy: string; enFicha?: boolean }) {
  const [minimizado, minimizar] = useState(false);
  const [todos, ampliar] = useState(false);
  if (!avisos.length) return null;
  return <section aria-label="Evaluaciones postvacacionales" className="min-w-0 rounded-xl border border-primary/30 bg-card px-4 pt-4 pb-2 text-sm text-card-foreground lg:col-span-full">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><BellRing className="size-4 shrink-0 text-primary" />Postvacacionales · {avisos.length}</h2>
      <Button type="button" size="sm" variant="ghost" onClick={() => minimizar(!minimizado)}>{minimizado ? "Mostrar alertas" : "Ignorar por ahora"}</Button>
    </div>
    {!minimizado && <>
      <p className="pb-3 text-xs text-muted-foreground">Cada alerta se mantiene hasta que la apagues, incluso después de la evaluación.</p>
      <ul className="divide-y border-t">{(todos ? avisos : avisos.slice(0, 4)).map(a =>
        <Fila key={a.id} aviso={a} hoy={hoy} enFicha={enFicha}/>)}</ul>
      {avisos.length > 4 && <Button type="button" variant="link" onClick={() => ampliar(!todos)}>{todos ? "Ver menos" : "Ver todas las alertas (" + avisos.length + ")"}</Button>}
    </>}
  </section>;
}
