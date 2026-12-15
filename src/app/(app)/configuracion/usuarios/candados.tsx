"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Clock3, History, LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { actividadesRol, tituloActividad, validarCambio, type Actividad, type Cambio, type Modo } from "@/lib/candados";
import { guardarCandado, movimientosCandados, type Movimiento } from "./candados-acciones";
import type { Miembro } from "./page";

const formato = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas", day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
});
const fecha = (iso: string) => formato.format(new Date(iso));
const modos = { bloqueado: "Bloqueado", permitido: "Hasta revocar", temporal: "Temporal" };
const duraciones = { horas: "Horas", dias: "Días", fecha: "Fecha y hora", siempre: "Hasta revocar" };
type Plazo = keyof typeof duraciones;
const campo = "h-10 w-full min-w-0 rounded-lg border bg-background px-3 text-sm";
const color = {
  permitido: "text-teal-800 dark:text-teal-300",
  temporal: "text-amber-800 dark:text-amber-300",
  bloqueado: "text-muted-foreground",
};

export function Candados({ miembro: m, ocupado }: { miembro: Miembro; ocupado: boolean }) {
  const router = useRouter();
  const [abierto, abrir] = useState(false);
  const [edicion, editar] = useState<{ clave: Actividad; revision: number } | null>(null);
  const [plazo, cambiarPlazo] = useState<Plazo>("horas");
  const [cantidad, cambiarCantidad] = useState("2");
  const [fin, cambiarFin] = useState("");
  const [aviso, avisar] = useState("");
  const [historial, verHistorial] = useState<Movimiento[] | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [lapso, actualizar] = useState({ origen: m.ahora, ms: 0 });
  const ahora = Date.parse(m.ahora ?? "") + (lapso.origen === m.ahora ? lapso.ms : 0);
  const actividades = actividadesRol(m.rol);
  const valido = Number.isFinite(ahora) && Number.isInteger(m.revision) && !!m.reglas;
  const espera = ocupado || pendiente;
  useEffect(() => {
    if (!abierto || !m.ahora) return;
    const inicio = performance.now();
    const intervalo = setInterval(() => actualizar({ origen: m.ahora, ms: performance.now() - inicio }), 1000);
    const refrescar = () => { if (!document.hidden) router.refresh(); };
    const recarga = setInterval(refrescar, 45000);
    window.addEventListener("focus", refrescar);
    return () => {
      clearInterval(intervalo);
      clearInterval(recarga);
      window.removeEventListener("focus", refrescar);
    };
  }, [abierto, m.ahora, router]);

  function guardar(actividad: Actividad, modo: Modo) {
    if (espera || !valido || m.revision === undefined) return;
    const absoluto = modo === "temporal" && plazo === "fecha";
    const instante = absoluto ? Date.parse(fin + ":00-04:00") : NaN;
    if (absoluto && !(instante > ahora)) return avisar("Elige una fecha futura en hora de Venezuela.");
    const c: Cambio = {
      miembro: m.id, actividad, modo,
      revision: modo === "bloqueado" ? m.revision : edicion?.revision ?? -1,
      minutos: modo === "temporal" && !absoluto ? Number(cantidad) * (plazo === "dias" ? 1440 : 60) : null,
      hasta: absoluto ? new Date(instante).toISOString() : null,
    };
    if (!validarCambio(c)) return avisar("Indica una duración válida.");
    avisar("");
    iniciar(async () => {
      try {
        const error = await guardarCandado(c);
        editar(null);
        verHistorial(null);
        avisar(error ?? (tituloActividad(m.rol, actividad) + (modo === "bloqueado" ? " · Acceso retirado." : " · Permiso guardado.")));
      } catch {
        avisar("No se confirmó el cambio. Comprueba la conexión y actualiza antes de repetirlo.");
      }
    });
  }

  return (
    <section className="min-w-0 basis-full rounded-xl border bg-muted/20 text-sm">
      <button type="button" aria-expanded={abierto} className="flex min-h-11 w-full items-center gap-2 px-3 text-left font-medium text-primary"
        onClick={() => { abrir(!abierto); if (!abierto) router.refresh(); }}>
        <LockKeyhole className="size-4 shrink-0" />Candados por actividad
        <ChevronDown className={"ml-auto size-4 " + (abierto ? "rotate-180" : "")} />
      </button>
      {abierto && (!valido ? (
        <div className="border-t p-3" role="alert">No se pudieron verificar los permisos. <Button variant="outline" onClick={() => router.refresh()}>Actualizar</Button></div>
      ) : (
        <div className="border-t">
          <div className="space-y-1 p-3 text-xs leading-relaxed text-muted-foreground">
            <p>Solo para <strong className="break-words text-foreground">{m.nombre || m.correo}</strong> y sus empresas autorizadas. Hora de Venezuela.</p>
            <p>{m.rol === "enfermeria"
              ? "Puede registrar signos sin consultar la historia. Para revisar atenciones anteriores o descargar documentos clínicos necesita acceso a la historia."
              : "Los documentos laborales se entregan sin historia clínica ni diagnósticos."} La administración queda reservada al titular.</p>
            <p>Al vencer un permiso temporal, la actividad se bloquea hasta que vuelvas a autorizarla.</p>
          </div>
          <div className="divide-y border-y bg-background">
            {actividades.map(a => {
              const regla = m.reglas?.[a];
              const inicial = m.rol === "enfermeria" || m.permisos_portal === null || m.permisos_portal?.some(k => k === a);
              const vencido = regla?.modo === "temporal" && !(Date.parse(regla.hasta ?? "") > ahora);
              const modo = vencido ? "bloqueado" : regla?.modo ?? (inicial ? "permitido" : "bloqueado");
              const Icono = modo === "temporal" ? Clock3 : modo === "permitido" ? LockKeyholeOpen : LockKeyhole;
              const titulo = tituloActividad(m.rol, a);
              const seleccionado = edicion?.clave === a;
              return <div key={a} className="p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-medium">{titulo}</h4>
                    <div className={"mt-1 flex items-center gap-1.5 text-xs " + color[modo]}>
                      <Icono aria-hidden className="size-3.5 shrink-0" />
                      {vencido ? "Vencido · Bloqueado" : modo === "temporal" && regla?.hasta ? "Hasta el " + fecha(regla.hasta) :
                        !regla && inicial ? "Permitido por el perfil" : modos[modo]}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {modo !== "bloqueado" && <Button type="button" size="sm" variant="outline" disabled={espera}
                      aria-label={"Bloquear " + titulo} onClick={() => guardar(a, "bloqueado")}>Bloquear</Button>}
                    <Button type="button" size="sm" variant={!seleccionado && modo === "bloqueado" ? "default" : "secondary"} disabled={espera}
                      aria-expanded={seleccionado} aria-label={"Configurar " + titulo} onClick={() => {
                        editar(seleccionado ? null : { clave: a, revision: m.revision! });
                        cambiarPlazo("horas"); cambiarCantidad("2"); cambiarFin(""); avisar("");
                      }}>{seleccionado ? "Cancelar" : modo === "bloqueado" ? "Autorizar" : "Cambiar plazo"}</Button>
                  </div>
                </div>
                {seleccionado && (edicion.revision !== m.revision ? (
                  <p role="alert" className="mt-3 text-sm">Estos permisos cambiaron. Cancela y revisa los valores actuales.</p>
                ) : (
                  <form className="mt-3 space-y-3 rounded-lg bg-muted/60 p-3" onSubmit={e => { e.preventDefault(); guardar(a, plazo === "siempre" ? "permitido" : "temporal"); }}>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="min-w-0 flex-1 basis-32">Duración
                        <select className={campo} value={plazo} onChange={e => cambiarPlazo(e.target.value as Plazo)}>
                          {Object.entries(duraciones).map(([k, nombre]) => <option key={k} value={k}>{nombre}</option>)}
                        </select>
                      </label>
                      {plazo === "fecha" ? <label className="min-w-0 flex-1 basis-56">Hasta el
                        <input type="datetime-local" required className={campo + " max-w-full"} value={fin} onChange={e => cambiarFin(e.target.value)} />
                      </label> : plazo !== "siempre" && <label className="min-w-0 flex-1 basis-24">Cantidad
                        <input type="number" inputMode="numeric" required min="1" step="1" className={campo} value={cantidad} onChange={e => cambiarCantidad(e.target.value)} />
                      </label>}
                      <Button type="submit" disabled={espera}>Confirmar permiso</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">{plazo === "siempre" ? "Continuará hasta que lo bloquees." :
                      plazo === "fecha" ? "El acceso comienza al confirmar y termina en la fecha indicada." :
                      "Se cuenta desde que confirmes. Cada día equivale a 24 horas."}</p>
                  </form>
                ))}
              </div>;
            })}
          </div>
          <div className="p-3">
            <div role="status" className="font-medium">{pendiente ? "Comprobando…" : aviso}</div>
            <Button type="button" size="sm" variant="ghost" disabled={espera} aria-expanded={!!historial} onClick={() => {
              if (historial) return verHistorial(null);
              avisar("");
              iniciar(async () => {
                const cambios = await movimientosCandados(m.id).catch(() => null);
                if (!cambios) avisar("No se pudo consultar el historial.");
                verHistorial(cambios);
              });
            }}><History />{historial ? "Cerrar historial" : "Ver historial"}</Button>
            {historial && (historial.length ? <ol className="max-h-60 divide-y overflow-auto text-xs">
              {historial.map((h, i) => <li key={i} className="py-2">
                <div className="font-medium">{tituloActividad(m.rol, h.actividad)} · {modos[h.modo]} · {h.estado}</div>
                {fecha(h.desde)}{(h.fin || h.hasta) && " — " + fecha((h.fin || h.hasta)!)}
              </li>)}
            </ol> : <p className="text-xs text-muted-foreground">Todavía no hay cambios individuales.</p>)}
          </div>
        </div>
      ))}
    </section>
  );
}
