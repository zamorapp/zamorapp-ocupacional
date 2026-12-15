"use server";

import { sinAdministracion } from "@/lib/sesion-roles";
import { obtenerSesion } from "@/lib/sesion";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { MODULOS_COLABORADOR } from "@/lib/colaboracion";

async function clienteColaboradores() {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId || sinAdministracion(sesion.rol, sesion.titularAdministrativo)) redirect("/panel");
  return crearClienteServidor();
}

export async function guardarColaborador(form: FormData) {
  const empresa = String(form.get("empresa") ?? "");
  const ambito = String(form.get("ambito") ?? "");
  const supabase = await clienteColaboradores();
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
  const supabase = await clienteColaboradores();
  const { error } = await supabase.rpc("designar_rrhh_principal", {
    p_empresa: empresa,
    p_correo: String(form.get("correo") ?? "").trim(),
  });
  const mensaje = error?.code === "22023" ? error.message : error ? "No se pudo guardar el destinatario." : "Analista principal de RR. HH. guardado.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ empresa, mensaje })}`);
}

export async function revocarColaborador(form: FormData) {
  const supabase = await clienteColaboradores();
  const { error } = await supabase.rpc("revocar_colaborador", { p_acceso: String(form.get("id") ?? "") });
  const mensaje = error ? "No se pudo revocar la asignación." : "Acceso revocado.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ mensaje })}`);
}

export async function guardarModulosColaborador(form: FormData) {
  const supabase = await clienteColaboradores();
  const { error } = await supabase.rpc("cambiar_modulos_colaborador", {
    p_acceso: String(form.get("id") ?? ""),
    p_modulos: MODULOS_COLABORADOR.filter(([k]) => form.getAll("modulo").includes(k)).map(([k]) => k),
  });
  const mensaje = error ? "No se pudieron guardar los módulos." : "Módulos guardados.";
  redirect(`/configuracion/usuarios/colaboradores?${new URLSearchParams({ empresa: String(form.get("empresa") ?? ""), mensaje })}`);
}

export async function vincularHistoricoExterno(form: FormData) {
  const supabase = await clienteColaboradores();
  const acceso = String(form.get("acceso") ?? "");
  const { data, error } = await supabase.rpc("vincular_historico_externo", {
    p_acceso: acceso,
    p_adjuntos: form.getAll("adjunto").map(String),
  });
  const mensaje = error?.code === "22023" ? error.message
    : error ? "No se pudo vincular el histórico." : `Documentos vinculados: ${data}.`;
  redirect(`/configuracion/usuarios/colaboradores/historico?${new URLSearchParams({ acceso, mensaje })}`);
}
