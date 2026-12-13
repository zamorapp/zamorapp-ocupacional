"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { todas } from "@/lib/paginar";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { evolucion, medidas, type Medida, type Visita } from "@/lib/vigilancia-temprana";
import { EntregaResultados } from "./entrega-resultados";
import { RestriccionesLaborales } from "./restricciones-laborales";
import { ProtocolosPuesto } from "./protocolos-puesto";

type Props = { trabajadorId: string; empresaId: string; demo: boolean; puestoId?: string | null };
const fecha = (f: string) => f.split("-").reverse().join("/");
const numero = (v: number) => v.toLocaleString("es-VE", { maximumFractionDigits: 2 });

function ejemplo(): Visita[] {
  return [1, 18, 49, 90, 141, 170].map((dias,i) => ({
    id: "ejemplo-" + dias, revision: 1, fecha: sumarDias(hoyCaracas(),-dias),
    signos_vitales: { ta: ["118/75","120/78",null,"122/80","125/81","120/80"][i],
      peso: [70,71,71.5,72,71,73][i], fc: 71+i, temp: "36,5", fr: 15, sat: i===2 ? null : 98 },
  }));
}

function Tendencia({ visitas, demo }: { visitas: Visita[]; demo: boolean }) {
  const [medida, elegir] = useState<Medida>("sistolica");
  const [pagina, ir] = useState(0);
  const [nombre, unidad] = medidas[medida];
  const { serie, ultima, anterior, diferencia } = evolucion(visitas, medida);
  const tramo = serie.slice(pagina*8, pagina*8+8);
  const maximo = Math.max(1, ...tramo.map(p => p.valor ?? 0));
  return <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold"><Activity className="size-5 text-primary" /> Evolución de mediciones</h2>
      <select aria-label="Medición para comparar" value={medida} className="max-w-full rounded-lg border bg-background p-2"
        onChange={e => { elegir(e.target.value as Medida); ir(0); }}>
        {(Object.keys(medidas) as Medida[]).map(m => <option key={m} value={m}>{medidas[m][0]} · {medidas[m][1]}</option>)}
      </select>
    </header>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[ultima, anterior].map((dato,i) => <div key={i} className="rounded-xl bg-muted/60 p-3">
        <p className="text-xs text-muted-foreground">{i===0 ? "Última lectura" : "Anterior"}</p>
        <p className="my-1 text-xl font-semibold tabular-nums">{dato ? numero(dato.valor)+" "+unidad : "—"}</p>
        <p className="text-xs">{dato ? fecha(dato.fecha) : "Sin lectura"}</p>
      </div>)}
      <div className="rounded-xl bg-primary/10 p-3">
        <p className="text-xs text-muted-foreground">Cambio observado</p>
        <p className="my-1 text-xl font-semibold tabular-nums">{diferencia === null ? "—" : (diferencia>0?"+":"")+numero(diferencia)+" "+unidad}</p>
        <p className="text-xs">{diferencia === null ? "Faltan lecturas" : nombre}</p>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">{visitas.length} consultas firmadas de esta empresa. El cambio compara las dos últimas lecturas disponibles. Las visitas sin valor comparable se muestran con un guion.</p>
    <ol className="space-y-2" aria-label={nombre + " por consulta"}>
      {tramo.map(p => <li className="flex items-center gap-2 text-xs tabular-nums" key={p.id}>
        {demo ? <span>{fecha(p.fecha)}</span> : <Link href={"/atencion/"+p.id} className="inline-flex items-center gap-1 text-primary underline">{fecha(p.fecha)}<ArrowUpRight className="size-3" /></Link>}
        <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          {p.valor !== null && <span className="block h-full rounded-full bg-primary" style={{ width: (p.valor/maximo*100)+"%" }} />}
        </span>
        <span className="w-20 text-right">{p.valor === null ? "—" : numero(p.valor)+" "+unidad}</span>
      </li>)}
    </ol>
    {serie.length>8 && <div className="flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" size="sm" disabled={!pagina} onClick={()=>ir(pagina-1)}>Más recientes</Button>
      <span>{pagina+1} / {Math.ceil(serie.length/8)}</span>
      <Button variant="outline" size="sm" disabled={(pagina+1)*8>=serie.length} onClick={()=>ir(pagina+1)}>Anteriores</Button>
    </div>}
  </section>;
}

export function SeguimientoMedico({ trabajadorId, empresaId, demo, puestoId }: Props) {
  const [visitas, cargar] = useState<Visita[] | null>(null);
  const [fallo, avisar] = useState(false);
  const [intento, repetir] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    const peticion = demo ? Promise.resolve(ejemplo()) : todas<Visita>((d,h) =>
      crearClienteNavegador().from("consultas")
        .select("id,fecha,revision,hora_inicio,firmada_en,signos_vitales", {count:"exact"})
        .eq("trabajador_id",trabajadorId).eq("empresa_id",empresaId).eq("estado","firmada")
        .order("fecha",{ascending:false}).order("hora_inicio",{ascending:false,nullsFirst:false})
        .order("id").range(d,h).abortSignal(ctrl.signal));
    void peticion.then(filas => { if (!ctrl.signal.aborted) cargar(filas); })
      .catch(() => { if (!ctrl.signal.aborted) avisar(true); });
    return () => ctrl.abort();
  }, [trabajadorId, empresaId, demo, intento]);
  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="font-medium">{demo ? "Demostración con datos ficticios" : "Uso médico · Empresa de la ficha"}</p>
      <Link className="text-primary underline" href="/vigilancia-preventiva">Vigilancia por empresa</Link>
    </div>
    {fallo ? <p role="alert">No se pudieron cargar las consultas firmadas. <Button variant="outline" onClick={()=>{avisar(false); repetir(intento+1);}}>Reintentar</Button></p>
      : !visitas ? <p role="status">Cargando mediciones…</p> : visitas.length ?
        <Tendencia visitas={visitas} demo={demo}/> : <p>Aún no hay consultas firmadas en esta empresa.</p>}
    <RestriccionesLaborales trabajadorId={trabajadorId} empresaId={empresaId} demo={demo}/>
    {visitas && visitas.length > 0 && <EntregaResultados trabajadorId={trabajadorId} empresaId={empresaId} demo={demo} consultas={visitas}/>}
    {(puestoId || demo) && <ProtocolosPuesto puestoInicial={puestoId} demo={demo} empresaId={empresaId}/>}
  </div>;
}
