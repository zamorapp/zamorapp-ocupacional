import { hora12 } from "./propuesta";
import { numeroWhatsApp } from "./mensajes";

export function celularOrden(valor: string) {
  if (!/^\+?[\d ().-]+$/.test(valor.trim())) return null;
  const n = numeroWhatsApp(valor);
  if (!n || n.startsWith("0")) return null;
  return n.startsWith("58") && !/^584\d{9}$/.test(n) ? null : n;
}

export type HorarioOrden = { numero: number; fecha: string; hora: string | null; confirmada: boolean; propuesta: boolean; telemedicina?: boolean };
export function horarioOrden(o: HorarioOrden) {
  const numero = "OE-" + String(o.numero).padStart(5, "0");
  const fecha = o.fecha.split("-").reverse().join("/");
  const hora = o.hora ? hora12(o.hora) : "Hora por definir";
  const estado = o.confirmada ? "Cita confirmada" : o.propuesta ? "Cambio de horario pendiente. Consulte con RR. HH." : "Solicitud pendiente de confirmación";
  return { numero, fecha, hora, estado };
}

export function mensajeOrden(o: HorarioOrden, enlace: string, reenviarA?: string) {
  const { numero, fecha, hora, estado } = horarioOrden(o);
  const prefijo = reenviarA ? "Por favor, reenvíe este mensaje únicamente a " + reenviarA + ".\n\n" : "";
  return prefijo + "Orden de evaluación " + numero + (o.telemedicina ? " · Telemedicina" : "") + ". " + estado + "\n" +
    (o.confirmada ? "Atención" : "Horario solicitado") + " del " + fecha + " · " + hora +
    "\nConsulte su orden y el horario actualizado en este enlace personal (válido hasta la cita, máximo 7 días)\n" + enlace;
}
