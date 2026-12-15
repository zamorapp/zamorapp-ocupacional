import { sumarDias } from "./fecha";

const diaMs = 86_400_000;
const horaValida = /^([01]\d|2[0-3]):[0-5]\d$/;

export function horarioConfirmacion(fecha: string, hora: string | null, ahora: number):
  { error: string } | { dia: string; hora: string; instante: number; rotulo: string } {
  if (!hora || !horaValida.test(hora)) return { error: "Asigna una hora a la cita antes de solicitar la confirmación." } as const;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(Date.parse(fecha)) || sumarDias(fecha, 0) !== fecha || !Number.isFinite(ahora)) {
    return { error: "Revisa la fecha de la cita y la hora del equipo." } as const;
  }
  const dia = sumarDias(fecha, -1);
  // Las horas de la agenda corresponden a Venezuela, incluso si el equipo está en otro huso.
  const instante = Date.parse(dia + "T" + hora + ":00-04:00");
  const falta = instante - ahora;
  if (falta < 600_000) return { error: "Ya no quedan diez minutos para programar a la misma hora del día anterior. No se envió nada." } as const;
  if (falta > 14 * diaMs) return { error: "Pídelo cuando falten 14 días o menos para el envío por WhatsApp." } as const;
  const h = Number(hora.slice(0, 2));
  const reloj = (h % 12 || 12) + hora.slice(2) + (h < 12 ? " a. m." : " p. m.");
  const largo = new Intl.DateTimeFormat("es-VE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Caracas" });
  const rotulo = largo.format(instante).replace(",", "") + " · " + reloj;
  return { dia, hora, instante, rotulo } as const;
}
