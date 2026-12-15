"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hoyCaracas } from "@/lib/fecha";
import { fechasPrestacionValidas } from "@/lib/constancia-servicios";
import { pdfDeRutas } from "@/lib/pdf-servidor";
import { sinAdministracion } from "@/lib/sesion-roles";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function emitirConstanciaServicios(form: FormData) {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId || sinAdministracion(sesion.rol, sesion.titularAdministrativo)) return;
  const campo = (clave: string) => String(form.get(clave) ?? "").trim();
  const empresa = campo("empresa");
  const solicitud = campo("solicitud");
  const emision = campo("emision");
  const desde = campo("desde");
  const hasta = campo("hasta");
  const fechas = new URLSearchParams({ emision, desde, hasta });
  const ruta = `/imprimir/prestacion-servicios/${encodeURIComponent(empresa)}?${fechas}`;
  const regresar = (resultado: string) => redirect(`${ruta}&${new URLSearchParams({ solicitud, resultado })}`);
  if (!fechasPrestacionValidas(emision, desde, hasta, hoyCaracas())) regresar("fechas");
  const supabase = await crearClienteServidor();
  const [{ data: sol }, { data: medico }, { data: imagenes }] = await Promise.all([
    supabase.from("solicitudes").select("id, empresa_id, org_id").eq("id", solicitud).eq("empresa_id", empresa)
      .eq("org_id", sesion.orgId).eq("tipo", "Constancia de prestación de servicios")
      .in("estado", ["pendiente", "en_proceso"]).maybeSingle(),
    supabase.from("perfiles").select("nombre_completo, cedula, mostrar_firma").eq("id", sesion.usuarioId).maybeSingle(),
    supabase.rpc("firma_sello", { p_usuario: sesion.usuarioId }).maybeSingle<{ firma_url: string | null }>(),
  ]);
  if (!sol) return regresar("solicitud");
  if (!medico?.nombre_completo?.trim() || !medico?.cedula?.trim() || medico.mostrar_firma === false || !imagenes?.firma_url) return regresar("firma");
  let pdf: Buffer;
  try {
    [pdf] = await pdfDeRutas([ruta]);
  } catch {
    return regresar("pdf");
  }
  if (!pdf?.subarray(0, 5).equals(Buffer.from("%PDF-"))) return regresar("pdf");
  const documento = `${sol.org_id}/${sol.empresa_id}/${sol.id}/${crypto.randomUUID()}-prestacion-servicios.pdf`;
  const bucket = supabase.storage.from("solicitudes");
  const { error: errorArchivo } = await bucket.upload(documento, pdf, { contentType: "application/pdf", upsert: false });
  if (errorArchivo) return regresar("pdf");
  const { error, data } = await supabase.from("solicitudes")
    .update({
      estado: "respondida",
      respuesta: "Constancia de prestación de servicios disponible para descargar.",
      solo_salud: false,
      documento_ruta: documento,
      documento_nombre: "Constancia de prestación de servicios.pdf",
    })
    .eq("id", sol.id).in("estado", ["pendiente", "en_proceso"]).select("id").maybeSingle();
  if (error || !data) {
    await bucket.remove([documento]);
    return regresar("solicitud");
  }
  revalidatePath("/solicitudes");
  revalidatePath("/colaboracion");
  regresar("enviada");
}
