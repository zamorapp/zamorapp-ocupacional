"use server";

import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerSesion } from "@/lib/sesion";
import { admiteActividad } from "@/lib/candados";
import { puedePortal } from "@/lib/permisos-portal";
import { URL_PUBLICA } from "@/lib/invitaciones";
import type { HorarioOrden } from "@/lib/orden-individual";

type Pase = HorarioOrden & { nombre: string; empresa: string; contactos: { nombre: string; telefono: string }[] | null; telefono: string | null; enlace: string };

export async function prepararOrden(cita: string, registro: boolean): Promise<Pase | null> {
  const s = await obtenerSesion();
  if (s.demo || !s.orgId || !s.rol || !puedePortal(s, "citas") || !admiteActividad(s, "citas") || !admiteActividad(s, "descargas") || !/^[0-9a-f-]{36}$/i.test(cita)) return null;
  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("preparar_orden_individual", { p_cita: cita, p_registro: registro });
  if (error || !data?.token) return null;
  const { token, ...orden } = data;
  return { ...orden, enlace: URL_PUBLICA + "/registro/orden/" + token };
}
