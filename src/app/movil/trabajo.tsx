"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Clock, CloudOff, ExternalLink, Lock, RefreshCw, Search, UserPlus } from "lucide-react";
import { AlternarTema } from "@/components/app/selector-tema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buscarPacientes, paciente as buscarPorId } from "@/lib/movil/datos";
import type { Motor } from "@/lib/movil/motor";
import type { Abierta } from "@/lib/movil/sesion";
import { cn } from "@/lib/utils";
import { Ficha } from "./ficha";
import { FormConsulta } from "./consulta";
import { PacienteNuevo } from "./paciente-nuevo";
import { Pendientes } from "./pendientes";
import { useMotor } from "./usar-motor";

export type Vista =
  | { v: "inicio" }
  | { v: "ficha"; id: string }
  | { v: "consulta"; trabajadorId: string; consultaId?: string }
  | { v: "nuevo" }
  | { v: "pendientes" };

function useEnLinea() {
  const [en, setEn] = useState(true);
  useEffect(() => {
    const f = () => setEn(navigator.onLine);
    f();
    addEventListener("online", f); addEventListener("offline", f);
    return () => { removeEventListener("online", f); removeEventListener("offline", f); };
  }, []);
  return en;
}

const haceCuanto = (ms: number | null, ahora: number) => {
  if (ms == null) return "nunca";
  const min = Math.round((ahora - ms) / 60_000);
  if (min < 1) return "hace segundos";
  if (min < 60) return `hace ${min} min`;
  if (min < 48 * 60) return `hace ${Math.round(min / 60)} h`;
  return `hace ${Math.round(min / 1440)} días`;
};

