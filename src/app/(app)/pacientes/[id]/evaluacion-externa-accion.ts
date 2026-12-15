"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function registrarEvaluacionExterna(trabajadorId: string, formulario: FormData) {
  const sesion = await obtenerSesion();
  const campo = (nombre: string) => String(formulario.get(nombre) ?? "").trim();
  const adjunto = campo("adjunto"), proyecto = campo("proyecto"), importe = campo("importe").replace(",", ".");
  if (sesion.demo || !sesion.clinico || !["administrador", "gerente_medico", "medico"].includes(sesion.rol ?? "")) {
    return { mensaje: "Tu cuenta no puede registrar evaluaciones externas." };
  }
  if (importe && !sesion.titularAdministrativo) return { mensaje: "Solo el titular registra importes." };
  if (!uuid.test(trabajadorId) || !uuid.test(adjunto) || (proyecto && !uuid.test(proyecto))
    || !/^\d{4}-\d{2}-\d{2}$/.test(campo("fecha")) || (importe && !/^\d{1,8}(?:\.\d{1,2})?$/.test(importe))) {
    return { mensaje: "Revisa el PDF, la fecha, el contrato y el importe." };
  }
  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("registrar_evaluacion_externa", {
    p_trabajador: trabajadorId, p_adjunto: adjunto, p_fecha: campo("fecha"),
    p_profesional: campo("profesional"), p_hallazgos: campo("hallazgos"),
    p_proyecto: proyecto || null, p_precio: importe ? Number(importe) : null,
  });
  if (error || !data) return { mensaje: error && ["42501", "22023"].includes(error.code)
    ? error.message : "No se pudo guardar. Verifica tu conexión y vuelve a intentar." };
  revalidatePath(`/pacientes/${trabajadorId}`);
  revalidatePath("/facturacion");
  redirect(`/atencion/${data}`);
}