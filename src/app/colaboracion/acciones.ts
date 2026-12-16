"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { solicitudSeguridad } from "@/lib/colaboracion-vacaciones";
import { hoyCaracas } from "@/lib/fecha";
import { CAMPOS_RECIPE } from "@/lib/recipe";

const valor = (form: FormData, clave: string) => String(form.get(clave) ?? "").trim();

export async function guardarConsultaRemota(form: FormData) {
  const alcance = valor(form, "alcance");
  const trabajador = valor(form, "trabajador");
  const supabase = await crearClienteServidor();
  const campos = ["medicina", ...CAMPOS_RECIPE.map(([campo]) => campo), "observacion"];
  const { error } = await supabase.rpc("guardar_practica_colaborador", {
    p_acceso: alcance,
    p_trabajador: trabajador,
    p_consulta: valor(form, "consulta") || null,
    p_tipo: valor(form, "tipo_atencion"),
    p_motivo: valor(form, "motivo"),
    p_evaluacion: valor(form, "evaluacion"),
    p_conclusiones: valor(form, "conclusiones"),
    p_indicaciones: valor(form, "indicaciones"),
    p_cerrar: valor(form, "operacion") === "cerrar",
    p_aptitud: valor(form, "aptitud") || null,
    p_limitaciones: valor(form, "limitaciones") || null,
    p_tratamiento: form.has("trata") ? Array.from({ length: Math.min(form.getAll("medicina").length, 20) }, (_, i) =>
      Object.fromEntries(campos.map((campo) => [campo, String(form.getAll(campo)[i] ?? "").trim().slice(0, 400)])))
      .filter((m) => m.medicina) : null,
    p_especialidad: valor(form, "especialidad") || null,
    p_referencia: valor(form, "referencia") || null,
  });
  revalidatePath("/colaboracion");
  redirect(`/colaboracion?${new URLSearchParams({ alcance, trabajador, resultado: error ? "consulta-error" : "consulta-ok" })}`);
}

export async function firmarConsultaRemota(form: FormData) {
  const consulta = valor(form, "consulta");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("firmar_consulta_colaborador", { p_consulta: consulta });
  if (!error && /^[a-f0-9-]{36}$/i.test(consulta)) redirect(`/imprimir/colaborador/${consulta}`);
  redirect(`/colaboracion?${new URLSearchParams({
    alcance: valor(form, "alcance"), trabajador: valor(form, "trabajador"),
    resultado: error?.code === "22023" ? "firma-incompleta" : "firma-error",
  })}`);
}

export async function solicitarDesdeSeguridad(form: FormData) {
  const alcance = valor(form, "alcance");
  const tipo = valor(form, "tipo");
  const supabase = await crearClienteServidor();
  const solicitud = solicitudSeguridad(tipo, valor(form, "detalle"), valor(form, "fecha_prevacacional"),
    valor(form, "fecha_postvacacional"), hoyCaracas());
  const { error } = solicitud
    ? await supabase.rpc("solicitar_colaborador_seguridad", { p_alcance: alcance, p_tipo: solicitud.tipo, p_detalle: solicitud.detalle })
    : { error: true };
  revalidatePath("/colaboracion");
  redirect(`/colaboracion?${new URLSearchParams({ alcance, resultado: error ? "solicitud-error" : "solicitud-ok" })}`);
}
