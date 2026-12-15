// La nube vista desde el celular: el cliente de Supabase del navegador (sesión del usuario, token de equipo de
// confianza) más la hora de la nube. Solo se usa con señal; sin ella, enLinea() es falso y el motor no llama nada.
import { esTitularDeOrganizacion } from "@/lib/acceso-enfermeria";
import type { SupabaseClient } from "@supabase/supabase-js";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { ErrorNube, type Fila, type Nube } from "./motor";
import type { RelojMovil } from "./reloj";

export class NubeNavegador implements Nube {
  private sb: SupabaseClient = crearClienteNavegador();
  constructor(private reloj: RelojMovil) {}

  enLinea() { return typeof navigator === "undefined" || navigator.onLine; }

  async archivo(id:string,ruta:string) {
    const {data:f}=await this.sb.from("adjuntos").select("id,ruta").eq("id",id).eq("ruta",ruta).maybeSingle();
    if(!f) throw Error("No se confirmó el permiso para este archivo.");
    const {data,error}=await this.sb.storage.from("adjuntos").download(ruta);
    if(error || !data) throw Error("No se pudo descargar el archivo. Revisa la conexión.");
    return data;
  }

  // La cabecera Date de nuestro propio dominio (Vercel) ancla el reloj. Si falla, no hay señal útil.
  async anclar() {
    try {
      const r = await fetch("/api/hora", { cache: "no-store" });
      return r.ok && this.reloj.anclar(r.headers.get("date"));
    } catch { return false; }
  }

  async uid() {
    const { data } = await this.sb.auth.getUser();
    return data.user?.id ?? null;
  }

  async rpc<T = unknown>(nombre: string, args: Record<string, unknown>): Promise<T> {
    if (!this.reloj.verificada) await this.anclar();
    const { data, error, status } = await this.sb.rpc(nombre, args);
    if (error) throw new ErrorNube(error.message, error.code, status);
    return data as T;
  }

  // La fila de la nube por la vista pública del mismo nombre (security_invoker: la RLS es la del usuario)
  async fila(tabla: string, id: string): Promise<Fila | null> {
    const { data, error } = await this.sb.from(tabla.split(".")[1]).select("*").eq("id", id).maybeSingle();
    if (error) throw new ErrorNube(error.message, error.code);
    return (data as Fila | null) ?? null;
  }

  // El alta de la copia cifrada requiere la cuenta titular verificada por el servidor.
  async orgAdministrador(uid: string) {
    const { data } = await this.sb.from("miembros").select("org_id, rol, organizaciones(titular_administrativo_id)").eq("usuario_id", uid).eq("rol", "administrador").eq("activo", true).limit(1).maybeSingle();
    return esTitularDeOrganizacion(uid, data) ? (data?.org_id ?? null) : null;
  }

  async rol(uid: string) {
    const { data } = await this.sb.from("miembros").select("rol").eq("usuario_id", uid).eq("activo", true).limit(1).maybeSingle();
    return (data?.rol as string | undefined) ?? null;
  }
}
