"use server";

import { sinAdministracion } from "@/lib/sesion-roles";
import { obtenerSesion } from "@/lib/sesion";
import { prepararParaPortal } from "@/lib/constancias-listas";

export async function reintentarConstancia(id: string) {
  const sesion = await obtenerSesion();
  if (sesion.demo || sinAdministracion(sesion.rol, sesion.titularAdministrativo) || !sesion.clinico || !sesion.orgId || !/^[a-f0-9-]{36}$/i.test(id)) return "Acceso no disponible.";
  const resultado = await prepararParaPortal(id);
  if (resultado.error) return "No se pudo preparar. Comprueba la conexión y vuelve a intentarlo.";
  return resultado.preparadas ? "Constancia preparada. Actualizando la bandeja." : "Comprueba si ya está lista o si la evaluación cambió.";
}
