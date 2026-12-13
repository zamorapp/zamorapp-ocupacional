"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, CalendarClock, ClipboardCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { comparar, grupos, type Grupo, type PanelPreventivo, type Semana } from "@/lib/vigilancia-temprana";
import { ProtocolosPuesto } from "./protocolos-puesto";

const fecha = (iso: string) => iso.split("-").reverse().join("/");
const porcentaje = (v: number | null) => v === null ? "—" : v.toLocaleString("es-VE",{style:"percent",maximumFractionDigits:1});
const claves = Object.keys(grupos) as Grupo[];

function ejemplo(): PanelPreventivo {
  const hoy = hoyCaracas();
  return {
    hoy, restricciones: 4, revisiones: 1, disponibles: 16, sinConfirmar: 1, protocolos: 1, revisar: 0,
    sinPlan: 2, vencidas: 1, verificar: 3,
    pendientes: [{ trabajador: "t1", fecha: hoy, tipo:"revision" }],
    semanas: [24,25,20,21,19].map((atendidos,i) => ({
      desde: sumarDias(hoy,-7*(i+1)), hasta: sumarDias(hoy,-1-7*i), atendidos, codificados: atendidos,
      respiratorio:[8,3,2,1,2][i], muscular:[4,5,4,3,5][i], piel:[1,2,0,1,0][i], lesiones:[2,2,3,1,2][i],
    })),
  };
}

function Senales({ semanas }: { semanas: Semana[] }) {
  const reciente = semanas[0];
  const num = claves.filter(g => comparar(semanas,g).alerta).length;
  const faltan = semanas.some(s=>s.codificados<s.atendidos);
  return <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Activity className="size-5 text-primary"/> Alertas tempranas</h2>
        <p className="mt-1 text-sm text-muted-foreground">{fecha(reciente.desde)} – {fecha(reciente.hasta)} · {reciente.atendidos} personas atendidas</p>
      </div>
      <span className={"rounded-full px-3 py-1.5 text-sm font-semibold "+(num ? "bg-aviso/15 text-aviso-texto" : "bg-muted")}>
        {semanas.some(s=>s.atendidos<10) ? "Historia insuficiente" : num===1 ? "1 señal para revisar" : num+" señales para revisar"}
      </span>
    </header>
    {faltan && <p className="rounded-xl bg-aviso/10 p-3 text-sm text-aviso-texto">Hay personas sin código CIE-10 comparable. Revisa la cobertura antes de interpretar diferencias entre semanas.</p>}
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {claves.map(grupo => {
        const r = comparar(semanas,grupo);
        return <article key={grupo} className={"min-w-0 rounded-xl border p-4 "+(r.alerta ? "border-aviso/40 bg-aviso/5" : "")}>
          <h3 className="text-sm font-medium">{grupos[grupo]}</h3>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <strong className="text-2xl font-semibold tabular-nums">{porcentaje(r.actual)}</strong>
            <span className={"text-xs font-semibold "+(r.alerta ? "text-aviso-texto" : "text-muted-foreground")}>{r.estado}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Últimos 7 días completos · {reciente[grupo]} de {reciente.atendidos}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">4 semanas previas · {porcentaje(r.referencia)} ({r.casos} de {r.base})</p>
          <ol className="mt-4 flex gap-2" aria-label="Proporción por bloque de siete días">
            {semanas.slice().reverse().map((s,i) => {
              const valor = s.atendidos ? s[grupo]/s.atendidos : null;
              const etiqueta = fecha(s.desde)+" a "+fecha(s.hasta)+" · "+s[grupo]+" de "+s.atendidos+" · "+porcentaje(valor);
              return <li key={s.desde} title={etiqueta} aria-label={etiqueta} className="flex min-w-0 flex-1 flex-col gap-1 text-center text-[11px] tabular-nums">
                <span>{porcentaje(valor)}</span>
                <span className="flex h-16 items-end overflow-hidden rounded-md bg-muted">
                  {valor !== null && <span className={"w-full rounded-t-sm "+(i===4 ? "bg-primary" : "bg-primary/45")} style={{height:(100*valor)+"%"}}/>}
                </span>
                <span className="text-muted-foreground">{fecha(s.desde).slice(0,5)}</span>
              </li>;
            })}
          </ol>
        </article>;
      })}
    </div>
    <details className="text-sm">
      <summary className="cursor-pointer font-medium text-primary">Criterio del piloto y cobertura de registros</summary>
      <div className="mt-3 space-y-2 leading-relaxed text-muted-foreground">
        <p>Se cuenta a cada persona una vez por semana y grupo en consultas firmadas de esta empresa. Puede figurar en varios grupos. Cada barra comienza en la fecha indicada y representa siete días completos. El día de hoy queda fuera.</p>
        <p>La referencia divide la suma de personas de cada grupo entre la suma de atendidos de las cuatro semanas anteriores. La regla exige al menos 10 atendidos en cada semana y 5 personas en el grupo reciente. Se señala un aumento de al menos 5 puntos porcentuales y el doble de la referencia. Si esta era cero, aparece «Señal nueva».</p>
        <p>Es una regla interna exploratoria. Antes de actuar, revisa la codificación, la actividad asistencial y las exposiciones. Estas proporciones describen a quienes consultaron y por sí solas no demuestran un brote ni un origen laboral.</p>
        <ul>{semanas.map(s=><li key={s.desde}>{fecha(s.desde)} – {fecha(s.hasta)} · Con código comparable {s.codificados} de {s.atendidos}</li>)}</ul>
      </div>
    </details>
  </section>;
}

