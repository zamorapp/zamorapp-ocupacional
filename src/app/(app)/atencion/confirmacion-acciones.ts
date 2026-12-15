"use server";

import { createHash } from "node:crypto";
import { obtenerSesion } from "@/lib/sesion";
import { empresaActivaId } from "@/lib/empresa-activa";
import { crearClienteServidor } from "@/lib/supabase/server";
import { admiteActividad } from "@/lib/candados";
import { vinculoCita } from "@/lib/cita-lote-id";
import { ahora } from "@/lib/fecha";
import { horarioConfirmacion } from "@/lib/horario-confirmacion";
import { telefonosCita } from "@/lib/telefonos-cita";

const huella = (valor: string) => createHash("sha256").update(valor).digest("hex").slice(0, 20);
type Datos = { citaId: string; vinculo: string; fecha: string; hora: string | null };
type Contacto = { posicion: number; final: string; orden: string };
export type Preparacion = { error: string } | { rotulo: string; contactos: Contacto[] };
type Cita = {
  id: string; fecha: string; hora: string | null; empresa_id: string; trabajador_id: string;
  telemedicina: boolean | null; estado: string; por_confirmar: boolean | null; propuesta_fecha: string | null;
  trabajadores: { id: string; empresa_id: string; org_id: string; telefono: string | null } | null;
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Solo lectura. El agente coteja ambas huellas con la agenda vigente antes de programar.
export async function prepararConfirmacion(d: Datos): Promise<Preparacion> {
  const sesion = await obtenerSesion();
  if (sesion.demo || !sesion.orgId || !sesion.titularAdministrativo || sesion.rol !== "administrador" || !admiteActividad(sesion, "citas"))
    return { error: "Solo el titular puede solicitar esta confirmación." };
  const revisar = { error: "La cita no está disponible o cambió. Actualiza la agenda y revisa los datos." };
  if (!d || typeof d.citaId !== "string" || typeof d.vinculo !== "string" || !uuid.test(d.citaId) || !/^[a-f0-9]{32}$/.test(d.vinculo)) return revisar;
  const cliente = await crearClienteServidor();
  const empresa = await empresaActivaId();
  const { data, error } = await cliente.from("citas")
    .select("id,fecha,hora,telemedicina,estado,por_confirmar,propuesta_fecha,empresa_id,trabajador_id,trabajadores(id,empresa_id,org_id,telefono)")
    .eq("org_id", sesion.orgId).eq("id", d.citaId).maybeSingle();
  const c = data as unknown as Cita | null;
  const t = c?.trabajadores;
  if (error || !c || !t || !c.empresa_id || (empresa && empresa !== c.empresa_id) || c.empresa_id !== t.empresa_id ||
      typeof c.telemedicina !== "boolean" || t.org_id !== sesion.orgId || t.id !== c.trabajador_id || c.id !== d.citaId ||
      vinculoCita(c.id, t.id, c.empresa_id, !!c.telemedicina) !== d.vinculo ||
      c.estado !== "citado" || c.por_confirmar !== false || c.propuesta_fecha !== null ||
      c.fecha !== d.fecha || !c.hora || !/^\d{2}:\d{2}(?::00(?:\.0+)?)?$/.test(c.hora) || c.hora.slice(0, 5) !== d.hora) return revisar;
  const plan = horarioConfirmacion(c.fecha, d.hora, ahora());
  if ("error" in plan) return { error: plan.error };
  const opciones = telefonosCita(t.telefono);
  if (!opciones.length) return { error: "Revisa el teléfono personal en la ficha del trabajador." };
  const contactos = opciones.map(({ posicion, numero }) => {
    const control = huella([c.id, t.id, c.empresa_id, t.org_id, Number(!!c.telemedicina), c.fecha, plan.hora, posicion, numero].join("|"));
    const orden = [
      `En zamorApp, revisa la agenda del ${c.fecha} a las ${plan.hora} de Venezuela. Referencia ${huella(c.id)} (20 primeros caracteres hex de SHA-256 del cita_id).`,
      `Teléfono personal en la posición ${posicion} de la ficha. Control ${control} (mismo método sobre cita_id|trabajador_id|empresa_id|org_id|telemedicina 1 o 0|fecha AAAA-MM-DD|hora HH:mm|posición|número internacional solo dígitos, sin espacios).`,
      "Desde mi sesión de titular, verifica en la ficha por acceso autorizado. Solo si coinciden ambas huellas, la cita sigue citada sin propuesta ni confirmación pendiente de la empresa, el chat individual está verificado y no existe confirmación ni mensaje pendiente para esa cita,",
      `programa ahora en WhatsApp un único recordatorio para ${plan.dia} a las ${plan.hora} de Venezuela. Pide confirmar o reprogramar e incluye solo saludo, fecha y hora de la cita y nombre del médico.`,
      "No envíes ahora ni crees tareas locales. Si hay dudas, cambios o falta acceso, detente. No compartas identificadores. Comprueba y comunica la fecha y hora que figuran en Programados."
    ].join(" ");
    return { posicion, final: numero.slice(-4), orden };
  });
  return { rotulo: plan.rotulo, contactos };
}
