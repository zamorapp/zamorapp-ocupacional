import Link from "next/link";
import { notFound } from "next/navigation";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { MODULOS_COLABORADOR } from "@/lib/colaboracion";
import { designarRrhhPrincipal, guardarColaborador, guardarModulosColaborador, revocarColaborador } from "./acciones";
import { SelectorEmpresa } from "./selector-empresa";

const campo = "w-full rounded-lg border bg-background p-2.5";
const boton = "rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground";
type Asignacion = { id: string; correo: string; rol: string; empresa: string; proyecto: string | null; activo: boolean };

export default async function Colaboradores({ searchParams }: { searchParams: Promise<{ empresa?: string; mensaje?: string }> }) {
  const sesion = await obtenerSesion();
  if (sesion.demo || !["administrador", "gerente_medico"].includes(sesion.rol ?? "")) notFound();
  const [params, empresas, supabase] = await Promise.all([searchParams, listarEmpresas(true).then(soloEmpresas), crearClienteServidor()]);
  const activas = empresas.filter((e) => e.activa);
  const elegida = activas.find((e) => e.id === params.empresa);
  const [proyectos, asignaciones, sedes, rrhhPrincipal, modulos] = await Promise.all([
    elegida ? supabase.from("proyectos_empresa").select("id, nombre, contrato").eq("empresa_id", elegida.id).order("contrato") : Promise.resolve({ data: [] }),
    supabase.rpc("colaboradores_asignados"),
    elegida ? supabase.from("sedes").select("id, nombre").eq("empresa_id", elegida.id).eq("activa", true).order("nombre") : Promise.resolve({ data: [] }),
    elegida ? supabase.rpc("rrhh_principal_colaboracion", { p_empresa: elegida.id }) : Promise.resolve({ data: null }),
    supabase.rpc("modulos_colaboracion"),
  ]);
  const porAsignacion = new Map(((modulos.data ?? []) as { id: string; modulos: string[] }[]).map((m) => [m.id, m.modulos]));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/configuracion/usuarios" className="text-sm underline">Volver a usuarios</Link>
      <h1 className="text-2xl font-semibold">Colaboradores por empresa y proyecto</h1>
      {sesion.clinico && <Link className="inline-flex rounded-lg border px-3 py-2 text-sm" href="/configuracion/usuarios/colaboradores/actividad">Ver actividad de médicos</Link>}
      <p className="text-sm text-muted-foreground">La persona debe crear su cuenta en la web y confirmar su correo. Después podrás asignarle el proyecto o la nómina principal. Usa una cuenta sin acceso interno.</p>
      {params.mensaje && <p role="status" className="rounded-lg border p-3">{params.mensaje.slice(0, 240)}</p>}
      <div className="rounded-lg border bg-card p-4">
        <SelectorEmpresa empresas={activas} empresa={elegida?.id} ruta="/configuracion/usuarios/colaboradores" />
      </div>
      {elegida && (
        <>
        <form key={elegida.id} action={guardarColaborador} className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">{elegida.razonSocial}</h2>
          <input name="empresa" type="hidden" value={elegida.id} />
          <label className="block space-y-1"><span>Correo de la cuenta</span><input name="correo" type="email" required className={campo} /></label>
          <label className="block space-y-1"><span>Rol</span><select name="rol" className={campo}><option value="medico">Médico colaborador</option><option value="seguridad">Seguridad Laboral de la empresa</option></select></label>
          <label className="block space-y-1"><span>Nómina, sucursal o contrato de {elegida.razonSocial}</span><select name="ambito" required className={campo} defaultValue="">
            <option value="" disabled>Selecciona el alcance</option>
            <option value="principal">Nómina principal</option>
          {(sedes.data ?? []).map((s) => <option key={s.id} value={`sede:${s.id}`}>Sucursal · {s.nombre}</option>)}
            {(proyectos.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.contrato} · {p.nombre}</option>)}
          </select></label>
          <button className={boton}>Asignar acceso</button>
        </form>
        <form key={`rrhh-${elegida.id}`} action={designarRrhhPrincipal} className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Analista principal de RR. HH.</h2>
          <p className="text-sm text-muted-foreground">Recibirá los avisos de Seguridad Laboral de esta empresa.</p>
          <input name="empresa" type="hidden" value={elegida.id} />
          <label className="block space-y-1"><span>Correo de RR. HH.</span><input name="correo" type="email" required className={campo} defaultValue={rrhhPrincipal.data ?? ""} /></label>
          <button className={boton}>Guardar destinatario</button>
        </form>
        </>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Asignaciones registradas</h2>
        {((asignaciones.data ?? []) as Asignacion[]).map((a) => (
          <div key={a.id} className="space-y-3 rounded-lg border p-3">
            <div className="flex justify-between gap-3">
              <div><p className="break-all font-medium">{a.correo}</p><p className="text-sm text-muted-foreground">{a.rol === "medico" ? "Médico" : "Seguridad Laboral"} · {a.empresa} · {a.proyecto ?? "Nómina principal"}</p></div>
              {a.activo ? <form action={revocarColaborador}><input type="hidden" name="id" value={a.id} /><button className="rounded-lg border px-3 py-2 text-sm">Revocar</button></form> : <span className="text-sm">Revocado</span>}
            </div>
            {a.activo && a.rol === "medico" && <form action={guardarModulosColaborador} className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
              <input type="hidden" name="id" value={a.id} /><input type="hidden" name="empresa" value={elegida?.id ?? ""} />
              {MODULOS_COLABORADOR.map(([k, titulo]) => <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" name="modulo" value={k} defaultChecked={porAsignacion.get(a.id)?.includes(k)} />{titulo}
              </label>)}
              <button className="rounded-lg border px-3 py-2 text-sm font-medium">Guardar módulos</button>
            </form>}
            {a.activo && a.rol === "medico" && a.proyecto && sesion.clinico && (
              <Link className="inline-block text-sm font-medium text-primary underline" href={`/configuracion/usuarios/colaboradores/historico?acceso=${a.id}`}>Vincular evaluaciones externas</Link>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
