"use server";

import { randomBytes, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerSesion } from "@/lib/sesion";
import { URL_PUBLICA } from "@/lib/invitaciones";

export async function gestionarInvitacion(empresa:string, retirar?:string){
  const s=await obtenerSesion();
  if(!s.orgId || s.demo || !s.titularAdministrativo || process.env.NEXT_PUBLIC_ESCRITORIO==="1")return null;
  const db=await crearClienteServidor();
  if(retirar){
    const {data}=await db.from("invitaciones_evaluacion").update({anulada:true}).eq("org_id",s.orgId).eq("id",retirar).select("id").single();
    revalidatePath("/solicitudes");
    return data?"retirada":null;
  }
  empresa=empresa.trim() || "Empresa por identificar";
  if(empresa.trim().length<2 || empresa.length>140)return null;
  const clave=randomBytes(32).toString("hex");
  const huella="\\x"+createHash("sha256").update(clave).digest("hex");
  const {error}=await db.from("invitaciones_evaluacion").insert({org_id:s.orgId,empresa:empresa.trim(),huella});
  if(error)return null;
  revalidatePath("/solicitudes");
  return URL_PUBLICA+"/registro/empresa#"+clave;
}
