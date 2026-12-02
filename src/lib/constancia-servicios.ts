export function fechaConstanciaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || valor.startsWith("0000")) return false;
  const [anio, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(`${valor}T12:00:00Z`);
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() + 1 === mes && fecha.getUTCDate() === dia;
}

export function fechaConstanciaTexto(valor: string): string {
  return new Intl.DateTimeFormat("es-VE", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${valor}T12:00:00Z`));
}

export function fechasPrestacionValidas(emision: string, desde: string, hasta: string, hoy: string) {
  return fechaConstanciaValida(emision) && fechaConstanciaValida(desde) && desde <= emision && emision <= hoy
    && (!hasta || (fechaConstanciaValida(hasta) && desde <= hasta && hasta <= emision));
}
