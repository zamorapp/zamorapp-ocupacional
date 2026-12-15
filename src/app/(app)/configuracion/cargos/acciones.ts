"use server";

import { revalidatePath } from "next/cache";
import { invalidarEmpresas } from "@/lib/empresas";
import { olvidar } from "@/lib/memo";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export type ResultadoUnir = { ok: boolean; mensaje: string };

// En cada empresa queda un solo cargo con ese nombre; la base revisa el rol y deja alias (nada se borra).
// En el escritorio va a la nube: sin internet la puerta responde «sin conexión».
export async function unirCargos(nombre: string, puestos: string[]): Promise<ResultadoUnir> {
  const sesion = await obtenerSesion();
  if (sesion.demo) return { ok: false, mensaje: "En modo demo no se guardan datos." };
  if (!sesion.titularAdministrativo || sesion.rol !== "administrador") return { ok: false, mensaje: "Solo el administrador une cargos." };
  if (!nombre.trim() || puestos.length < 2) return { ok: false, mensaje: "Elige al menos dos variantes y el nombre que queda." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("unir_cargos", { p_nombre: nombre.trim(), p_puestos: puestos });
  if (error) {
    const sinRed = error.code === "OFFLINE" || error.code === "0A000" || /sin conexi|internet/i.test(error.message);
    return { ok: false, mensaje: sinRed ? "Unir cargos necesita internet. Vuelve a intentarlo con conexión." : error.message };
  }
  const r = data as { empresas: number; trabajadores: number; consultas: number };
  revalidatePath("/", "layout");
  invalidarEmpresas();
  olvidar("");
  return {
    ok: true,
    mensaje: `Listo: «${nombre.trim()}» en ${r.empresas} ${r.empresas === 1 ? "empresa" : "empresas"}; ${r.trabajadores} ${r.trabajadores === 1 ? "trabajador cambió" : "trabajadores cambiaron"} de variante.`,
  };
}

// Nombres que no son cargos («16/08/2023», «Na»): los trabajadores quedan sin cargo y se completa en la próxima consulta
export async function quitarCargos(puestos: string[]): Promise<ResultadoUnir> {
  const sesion = await obtenerSesion();
  if (sesion.demo) return { ok: false, mensaje: "En modo demo no se guardan datos." };
  if (!sesion.titularAdministrativo || sesion.rol !== "administrador") return { ok: false, mensaje: "Solo el administrador quita cargos." };
  if (!puestos.length) return { ok: false, mensaje: "Elige los cargos a quitar." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("quitar_cargos", { p_puestos: puestos });
  if (error) {
    const sinRed = error.code === "OFFLINE" || error.code === "0A000" || /sin conexi|internet/i.test(error.message);
    return { ok: false, mensaje: sinRed ? "Quitar cargos necesita internet. Vuelve a intentarlo con conexión." : error.message };
  }
  const r = data as { cargos: number; trabajadores: number };
  revalidatePath("/", "layout");
  invalidarEmpresas();
  olvidar("");
  return { ok: true, mensaje: `Listo: ${r.trabajadores} ${r.trabajadores === 1 ? "trabajador quedó" : "trabajadores quedaron"} sin cargo; se completa en la próxima consulta.` };
}

// Deshacer «Quitar»: el cargo vuelve a los trabajadores que tenía (los que siguen sin cargo), según la bitácora
export async function restaurarCargo(puesto: string): Promise<ResultadoUnir> {
  const sesion = await obtenerSesion();
  if (sesion.demo) return { ok: false, mensaje: "En modo demo no se guardan datos." };
  if (!sesion.titularAdministrativo || sesion.rol !== "administrador") return { ok: false, mensaje: "Solo el administrador deshace." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("restaurar_cargo_quitado", { p_puesto: puesto });
  if (error) {
    const sinRed = error.code === "OFFLINE" || error.code === "0A000" || /sin conexi|internet/i.test(error.message);
    return { ok: false, mensaje: sinRed ? "Deshacer necesita internet. Vuelve a intentarlo con conexión." : error.message };
  }
  const r = data as { cargo: string; trabajadores: number };
  revalidatePath("/", "layout");
  invalidarEmpresas();
  olvidar("");
  return { ok: true, mensaje: `Deshecho: «${r.cargo}» volvió a ${r.trabajadores} ${r.trabajadores === 1 ? "trabajador" : "trabajadores"}.` };
}
