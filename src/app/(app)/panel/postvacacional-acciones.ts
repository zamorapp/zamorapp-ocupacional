"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { fechaPermitida } from "@/lib/postvacacional-panel";
import { puedeVerPost, seguimientosPost } from "@/lib/postvacacional-servidor";

const valido = (v: string) => typeof v === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const denegado = { ok: false, mensaje: "No se pudo verificar el seguimiento. Actualiza la página." };

export async function modificarPost(consulta: string, trabajador: string, accion: "apagar" | "fecha", fecha?: string) {
  if (!valido(consulta) || !valido(trabajador) || !["apagar", "fecha"].includes(accion)) return denegado;
  const sesion = await obtenerSesion();
  if (!sesion.orgId || !puedeVerPost(sesion)) return denegado;
  try {
    // Comprobar de nuevo el ámbito, las vacaciones vigentes y el estado del aviso.
    const ciclo = (await seguimientosPost(trabajador)).find(c => c.id === consulta && c.trabajador === trabajador);
    if (!ciclo) return denegado;
    if (accion === "fecha" && (typeof fecha !== "string" || (fecha !== "" && !fechaPermitida(fecha, ciclo)))) {
      return { ok: false, mensaje: "Indica una fecha posterior a la prevacacional y no anterior al regreso." };
    }
    const db = await crearClienteServidor();
    const { data: c, error } = await db.from("consultas").select("empresa_id")
      .eq("org_id", sesion.orgId).eq("id", consulta).eq("trabajador_id", trabajador).eq("estado", "firmada").single();
    if (error || !c?.empresa_id) return denegado;
    const tabla = () => db.from("seguimientos_postvacacionales");
    const { data: antes, error: lectura } = await tabla().select("id,apagada")
      .eq("org_id", sesion.orgId).eq("usuario_id", sesion.usuarioId).eq("consulta_id", consulta)
      .eq("empresa_id", c.empresa_id).eq("trabajador_id", trabajador).maybeSingle();
    if (lectura || antes?.apagada) return denegado;
    // Una edición antigua nunca reactiva una alerta ya apagada.
    const datos = accion === "apagar"
      ? { apagada: true, ...(ciclo.manual && !fechaPermitida(ciclo.manual, ciclo) ? { fecha_manual: null } : {}) }
      : { fecha_manual: fecha || null };
    const guardar = antes
      ? tabla().update(datos).eq("id", antes.id).eq("usuario_id", sesion.usuarioId)
          .eq("org_id", sesion.orgId).eq("consulta_id", consulta).eq("apagada", false)
      : tabla().insert({ org_id: sesion.orgId, trabajador_id: trabajador, empresa_id: c.empresa_id,
          usuario_id: sesion.usuarioId, consulta_id: consulta, ...datos });
    const guardado = await guardar.select("id").single();
    if (guardado.error || !guardado.data) return denegado;
    revalidatePath("/panel");
    revalidatePath("/pacientes/" + trabajador);
    return { ok: true, mensaje: accion === "apagar" ? "Alerta apagada." : "Fecha actualizada." };
  } catch {
    return { ok: false, mensaje: "No se guardó el cambio. Inténtalo de nuevo." };
  }
}
