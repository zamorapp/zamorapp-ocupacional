"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function guardarColaborador(form: FormData) {
  const empresa = String(form.get("empresa") ?? "");
  const ambito = String(form.get("ambito") ?? "");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("asignar_colaborador", {
    p_correo: String(form.get("correo") ?? "").trim(),
    p_empresa: empresa,
    p_proyecto: ambito === "principal" || ambito.startsWith("sede:") ? null : ambito,
    p_sede: ambito.startsWith("sede:") ? ambito.slice(5) : null,
    p_rol: String(form.get("rol") ?? ""),
  });
  const mensaje = error?.code === "22023" ? error.message : error ? "No se pudo guardar la asignación." : "Asignación guardada.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ empresa, mensaje })}`);
}

export async function designarRrhhPrincipal(form: FormData) {
  const empresa = String(form.get("empresa") ?? "");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("designar_rrhh_principal", {
    p_empresa: empresa,
    p_correo: String(form.get("correo") ?? "").trim(),
  });
  const mensaje = error?.code === "22023" ? error.message : error ? "No se pudo guardar el destinatario." : "Analista principal de RR. HH. guardado.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ empresa, mensaje })}`);
}

export async function revocarColaborador(form: FormData) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("revocar_colaborador", { p_acceso: String(form.get("id") ?? "") });
  const mensaje = error ? "No se pudo revocar la asignación." : "Acceso revocado.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ mensaje })}`);
}
