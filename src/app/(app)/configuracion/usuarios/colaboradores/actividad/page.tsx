import Link from "next/link";
import { notFound } from "next/navigation";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { fechaConstanciaValida } from "@/lib/constancia-servicios";
import { hoyCaracas } from "@/lib/fecha";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Asignacion = { id: string; empresa: string; correo: string; rol: string; proyecto: string | null };
type Atencion = { id: string; trabajador: string; medico: string; ambito: string; fecha: string; estado: string };
const campo = "rounded-lg border bg-background p-2";

export default async function ActividadColaboradores({ searchParams }: {
  searchParams: Promise<{ empresa?: string; asignacion?: string; desde?: string; hasta?: string }>;
}) {
  const sesion = await obtenerSesion();
  if (!sesion.clinico || sesion.demo || !["administrador", "gerente_medico"].includes(sesion.rol ?? "")) notFound();
  const [p, supabase, empresas] = await Promise.all([searchParams, crearClienteServidor(), listarEmpresas(true).then(soloEmpresas)]);
  const empresa = empresas.find((e) => e.id === p.empresa);
  const hoy = hoyCaracas();
  const desde = p.desde && fechaConstanciaValida(p.desde) ? p.desde : hoy;
  const hasta = p.hasta && fechaConstanciaValida(p.hasta) && p.hasta >= desde ? p.hasta : desde;
  const { data } = empresa ? await supabase.rpc("colaboradores_asignados") : { data: [] };
  const asignaciones = ((data ?? []) as Asignacion[]).filter((a) => a.rol === "medico" && a.empresa === empresa?.razonSocial);
  const asignacion = asignaciones.find((a) => a.id === p.asignacion)?.id;
  const { data: filas, error } = empresa ? await supabase.rpc("actividad_medicos_colaboradores", {
    p_empresa: empresa.id, p_de: desde, p_hasta: hasta, p_acceso: asignacion ?? null,
  }) : { data: [], error: null };
  const atenciones = (filas ?? []) as Atencion[];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link className="text-sm underline" href="/configuracion/usuarios/colaboradores">Volver a colaboradores</Link>
      <h1 className="text-2xl font-semibold">Actividad de médicos colaboradores</h1>
      <form className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        <label className="grid gap-1 text-sm"><span>Empresa</span><select name="empresa" className={campo} defaultValue={empresa?.id ?? ""} required>
          <option value="" disabled>Elige la empresa</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.razonSocial}</option>)}
        </select></label>
        {empresa && <label className="grid gap-1 text-sm"><span>Médico y contrato o sede</span><select name="asignacion" className={campo} defaultValue={asignacion ?? ""}>
          <option value="">Todas las asignaciones</option>
          {asignaciones.map((a) => <option key={a.id} value={a.id}>{a.correo} · {a.proyecto ?? "Nómina principal"}</option>)}
        </select></label>}
        <label className="grid gap-1 text-sm"><span>Desde</span><input type="date" name="desde" defaultValue={desde} className={campo} required /></label>
        <label className="grid gap-1 text-sm"><span>Hasta</span><input type="date" name="hasta" defaultValue={hasta} className={campo} required /></label>
        <button className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">Consultar actividad</button>
      </form>
      {error && <p role="alert">No se pudo consultar la actividad. Intenta de nuevo.</p>}
      {empresa && !error && <div className="space-y-2">
        {atenciones.length === 200 && <p className="text-sm">Se muestran las 200 atenciones más recientes. Acorta el rango para ver las demás.</p>}
        {!atenciones.length && <p>No hay atenciones para este filtro.</p>}
        {atenciones.map((a) => <article key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
          <div><h2 className="font-semibold">{a.trabajador}</h2><p className="text-sm text-muted-foreground">{a.medico} · {a.ambito} · {a.fecha} · {a.estado}</p></div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link className="text-primary underline" href={`/atencion/${a.id}?desde_actividad=1`} prefetch={false}>Ver consulta</Link>
            {a.estado === "firmada" && <Link className="text-primary underline" prefetch={false} href={`/imprimir/colaborador/${a.id}`}>Ver documentos</Link>}
          </div>
        </article>)}
      </div>}
    </div>
  );
}
