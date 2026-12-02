import Link from "next/link";
import { notFound } from "next/navigation";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { fechaConstanciaValida } from "@/lib/constancia-servicios";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { SelectorEmpresa } from "../selector-empresa";

type Filtro = { medico_id: string; medico: string; unidad: string; ambito: string };
type Atencion = { id: string; trabajador: string; medico: string; ambito: string; fecha: string; hora: string; estado: string; motivo: string | null };
const campo = "rounded-lg border bg-background p-2";
const ruta = "/configuracion/usuarios/colaboradores/actividad";
const estados = ["borrador", "cerrada", "firmada"];
const horaLocal = new Intl.DateTimeFormat("es-VE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" });

export default async function ActividadColaboradores({ searchParams }: {
  searchParams: Promise<{ empresa?: string; medico?: string; unidad?: string; estado?: string; desde?: string; hasta?: string }>;
}) {
  const sesion = await obtenerSesion();
  if (!sesion.clinico || sesion.demo || !["administrador", "gerente_medico"].includes(sesion.rol ?? "")) notFound();
  const [p, supabase, empresas] = await Promise.all([searchParams, crearClienteServidor(), listarEmpresas(true).then(soloEmpresas)]);
  const empresa = empresas.find((e) => e.id === p.empresa);
  const hoy = hoyCaracas();
  const desde = p.desde && fechaConstanciaValida(p.desde) ? p.desde : hoy;
  const hasta = p.hasta && fechaConstanciaValida(p.hasta) && p.hasta >= desde ? p.hasta : desde;
  const { data, error: errorFiltros } = empresa ? await supabase.rpc("filtros_actividad_colaboradores", { p_empresa: empresa.id }) : { data: [], error: null };
  const filtros = (data ?? []) as Filtro[];
  const medicos = new Map(filtros.map((f) => [f.medico_id, f.medico]));
  const unidades = new Map(filtros.map((f) => [f.unidad, f.ambito]));
  const medico = p.medico && medicos.has(p.medico) ? p.medico : "";
  const unidad = p.unidad && unidades.has(p.unidad) ? p.unidad : "";
  const estado = p.estado && estados.includes(p.estado) ? p.estado : "";
  const { data: filas, error } = empresa && !errorFiltros ? await supabase.rpc("actividad_colaboradores_detallada", {
    p_empresa: empresa.id, p_de: desde, p_hasta: hasta, p_medico: medico || null, p_unidad: unidad || null, p_estado: estado || null,
  }) : { data: [], error: null };
  const atenciones = (filas ?? []) as Atencion[];
  const periodo = (inicio: string) => `${ruta}?${new URLSearchParams({ empresa: empresa?.id ?? "", medico, unidad, estado, desde: inicio, hasta: hoy })}`;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link className="text-sm underline" href="/configuracion/usuarios/colaboradores">Volver a colaboradores</Link>
      <h1 className="text-2xl font-semibold">Actividad de médicos colaboradores</h1>
      <div className="max-w-sm"><SelectorEmpresa empresas={empresas} empresa={empresa?.id} ruta={ruta} /></div>
      {empresa && !errorFiltros && <form key={`${empresa.id}:${desde}:${hasta}:${medico}:${unidad}:${estado}`} className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        <input type="hidden" name="empresa" value={empresa.id} />
        <label className="grid gap-1 text-sm"><span>Médico</span><select name="medico" className={campo} defaultValue={medico}>
          <option value="">Todos</option>
          {[...medicos].map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm"><span>Sede o contrato</span><select name="unidad" className={campo} defaultValue={unidad}>
          <option value="">Todos los ámbitos</option>
          {[...unidades].map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm"><span>Estado</span><select name="estado" className={campo} defaultValue={estado}>
          <option value="">Todos</option>
          {estados.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm"><span>Desde</span><input type="date" name="desde" defaultValue={desde} className={campo} required /></label>
        <label className="grid gap-1 text-sm"><span>Hasta</span><input type="date" name="hasta" defaultValue={hasta} className={campo} required /></label>
        <button className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">Consultar actividad</button>
        <Link className="p-2 text-sm underline" href={periodo(hoy)}>Hoy</Link>
        <Link className="p-2 text-sm underline" href={periodo(sumarDias(hoy, -6))}>Últimos 7 días</Link>
      </form>}
      {(error || errorFiltros) && <p role="alert">No se pudo consultar la actividad. Intenta de nuevo.</p>}
      {empresa && !error && !errorFiltros && <div className="space-y-2">
        {atenciones.length === 200 && <p className="text-sm">Se muestran las 200 atenciones más recientes. Acorta el rango para ver las demás.</p>}
        {!atenciones.length && <p>No hay atenciones para este filtro.</p>}
        {atenciones.map((a) => <article key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
          <div><h2 className="font-semibold">{a.trabajador}</h2><p className="text-sm text-muted-foreground">{a.motivo ?? "Consulta médica"} · {a.fecha} {horaLocal.format(new Date(a.hora))} · {a.medico} · {a.ambito} · {a.estado}</p></div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link className="text-primary underline" href={`/atencion/${a.id}?desde_actividad=1`} prefetch={false}>Ver consulta</Link>
            {a.estado === "firmada" && <Link className="text-primary underline" prefetch={false} href={`/imprimir/colaborador/${a.id}`}>Ver documentos</Link>}
          </div>
        </article>)}
      </div>}
    </div>
  );
}
