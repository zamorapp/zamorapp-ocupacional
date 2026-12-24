"use server";

import { clienteAnonimo } from "@/lib/supabase/anonimo";
import { URL_PUBLICA } from "@/lib/invitaciones";

export async function pedido(clave: string, accion: "ver" | "pedir" | "completar", datos: Record<string, unknown>) {
  const db = clienteAnonimo();
  if (!db || !/^[a-f0-9]{64}$/.test(clave) || JSON.stringify(datos).length > 5000) return null;
  const {data,error} = await db.rpc("pedido_invitado",{p_clave:clave,p_accion:accion,p_datos:datos});
  if(error || !data) return null;
  return { empresa:data.empresa as string, solicitarEmpresa: Boolean(data.solicitar_empresa), individual: Boolean(data.individual), ok:Boolean(data.ok),
    duplicado:Boolean(data.duplicado), enlace:data.personal ? URL_PUBLICA + "/registro/empresa#" + data.personal : "" };
}
