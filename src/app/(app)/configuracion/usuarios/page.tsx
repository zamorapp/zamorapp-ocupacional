import type { Reglas } from "@/lib/candados";
import type { PermisoPortal } from "@/lib/permisos-portal";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { supabaseConfigurado } from "@/lib/config";
import { obtenerSesion, type Rol } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { listarInvitaciones, type Invitacion } from "@/lib/invitaciones";
import { Volver } from "../volver";
import { GestionUsuarios } from "./gestion-usuarios";
import { InvitarPorEnlace } from "./invitar-rrhh";

export const metadata: Metadata = { title: "Usuarios" };

export type Miembro = { id: string; usuario_id: string; correo: string; nombre: string | null; rol: Rol; activo: boolean; acceso_clinico: boolean; empresas: string[] | null; usuario?: string | null; permisos_portal?: PermisoPortal[] | null; reglas?: Reglas; revision?: number; ahora?: string };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ empresa?: string; rol?: string }> }) {
  const { empresa: empresaInicial, rol: rolInicial } = await searchParams;
  const [sesion, empresas] = await Promise.all([obtenerSesion(), listarEmpresas(true).then(soloEmpresas)]);
  if (!sesion.titularAdministrativo) redirect("/panel");
  const esAdmin = !sesion.demo && sesion.titularAdministrativo && sesion.rol === "administrador";
  let miembros: Miembro[] = [];
  let invitaciones: Invitacion[] = [];
  let contactos: { empresa_id: string; nombre: string; telefono: string }[] = [];
  if (supabaseConfigurado && !sesion.demo && sesion.orgId) {
    const supabase = await crearClienteServidor();
    const [{ data }, { data: perms }, inv, { data: cts }, { data: reloj }] = await Promise.all([
      supabase.rpc("miembros_con_correo"),
      // Permisos del portal de cada persona de empresa (miembros_con_correo devuelve columnas fijas)
      supabase.from("miembros").select("id, permisos_portal, candados_actividad, revision_candados").eq("org_id", sesion.orgId),
      esAdmin ? listarInvitaciones() : Promise.resolve([]),
      esAdmin ? supabase.from("empresa_contactos").select("empresa_id, nombre, telefono").eq("activo", true).not("telefono", "is", null) : Promise.resolve({ data: [] }),
      supabase.rpc("estado_actividades", { p_org: sesion.orgId }),
    ]);
    const permisos = new Map((perms ?? []).map((p) => [p.id as string, p]));
    miembros = ((data ?? []) as Miembro[]).map((m) => {
      const p = permisos.get(m.id);
      return { ...m, permisos_portal: p?.permisos_portal, reglas: p?.candados_actividad,
        revision: p?.revision_candados, ahora: reloj?.ahora };
    });
    invitaciones = inv;
    contactos = (cts ?? []) as typeof contactos;
  }
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Volver />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Usuarios y roles</h1>
        <p className="text-muted-foreground">
          Solo la cuenta titular gestiona los permisos. Ningún cargo delega la administración. El portal de empresa permite documentos laborales autorizados sin historia clínica ni diagnósticos.
        </p>
      </div>
      {!sesion.demo && (esAdmin || sesion.rol === "gerente_medico") && (
        <Link className="inline-flex rounded-lg border px-4 py-2 font-medium" href="/configuracion/usuarios/colaboradores">
          Asignar colaborador por empresa y proyecto
        </Link>
      )}
      {esAdmin && (
        <InvitarPorEnlace
          key={`${rolInicial ?? ""}-${empresaInicial ?? ""}`}
          empresaInicial={empresaInicial}
          rolInicial={rolInicial}
          empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial, contactos: contactos.filter((c) => c.empresa_id === e.id).map((c) => ({ nombre: c.nombre, telefono: c.telefono })) }))}
          invitaciones={invitaciones}
        />
      )}
      {!esAdmin && !sesion.demo && (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Las invitaciones por enlace solo las crea un usuario con rol Administrador.
        </p>
      )}
      <GestionUsuarios puedeGestionarCandados={!sesion.demo && sesion.titularAdministrativo} empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }))} miembros={miembros} yo={sesion.usuarioId} esAdmin={esAdmin} />
    </div>
  );
}
