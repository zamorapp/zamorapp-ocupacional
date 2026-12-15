"use server";

import { revalidatePath } from "next/cache";
import { admiteActividad } from "@/lib/candados";
import { fichaSinTelefono } from "@/lib/telefonos-cita";
import { mostrarTelefono, telefonoTrabajador } from "@/lib/whatsapp-trabajador";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export type ResultadoTelefono = { ok: boolean; mensaje: string };

export async function guardarTelefonoTrabajador(trabajadorId: string, telefono: string, anterior: string | null = null): Promise<ResultadoTelefono> {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId) return { ok: false, mensaje: "Conecta Supabase para guardar el teléfono." };
  if (!sesion.rol || !["administrador", "gerente_medico", "medico", "enfermeria", "recepcion"].includes(sesion.rol) || !admiteActividad(sesion, "registro"))
    return { ok: false, mensaje: "Tu rol no permite editar la ficha." };
  if (!/^[0-9a-f-]{36}$/i.test(trabajadorId)) return { ok: false, mensaje: "Paciente no válido." };
  if (!fichaSinTelefono(anterior)) return { ok: false, mensaje: "Revisa el teléfono en la ficha antes de cambiarlo." };
  const normal = telefonoTrabajador(telefono);
  if (!normal) return { ok: false, mensaje: "Revisa el celular (ejemplo: 0414-1234567)." };
  const supabase = await crearClienteServidor();
  // Si se añadió un teléfono desde otra sesión, no sustituirlo ni abrir el chat.
  const cambio = supabase
    .from("trabajadores")
    .update({ telefono: mostrarTelefono(normal) })
    .eq("id", trabajadorId)
    .eq("org_id", sesion.orgId);
  const { data, error } = await (anterior === null ? cambio.is("telefono", null) : cambio.eq("telefono", anterior))
    .select("id");
  if (error || !data?.length) return { ok: false, mensaje: "No se guardó el celular. Actualiza la agenda y revisa la ficha." };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}
