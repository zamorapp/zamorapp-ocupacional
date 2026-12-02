import Link from "next/link";
import { notFound } from "next/navigation";
import { FormPerfil } from "@/app/(app)/configuracion/perfil/form-perfil";
import { FirmaSello } from "@/app/(app)/configuracion/perfil/firma-sello";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function PerfilColaborador() {
  const [sesion, supabase] = await Promise.all([obtenerSesion(), crearClienteServidor()]);
  const { data } = await supabase.rpc("mis_alcances_colaborador");
  if (!(data as { rol: string }[] | null)?.some((a) => a.rol === "medico")) notFound();
  const [{ data: p }, { data: imagenes }] = await Promise.all([
    supabase.from("perfiles").select("nombre_completo, cedula, telefono, mpps, colegio_medicos, registro_inpsasel, especialidad, correo, mostrar_firma, mostrar_sello").eq("id", sesion.usuarioId).maybeSingle(),
    supabase.rpc("firma_sello", { p_usuario: sesion.usuarioId }).maybeSingle<{ firma_url: string | null; sello_url: string | null }>(),
  ]);
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link className="text-sm underline" href="/colaboracion">Volver a Atención médica</Link>
      <h1 className="text-2xl font-semibold">Mi perfil profesional</h1>
      <FormPerfil perfil={p} editable />
      <FirmaSello firma={imagenes?.firma_url ?? null} sello={imagenes?.sello_url ?? null}
        mostrarFirma={p?.mostrar_firma ?? true} mostrarSello={p?.mostrar_sello ?? true} />
    </main>
  );
}
