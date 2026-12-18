import { esServicioCura, renglonAtencion, servicioParaMotivo, usd, type Servicio, type AtencionPorCobrar } from "./facturacion-tipos";
import { PROCEDIMIENTOS_CONSULTA } from "./procedimientos-consulta";

export const MULTIPLE = "servicios-combinados";
export type Desglose = Record<string, string>;
const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
export function opcionesCobro(a: AtencionPorCobrar, servicios: Servicio[]) {
  if (a.precioExternoUsd !== null) return [];
  const activos = servicios.filter(s => s.activo && s.id);
  const base = servicioParaMotivo(activos, a.motivoCodigo);
  return ["Consulta", ...PROCEDIMIENTOS_CONSULTA].map(nombre => {
    const opciones = activos.filter(s => {
      if (nombre === "Cura") return esServicioCura(s);
      if (nombre === "Consulta") return !esServicioCura(s) && s.categoria === "consulta" && normal(s.nombre).startsWith("consulta");
      const etiqueta = normal(s.nombre).replace(/^realizacion de /, "");
      return [normal(nombre), normal(nombre)+"s"].includes(etiqueta);
    });
    const tarifa = nombre === "Consulta" && base?.categoria === "consulta" && !esServicioCura(base)
      ? base : opciones.length === 1 ? opciones[0] : undefined;
    return { nombre, tarifa, opciones };
  });
}

export function combinar(a: AtencionPorCobrar, partes: Desglose) {
  const nombres: string[] = ["Consulta", ...PROCEDIMIENTOS_CONSULTA];
  const seleccion = nombres.filter(n => Object.hasOwn(partes,n));
  if (a.precioExternoUsd !== null || !seleccion.length || seleccion.length !== Object.keys(partes).length) return null;
  let centavos = 0;
  const desglose: string[] = [];
  for (const n of seleccion) {
    const importe = partes[n].trim().replace(",", ".");
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(importe)) return null;
    const monto = Number(importe);
    centavos += Math.round(monto * 100);
    desglose.push(n + " " + usd(monto));
  }
  const item = renglonAtencion(a, null, centavos / 100, false);
  return { ...item, descripcion: seleccion.join(" + "), detalle: item.detalle + " · " + desglose.join(" + ") };
}