export function Trabajo({ a, alBloquear }: { a: Abierta; alBloquear: () => void }) {
  const { motor } = a;
  const e = useMotor(motor);
  const enLinea = useEnLinea();
  const [pila, setPila] = useState<Vista[]>([{ v: "inicio" }]);
  const vista = pila[pila.length - 1];
  const ir = (x: Vista) => setPila((p) => [...p, x]);
  const volver = () => setPila((p) => (p.length > 1 ? p.slice(0, -1) : p));

  // El motor reúne los intentos simultáneos. Recuperar el foco evita esperar al siguiente ciclo.
  useEffect(() => {
    if (!enLinea) return;
    const actualizar = () => { if(document.visibilityState === "visible") void motor.sincronizar().catch(() => {}); };
    actualizar();
    const t = setInterval(actualizar, 15000);
    window.addEventListener("focus", actualizar);
    document.addEventListener("visibilitychange", actualizar);
    return () => {clearInterval(t); window.removeEventListener("focus",actualizar); document.removeEventListener("visibilitychange",actualizar);};
  }, [enLinea, motor]);
  useEffect(()=>{
    if(!enLinea || !e.pendientes || e.sincronizando) return;
    const t=setTimeout(()=>{void motor.sincronizar().catch(()=>{});}, e.error ? 15000 : 1200);
    return ()=>clearTimeout(t);
  },[motor,enLinea,e.pendientes,e.sincronizando,e.error]);

  // El botón «atrás» del teléfono vuelve a la pantalla anterior en vez de salir
  useEffect(() => {
    const atras = () => { if (pila.length > 1) volver(); };
    if (pila.length > 1) history.pushState(null, "");
    addEventListener("popstate", atras);
    return () => removeEventListener("popstate", atras);
  }, [pila.length]);

  const sinRevisar = e.conflictos + e.rechazados;

  return (
    <div className="min-h-dvh bg-background pb-10">
      <header className="sticky top-0 z-10 border-b bg-background/95 px-4 pb-3 pt-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <h1 className="mr-auto flex min-w-0 items-center gap-2 text-base font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icono.svg" alt="" width="34" height="34" className="rounded-lg" />
            <span className="truncate">ZamorApp</span>
          </h1>
          <AlternarTema />
          <Button size="icon" variant="ghost" aria-label="Bloquear" onClick={alBloquear}><Lock /></Button>
        </div>
        <button type="button" onClick={() => ir({ v: "pendientes" })}
          className={cn("mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs",
            sinRevisar ? "bg-alerta/10 text-alerta-texto" : "bg-muted text-muted-foreground")}>
          {e.sincronizando ? <RefreshCw className="size-4 shrink-0 animate-spin" /> : !enLinea ? <CloudOff className="size-4 shrink-0" /> : sinRevisar ? <AlertTriangle className="size-4 shrink-0" /> : <RefreshCw className="size-4 shrink-0" />}
          <span className="flex-1">
            {e.progreso ?? (
              <>
                {enLinea ? "Con señal" : "Sin señal"} · {e.pendientes ? `${e.pendientes} por subir` : "todo subido"}
                {sinRevisar ? ` · ${sinRevisar} por revisar` : ""} · sincronizado {haceCuanto(e.ultimaSincronia, motor.reloj.ahora())}
                {!e.horaVerificada && <span className="ml-1 inline-flex items-center gap-0.5 whitespace-nowrap"><Clock className="size-3" /> hora sin verificar</span>}
              </>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0" />
        </button>
        {e.error && <p className="mt-1.5 text-xs text-alerta-texto">{e.error}</p>}
      </header>

      <main className="mx-auto max-w-xl px-4 pt-4">
        {e.bloqueadoPorTiempo ? (
          <SinConexionLarga motor={motor} enLinea={enLinea} />
        ) : !e.registrado || motor.meta.cursor === null ? (
          <PrimeraCopia motor={motor} enLinea={enLinea} />
        ) : vista.v === "inicio" ? (
          <Inicio motor={motor} enLinea={enLinea} ir={ir} />
        ) : vista.v === "ficha" ? (
          <Ficha motor={motor} id={vista.id} ir={ir} volver={volver} />
        ) : vista.v === "consulta" ? (
          <FormConsulta motor={motor} trabajadorId={vista.trabajadorId} consultaId={vista.consultaId} volver={volver} />
        ) : vista.v === "nuevo" ? (
          <PacienteNuevo motor={motor} enLinea={enLinea} alCrear={(id) => setPila([{ v: "inicio" }, { v: "ficha", id }])} volver={volver} />
        ) : (
          <Pendientes motor={motor} enLinea={enLinea} volver={volver} />
        )}
      </main>
    </div>
  );
}

const LOTE_PACIENTES = 30;

function Inicio({ motor, enLinea, ir }: { motor: Motor; enLinea: boolean; ir: (v: Vista) => void }) {
  const [q, setQ] = useState("");
  const [mostrar, setMostrar] = useState(LOTE_PACIENTES);
  // Al recibir cambios, el motor mantiene su referencia. Consultar las filas actuales incluso con la misma búsqueda.
  const lista = buscarPacientes(motor, q);
  const total = motor.tabla("public.trabajadores").size;
  const abrir = (id: string) => { motor.anotarReciente(id); ir({ v: "ficha", id }); };
  const recientes = motor.meta.recientes.map((id) => buscarPorId(motor, id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input autoFocus inputMode="search" value={q} onChange={(ev) => { setQ(ev.target.value); setMostrar(LOTE_PACIENTES); }}
          aria-label="Buscar por cédula, nombre o apellido"
          placeholder="Cédula o nombre del paciente" className="h-12 pl-10 text-base" />
      </div>
      {q.trim() ? (
        lista.length ? (
          <section className="space-y-2">
            <p role="status" className="text-sm text-muted-foreground">
              {lista.length === 1 ? "1 coincidencia" : `${lista.length} coincidencias`}
              {lista.length > mostrar && ` · Mostrando ${mostrar}`}
            </p>
            <ul className="divide-y rounded-xl border bg-card">
              {lista.slice(0, mostrar).map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => abrir(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-muted">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{p.apellidos}, {p.nombres}</div>
                      <div className="truncate text-xs text-muted-foreground">{p.cedula}{p.empresa ? ` · ${p.empresa}` : ""}{p.numero ? ` · H. ${p.numero}` : ""}</div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
            {lista.length > mostrar && (
              <Button type="button" variant="outline" className="h-12 w-full" onClick={() => setMostrar((n) => n + LOTE_PACIENTES)}>
                Ver {Math.min(LOTE_PACIENTES, lista.length - mostrar)} más
              </Button>
            )}
          </section>
        ) : (
          <p role="status" className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Sin coincidencias en el teléfono. Prueba con un apellido o la cédula.</p>
        )
      ) : (
        <>
          {recientes.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">Abiertos hace poco</h3>
              <ul className="divide-y rounded-xl border bg-card">
                {recientes.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => abrir(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-muted">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.apellidos}, {p.nombres}</div>
                        <div className="truncate text-xs text-muted-foreground">{p.cedula}{p.empresa ? ` · ${p.empresa}` : ""}</div>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="text-center text-xs text-muted-foreground">{total.toLocaleString("es-VE")} pacientes en el teléfono</p>
        </>
      )}
      <Button variant="outline" className="h-12 w-full text-base" onClick={() => ir({ v: "nuevo" })}><UserPlus /> Paciente nuevo</Button>
      {enLinea && (
        <a href="/panel" className="flex items-center justify-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline">
          Abrir la app completa (firmar, imprimir) <ExternalLink className="size-3.5" />
        </a>
      )}
    </div>
  );
}

function PrimeraCopia({ motor, enLinea }: { motor: Motor; enLinea: boolean }) {
  const e = motor.estado();
  return (
    <div className="space-y-3 rounded-xl border bg-card p-5 text-center">
      <RefreshCw className={cn("mx-auto size-8 text-primary", e.sincronizando && "animate-spin")} />
      <p className="font-medium">Copiando tus pacientes al teléfono</p>
      <p className="text-sm text-muted-foreground">{e.progreso ?? (enLinea ? "Preparando…" : "Hace falta señal para la primera copia.")}</p>
      {!e.sincronizando && <Button disabled={!enLinea} onClick={() => motor.sincronizar()}>Reintentar</Button>}
    </div>
  );
}

function SinConexionLarga({ motor, enLinea }: { motor: Motor; enLinea: boolean }) {
  return (
    <div className="space-y-3 rounded-xl border border-aviso/40 bg-aviso/10 p-5 text-center">
      <CloudOff className="mx-auto size-8 text-aviso-texto" />
      <p className="font-medium">Pasaron más de 7 días sin sincronizar</p>
      <p className="text-sm text-muted-foreground">Por seguridad, conéctate a internet para seguir viendo los datos. Lo que guardaste está a salvo y subirá al conectarte.</p>
      <Button disabled={!enLinea || motor.sincronizando} onClick={() => motor.sincronizar()}><RefreshCw /> Sincronizar ahora</Button>
    </div>
  );
}
