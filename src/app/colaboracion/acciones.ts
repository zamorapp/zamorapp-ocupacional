"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { TIPOS_SOLICITUD_SEGURIDAD } from "@/lib/colaboracion";

const valor = (form: FormData, clave: string) => String(form.get(clave) ?? "").trim();

export async function guardarConsultaRemota(form: FormData) {
  const alcance = valor(form, "alcance");
  const trabajador = valor(form, "trabajador");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("guardar_consulta_colaborador", {
    p_alcance: alcance,
    p_trabajador: trabajador,
    p_consulta: valor(form, "consulta") || null,
    p_motivo: valor(form, "motivo"),
    p_evaluacion: valor(form, "evaluacion"),
    p_conclusiones: valor(form, "conclusiones"),
    p_indicaciones: valor(form, "indicaciones"),
    p_cerrar: valor(form, "operacion") === "cerrar",
  });
  revalidatePath("/colaboracion");
  redirect(`/colaboracion?${new URLSearchParams({ alcance, trabajador, resultado: error ? "consulta-error" : "consulta-ok" })}`);
}

export async function solicitarDesdeSeguridad(form: FormData) {
  const alcance = valor(form, "alcance");
  const tipo = valor(form, "tipo");
  const supabase = await crearClienteServidor();
  const tipoValido = TIPOS_SOLICITUD_SEGURIDAD.some((opcion) => opcion === tipo);
  const { error } = tipoValido
    ? await supabase.rpc("solicitar_colaborador_seguridad", { p_alcance: alcance, p_tipo: tipo, p_detalle: valor(form, "detalle") })
    : { error: true };
  revalidatePath("/colaboracion");
  redirect(`/colaboracion?${new URLSearchParams({ alcance, resultado: error ? "solicitud-error" : "solicitud-ok" })}`);
}
