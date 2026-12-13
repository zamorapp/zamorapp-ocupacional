"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { reintentarConstancia } from "@/app/(app)/supervision/acciones";

type Fila = {consulta_id: string; trabajador: string; fecha: string; lista: boolean; total: number};
const campo = "h-10 min-w-0 w-full rounded-md border bg-background px-3 text-sm";

type Ambito = { org:string; empresa:string|null; servicio?:boolean };
export function HistorialAptitud(props: Ambito) {
  const [abierto,abrir]=useState(false);
  if(props.servicio) return <Listado {...props}/>;
  return <details className="mt-4 space-y-4 rounded-xl border p-4" onToggle={e=>abrir(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold text-primary">Historial de constancias de aptitud</summary>
    {abierto && <Listado {...props}/>}
  </details>;
}

function Listado({ org, empresa, servicio = false }: Ambito) {
  const [filtro, filtrar] = useState({texto:"",desde:"",hasta:"",pendientes:servicio,pagina:0});
  const [filas, mostrar] = useState<Fila[] | null>(null);
  const [error, fallo] = useState("");
  const [ocupado, ocupar] = useState("");
  const [mensaje, avisar] = useState("");
  const [revision, actualizar] = useState(0);
  useEffect(() => {
    const supabase = crearClienteNavegador();
    let vivo = true, leyendo = false;
    const abortar = new AbortController();
    async function cargar() {
      if (leyendo || !vivo) return;
      leyendo = true;
      try {
        const { data, error } = await supabase.rpc("historial_aptitud", {
          p_org: org, p_empresa: empresa, p_servicio: servicio, p_pagina: filtro.pagina,
          p_pendientes: filtro.pendientes, p_texto: filtro.texto, p_desde: filtro.desde || null, p_hasta: filtro.hasta || null,
        }).abortSignal(abortar.signal);
        if (!vivo) return;
        if (error || !data) throw Error();
        fallo(""); mostrar(data as Fila[]);
      } catch {
        if (vivo) { mostrar(null); fallo("No se pudo comprobar el historial. Revisa la conexión y tus permisos."); }
      } finally { leyendo = false; }
    }
    void cargar();
    const visible = () => { if (document.visibilityState === "visible" && navigator.onLine) void cargar(); };
    const timer = setInterval(visible, 15000);
    window.addEventListener("online", visible);
    window.addEventListener("zamorapp-portal", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      vivo = false; abortar.abort(); clearInterval(timer);
      window.removeEventListener("online", visible);
      window.removeEventListener("zamorapp-portal", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [org, empresa, servicio, filtro, revision]);
  const total = Number(filas?.[0]?.total ?? 0);
  const pagina = (n: number) => { mostrar(null); filtrar({...filtro,pagina:n}); };
  async function preparar(id: string) {
    ocupar(id); avisar("");
    try { avisar(await reintentarConstancia(id)); actualizar(x=>x+1); }
    catch { avisar("No se confirmó la preparación. Actualiza el listado antes de reintentar."); }
    finally { ocupar(""); }
  }
  return <section className="space-y-4">
    <form className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4" onSubmit={ev=>{
      ev.preventDefault();
      const d=new FormData(ev.currentTarget);
      const desde=String(d.get("desde")),hasta=String(d.get("hasta"));
      if (desde && hasta && desde>hasta) { avisar("La fecha inicial debe ser anterior o igual a la final."); return; }
      avisar(""); fallo(""); mostrar(null);
      filtrar({texto:String(d.get("nombre")).trim(),desde,hasta,pendientes:d.has("pendientes"),pagina:0});
    }}>
      <label className="min-w-0">Trabajador<input type="search" maxLength={80} autoComplete="off" name="nombre" placeholder="Nombre o apellido" className={campo}/></label>
      <label className="min-w-0">Desde<input type="date" name="desde" className={campo}/></label>
      <label className="min-w-0">Hasta<input type="date" name="hasta" className={campo}/></label>
      <Button className="self-end" type="submit" disabled={!!ocupado}>Buscar</Button>
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="pendientes" defaultChecked={servicio}/> Solo pendientes de preparación</label>
    </form>
    {mensaje && <p role="status" className="text-sm">{mensaje}</p>}
    {error ? <div role="alert" className="space-y-2 text-sm"><p>{error}</p><Button variant="outline" onClick={()=>actualizar(x=>x+1)}>Reintentar</Button></div>
    : !filas ? <p role="status">Consultando…</p>
    : !filas.length ? <div><p className="text-sm">Sin resultados para estos filtros.</p>{filtro.pagina>0 && <Button onClick={()=>pagina(0)}>Volver al inicio</Button>}</div>
    : <>
      <p className="text-sm text-muted-foreground">{total} {total===1?"resultado":"resultados"} · Página {filtro.pagina+1} de {Math.ceil(total/20)}</p>
      <ul className="divide-y">{filas.map(f=><li key={f.consulta_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0 break-words"><strong>{f.trabajador}</strong><p className="text-sm text-muted-foreground">{f.fecha.split("-").reverse().join("/")} · {f.lista?"PDF listo":"Pendiente de preparación"}</p></div>
        {!servicio && f.lista && <Button asChild size="sm" variant="outline"><a href={`/api/portal/constancias/${f.consulta_id}`}><Download/>Descargar</a></Button>}
        {servicio && !f.lista && <Button size="sm" variant="outline" disabled={!!ocupado} onClick={()=>preparar(f.consulta_id)}><RefreshCw/>{ocupado===f.consulta_id?"Preparando…":"Preparar PDF"}</Button>}
      </li>)}</ul>
      <div className="flex justify-between gap-2">
        <Button variant="outline" disabled={filtro.pagina===0 || !!ocupado} onClick={()=>pagina(filtro.pagina-1)}>Anterior</Button>
        <Button variant="outline" disabled={(filtro.pagina+1)*20>=total || !!ocupado} onClick={()=>pagina(filtro.pagina+1)}>Siguiente</Button>
      </div>
    </>}
  </section>;
}