function Prioridades({ datos: d }: { datos: PanelPreventivo }) {
  const tarjetas = [
    { titulo:"Revisiones laborales", n:d.revisiones, detalle:"Para hoy o anteriores · "+d.restricciones+" seguimientos abiertos", destino:"#agenda" },
    { titulo:"Sin confirmar", n:d.sinConfirmar, detalle:"De "+d.disponibles+" resultados disponibles en la revisión firmada actual", destino:"#agenda" },
    { titulo:"Protocolos por revisar", n:d.revisar, detalle:"Por fecha o cambio en la matriz · "+d.protocolos+" en puestos activos", destino:"#protocolos" },
    { titulo:"Acciones vencidas", n:d.vencidas, detalle:d.sinPlan+" hallazgos sin plan registrado · "+d.verificar+" por verificar", destino:"/riesgos" },
  ];
  return <>
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicadores preventivos">
      {tarjetas.map(t => <Link href={t.destino} onClick={() => {
        if (t.destino === "#agenda") document.querySelector<HTMLDetailsElement>("#agenda")?.setAttribute("open","");
      }} key={t.titulo} className="group rounded-xl border bg-card p-4 hover:border-primary">
        <h2 className="flex items-center justify-between gap-2 text-sm font-medium">{t.titulo}<ArrowRight className="size-4 text-primary"/></h2>
        <p className={"my-2 text-3xl font-semibold tabular-nums "+(t.n ? "text-aviso-texto" : "")}>{t.n}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t.detalle}</p>
      </Link>)}
    </section>
    <details id="agenda" className="scroll-mt-32 rounded-xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold"><CalendarClock className="mr-1 inline size-4 text-primary"/> Agenda médica de seguimiento</summary>
      <p className="my-3 text-muted-foreground">Hasta diez pendientes, desde el más antiguo. Las entregas se agrupan por trabajador. La fecha corresponde a la revisión prevista o al resultado disponible más antiguo sin confirmar.</p>
      {d.pendientes.length ? <ul className="divide-y">{d.pendientes.map(p =>
        <li key={p.tipo+p.trabajador}><Link prefetch={false} href={"/pacientes/"+p.trabajador+"?seguimiento=1"} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline">
          <span>{fecha(p.fecha)} · {p.tipo==="entrega" ? "Confirmar entrega" : "Revisar seguimiento"}</span>
          <span className="text-primary">Ficha {p.trabajador.slice(-6)} →</span>
        </Link></li>)}</ul> : <p>Sin fichas pendientes en la empresa seleccionada.</p>}
      <Link href="/pacientes" className="mt-2 inline-block font-medium text-primary underline">Buscar trabajador</Link>
    </details>
  </>;
}

export function PanelVigilancia({ orgId, empresaId, demo }: { orgId: string; empresaId: string; demo: boolean }) {
  const [datos, poner] = useState<PanelPreventivo | null>(null);
  const [error, avisar] = useState(false);
  const [intento, repetir] = useState(0);
  useEffect(() => {
    let enCurso = false;
    const ctrl = new AbortController();
    async function cargar() {
      if (enCurso || ctrl.signal.aborted) return;
      enCurso = true;
      try {
        const { data, error } = demo ? { data:ejemplo(), error:null } : await crearClienteNavegador()
          .rpc("vigilancia_preventiva",{p_org:orgId,p_empresa:empresaId}).abortSignal(ctrl.signal);
        if (error || data?.semanas?.length !== 5) throw new Error();
        if (!ctrl.signal.aborted) { poner(data); avisar(false); }
      } catch {
        if (!ctrl.signal.aborted) { avisar(true); poner(null); }
      } finally { enCurso = false; }
    }
    function visible() { if (!document.hidden) void cargar(); }
    void cargar();
    const reloj = window.setInterval(visible, 60000);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      ctrl.abort();
      window.clearInterval(reloj);
      window.removeEventListener("online",visible);
      document.removeEventListener("visibilitychange",visible);
    };
  }, [empresaId,orgId,demo,intento]);

  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="flex items-center gap-2 font-medium"><ClipboardCheck className="size-4 text-primary"/>
        {demo ? "Demostración · Indicadores ficticios" : datos ? "Seguimiento al "+fecha(datos.hoy) : "Seguimiento de la empresa"}
      </span>
      <Button size="sm" variant="outline" onClick={()=>{avisar(false); poner(null); repetir(intento+1);}}><RefreshCw className="size-4"/> Actualizar indicadores</Button>
    </div>
    {error ? <p className="rounded-xl border p-4" role="alert">No se pudieron consultar los indicadores. Comprueba la conexión y el acceso médico a esta empresa.</p>
      : datos ? <><Prioridades datos={datos}/><Senales semanas={datos.semanas}/></>
      : <p role="status">Consultando indicadores…</p>}
    <div className="scroll-mt-32" id="protocolos"><ProtocolosPuesto empresaId={empresaId} demo={demo}/></div>
  </div>;
}
