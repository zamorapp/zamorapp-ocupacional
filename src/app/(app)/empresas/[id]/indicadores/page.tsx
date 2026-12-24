import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listarEmpresas } from "@/lib/empresas";
import { fechaCorta, periodoDeConsulta } from "@/lib/periodos";
import { Marca } from "@/app/imprimir/componentes";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { ROLES_VIGILANCIA_PROYECTOS } from "@/lib/vigilancia-proyectos";
import { ImprimirIndicadores } from "./imprimir";

type Resumen = {
  poblacion: number; consultas: number; personas: number; diagnosticos: number; personas_con_diagnostico: number;
  accidentes: number; incidentes: number;
  por_mes: { mes: string; cantidad: number }[];
  causas: { cie10: string; descripcion: string; cantidad: number; personas: number }[];
};

export default async function IndicadoresEmpresa({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ambito?: string; unidad?: string; desde?: string; hasta?: string }>;
}) {
  const [{ id }, q, sesion] = await Promise.all([params, searchParams, obtenerSesion()]);
  if (sesion.demo || !sesion.clinico || !ROLES_VIGILANCIA_PROYECTOS.includes(sesion.rol ?? "")) notFound();
  const empresa = (await listarEmpresas(true)).find(e => e.id === id && !e.esParticular);
  if (!empresa) notFound();
  const db = await crearClienteServidor();
  const ambito = q.ambito ?? "general";
  const individual = ambito === "sucursal" || ambito === "proyecto";
  if (!["general","sucursal","proyecto","consolidado"].includes(ambito) || (individual && !/^[0-9a-f-]{36}$/i.test(q.unidad ?? ""))) notFound();
  const unidad = individual ? q.unidad! : null;
  const periodo = periodoDeConsulta({},empresa.mesInicioGestion);
  const desde = q.desde ?? periodo.desde;
  const hasta = q.hasta ?? periodo.hasta;
  const validarFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v));
  const valido = validarFecha(desde) && validarFecha(hasta) && desde <= hasta && Date.parse(hasta)-Date.parse(desde) <= 366*86400000;
  const [opcion, respuesta] = await Promise.all([
    unidad ? (ambito === "proyecto"
      ? db.from("proyectos_empresa").select("nombre, contrato").eq("id",unidad).eq("empresa_id",id).maybeSingle()
      : db.from("sedes").select("nombre").eq("id",unidad).eq("empresa_id",id).maybeSingle()) : null,
    valido && db.rpc("vigilancia_ambito_empresa",{p_empresa:id,p_desde:desde,p_hasta:hasta,p_ambito:ambito,p_id:unidad}),
  ]);
  if (unidad && !opcion?.data && !opcion?.error) notFound();
  const ficha = opcion && opcion.data as { nombre: string; contrato?: string } | null;
  const nombre = ficha ? [ficha.contrato && `Contrato ${ficha.contrato}`,ficha.nombre].filter(Boolean).join(" · ")
    : ambito === "consolidado" ? "Consolidado de proyectos" : "General de la empresa";
  const datos = respuesta && respuesta.data as Resumen | null;
  const max = datos ? Math.max(1,...datos.por_mes.map(m=>m.cantidad)) : 1;

  return <div className="mx-auto max-w-5xl space-y-5 print:text-black">
    <Link className="text-sm text-primary hover:underline print:hidden" href={`/empresas/${id}`}>Volver a {empresa.razonSocial}</Link>
    <header className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4">
      <div className="hidden print:block"><Marca nombre={sesion.organizacion} logo={null} /></div>
      <div><h1 className="text-2xl font-semibold">Morbilidad y vigilancia</h1><p>{empresa.razonSocial} · {nombre}</p>
        <p className="text-sm">{valido && `${fechaCorta(desde)} al ${fechaCorta(hasta)}`}</p></div>
      {datos && <ImprimirIndicadores />}
    </header>
    <form className="flex flex-wrap items-end gap-3 print:hidden">
      <input type="hidden" name="ambito" value={ambito} />
      {unidad && <input type="hidden" name="unidad" value={unidad} />}
      <label className="text-sm">Desde<Input name="desde" type="date" defaultValue={desde} required /></label>
      <label className="text-sm">Hasta<Input name="hasta" type="date" defaultValue={hasta} required /></label>
      <Button type="submit">Consultar período</Button>
    </form>
    {!datos ? <p role="alert">{valido ? "No se pudo calcular el informe. Revisa el acceso y la conexión." : "Indica un rango de fechas válido de hasta 367 días."}</p> : <>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries({
          "Personas en la nómina del ámbito":datos.poblacion, Consultas:datos.consultas, "Personas atendidas":datos.personas,
          Diagnósticos:datos.diagnosticos, "Personas con diagnóstico":datos.personas_con_diagnostico,
          Accidentes:datos.accidentes, Incidentes:datos.incidentes,
        }).map(([k,v])=><div key={k} className="rounded-lg border p-3"><dt className="text-sm">{k}</dt><dd className="text-2xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">Consultas por mes</h2>
        {datos.por_mes.length ? datos.por_mes.map(m => <div key={m.mes} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-2 text-sm">
          <span>{m.mes.slice(0,7).split("-").reverse().join("/")}</span>
          <meter min={0} max={max} value={m.cantidad} aria-label={`Consultas del mes ${m.mes.slice(0,7)}`} className="h-4 w-full" />
          <span className="text-right tabular-nums">{m.cantidad}</span>
        </div>) : <p className="text-sm">0 consultas en el período.</p>}
      </section>
      <section className="space-y-2 overflow-x-auto rounded-lg border p-4">
        <h2 className="font-semibold">Diagnósticos por CIE-10</h2>
        {datos.causas.length ? <table className="w-full text-left text-sm"><thead><tr><th>CIE-10</th><th>Diagnóstico</th><th>Registros</th><th>Personas</th></tr></thead>
          <tbody>{datos.causas.map(c=><tr key={c.cie10} className="border-t"><td className="py-2 pr-2">{c.cie10}</td><td className="pr-2">{c.descripcion}</td><td>{c.cantidad}</td><td>{c.personas}</td></tr>)}</tbody>
        </table> : <p className="text-sm">0 diagnósticos registrados en el período.</p>}
      </section>
    </>}
  </div>;
}
