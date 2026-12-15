"use server";

import { revalidatePath } from "next/cache";
import { actividadesRol, validarCambio, type Cambio, type Modo, type Actividad } from "@/lib/candados";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Movimiento = {
  actividad: Actividad; modo: Modo; desde: string; hasta: string | null; fin: string | null;
  estado: "vigente" | "vencido" | "sustituido" | "revocado";
};

async function destino(id: string) {
  const s = await obtenerSesion();
  if (!s.titularAdministrativo || s.demo || !s.orgId || (s.rol !== "administrador" && s.rol !== "gerente_medico")) return null;
  const db = await crearClienteServidor();
  const { data: m } = await db.from("miembros").select("rol, usuario_id")
    .eq("org_id", s.orgId).eq("activo", true).eq("id", id).maybeSingle();
  if (!m || m.usuario_id === s.usuarioId || !actividadesRol(m.rol).length) return null;
  return { db, rol: m.rol };
}

export async function guardarCandado(c: Cambio) {
  if (!validarCambio(c)) return "Revisa la actividad y el plazo.";
  const d = await destino(c.miembro);
  if (!d || !actividadesRol(d.rol).includes(c.actividad)) return "Esta actividad no está disponible para ese perfil.";
  const { data, error } = await d.db.rpc("cambiar_candado_actividad", {
    p_miembro: c.miembro, p_actividad: c.actividad, p_modo: c.modo,
    p_revision: c.revision, p_minutos: c.minutos, p_hasta: c.hasta,
  });
  revalidatePath("/configuracion/usuarios");
  if (error?.code === "40001") return "Los permisos cambiaron en otra sesión. Revisa el estado actual antes de confirmar.";
  if (error?.code === "42501") return "Comprueba tu sesión de titular y la verificación en dos pasos.";
  if (error?.code === "22023") return "Elige una duración válida o una fecha futura en hora de Venezuela.";
  if (error || !data || data.revision_candados !== c.revision + 1)
    return "No se confirmó el cambio. Actualiza los permisos y comprueba la fecha antes de volver a intentarlo.";
  return null;
}

export async function movimientosCandados(miembro: string): Promise<Movimiento[] | null> {
  const d = await destino(miembro);
  if (!d) return null;
  const { data, error } = await d.db.rpc("historial_candados", { p_miembro: miembro });
  return !error && Array.isArray(data) ? data : null;
}
