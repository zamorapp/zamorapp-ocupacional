import Link from "next/link";
import { notFound } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { vincularHistoricoExterno } from "../acciones";

type Asignacion = { id: string; correo: string; rol: string; empresa: string; proyecto: string | null; activo: boolean };
type Evaluacion = { adjunto: string; trabajador: string; fecha: string; profesional: string; documento: string };

export default async function Historico({ searchParams }: { searchParams: Promise<{ acceso?: string; mensaje?: string }> }) {
  const [sesion, supabase, { acceso, mensaje }] = await Promise.all([obtenerSesion(), crearClienteServidor(), searchParams]);
  if (sesion.demo || !sesion.clinico || !["administrador", "gerente_medico"].includes(sesion.rol ?? "") || !acceso) notFound();
  const { data: accesos } = await supabase.rpc("colaboradores_asignados");
  const destino = (accesos as Asignacion[] | null)?.find((a) => a.id === acceso && a.rol === "medico" && a.proyecto && a.activo);
  if (!destino) notFound();
  const { data, error } = await supabase.rpc("externas_para_colaborador", { p_acceso: acceso });
  const filas = (data ?? []) as Evaluacion[];

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <Link className="text-sm underline" href="/configuracion/usuarios/colaboradores">Volver a colaboradores</Link>
      <h1 className="text-2xl font-semibold">Vincular evaluaciones externas</h1>
      <p className="break-words">{destino.empresa} · {destino.proyecto} · {destino.correo}</p>
      <p className="text-sm text-muted-foreground">Comprueba el profesional que figura en cada PDF antes de conceder acceso a la cuenta médica indicada. La autoría y el expediente original se conservan.</p>
      {mensaje && <p role="status">{mensaje.slice(0, 240)}</p>}
      {error ? <p role="alert">No se pudieron cargar los documentos.</p> : !filas.length ? <p>No hay PDF de evaluaciones externas por vincular en este contrato.</p> : (
        <form action={vincularHistoricoExterno} className="space-y-4">
          <input type="hidden" name="acceso" value={acceso} />
          <fieldset className="divide-y rounded-lg border bg-card">
            <legend className="px-2 text-sm font-medium">PDF del contrato</legend>
            {filas.map((f) => (
              <label key={f.adjunto} className="flex items-start gap-3 p-3">
                <input type="checkbox" name="adjunto" value={f.adjunto} className="mt-1 size-4 accent-primary" />
                <span><strong>{f.trabajador}</strong><span className="block text-sm">{f.fecha} · {f.profesional} · {f.documento}</span></span>
              </label>
            ))}
          </fieldset>
          <button className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">Vincular PDF seleccionados</button>
        </form>
      )}
    </section>
  );
}
