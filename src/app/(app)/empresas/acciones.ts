"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COOKIE_EMPRESA } from "@/lib/empresa-activa";
import { invalidarEmpresas } from "@/lib/empresas";
import { AVISOS_EMPRESA } from "@/lib/empresas-avisos";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Resultado = { ok: boolean; mensaje: string };

const texto = (d: FormData, k: string) => String(d.get(k) ?? "").trim() || null;

function normalizarRif(v: string) {
  const m = v.toUpperCase().replace(/[\s.]/g, "").match(/^([JGVEPC])-?(\d{8})-?(\d)$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

async function soloAdministrador() {
  const sesion = await obtenerSesion();
  if (sesion.demo) return { error: "En modo demo no se guardan datos." } as const;
  if (!sesion.orgId || !sesion.titularAdministrativo || sesion.rol !== "administrador") return { error: "Solo un administrador puede modificar empresas." } as const;
  return { sesion } as const;
}

export async function crearSucursal(empresaId: string, _: Resultado | null, datos: FormData): Promise<Resultado> {
  const acceso = await soloAdministrador();
  if ("error" in acceso) return { ok: false, mensaje: acceso.error! };
  const nombre = texto(datos, "nombre");
  const direccion = texto(datos, "direccion");
  if (!nombre || nombre.length > 120 || (direccion && direccion.length > 250)) {
    return { ok: false, mensaje: "Indica un nombre de hasta 120 caracteres y una dirección de hasta 250." };
  }
  const orgId = acceso.sesion.orgId!;
  const db = await crearClienteServidor();
  const { data: empresa, error: errorEmpresa } = await db.from("empresas").select("id, activa, gestiona_sucursales").eq("id", empresaId).eq("org_id", orgId).maybeSingle();
  if (errorEmpresa || !empresa?.activa) return { ok: false, mensaje: "No se encontró una empresa activa a la que tengas acceso." };
  if (!empresa.gestiona_sucursales) return { ok: false, mensaje: "Activa las sucursales en los datos de la empresa." };
  const { error } = await db.from("sedes").insert({ org_id: orgId, empresa_id: empresa.id, nombre, direccion });
  if (error) return { ok: false, mensaje: "No se pudo registrar la sucursal. Revisa los permisos o la conexión." };
  revalidatePath(`/empresas/${empresaId}`);
  return { ok: true, mensaje: "Sucursal registrada." };
}

export async function crearProyecto(empresaId: string, _: Resultado | null, datos: FormData): Promise<Resultado> {
  const acceso = await soloAdministrador();
  if ("error" in acceso) return { ok: false, mensaje: acceso.error! };
  const contrato = texto(datos, "contrato")?.toUpperCase();
  const nombre = texto(datos, "nombre");
  const desde = texto(datos, "desde");
  const hasta = texto(datos, "hasta");
  if (!contrato || !/^[A-Z0-9][A-Z0-9-]{0,39}$/.test(contrato) || !nombre || nombre.length > 500 || !desde || (hasta && hasta <= desde)) {
    return { ok: false, mensaje: "Revisa el contrato, el nombre y la vigencia del proyecto." };
  }
  const db = await crearClienteServidor();
  const { error } = await db.from("proyectos_empresa").insert({ org_id: acceso.sesion.orgId, empresa_id: empresaId, contrato, nombre, desde, hasta });
  if (error) return { ok: false, mensaje: error.code === "23505" ? "Ya hay un proyecto con ese contrato." : "No se pudo registrar el proyecto. Revisa las fechas y la configuración de la empresa." };
  revalidatePath(`/empresas/${empresaId}`);
  return { ok: true, mensaje: "Proyecto registrado." };
}

export async function asignarAmbito(empresaId: string, trabajadorId: string, _: Resultado | null, datos: FormData): Promise<Resultado> {
  const acceso = await soloAdministrador();
  if ("error" in acceso) return { ok: false, mensaje: acceso.error! };
  const desde = texto(datos, "desde");
  if (!desde) return { ok: false, mensaje: "Indica la fecha de inicio." };
  const db = await crearClienteServidor();
  const { error } = await db.rpc("asignar_ambito_empresa", {
    p_empresa: empresaId, p_trabajador: trabajadorId, p_desde: desde,
    p_proyecto: texto(datos, "proyecto"), p_sede: texto(datos, "sede"),
  });
  if (error) return { ok: false, mensaje: error.code === "22023" ? error.message : "No se pudo registrar la asignación. Revisa el acceso, las fechas y la conexión." };
  revalidatePath(`/pacientes/${trabajadorId}`);
  return { ok: true, mensaje: "Asignación registrada." };
}

// Crea la empresa o, si viene "id", actualiza sus datos
export async function guardarEmpresa(_: Resultado | null, datos: FormData): Promise<Resultado> {
  const c = await soloAdministrador();
  if ("error" in c) return { ok: false, mensaje: c.error! };

  const id = texto(datos, "id");
  const razonSocial = texto(datos, "razon_social");
  const rif = normalizarRif(String(datos.get("rif") ?? ""));
  if (!razonSocial) return { ok: false, mensaje: "Escribe la razón social." };
  if (!rif) return { ok: false, mensaje: "RIF inválido. Ejemplo: J-30123456-7" };

  const campos = {
    razon_social: razonSocial,
    rif,
    nil: texto(datos, "nil"),
    actividad_economica: texto(datos, "actividad"),
    proyecto: texto(datos, "proyecto"),
    gestiona_proyectos: datos.has("gestiona_proyectos"),
    gestiona_sucursales: datos.has("gestiona_sucursales"),
    estado: texto(datos, "estado"),
    municipio: texto(datos, "municipio"),
    direccion: texto(datos, "direccion"),
    telefono: texto(datos, "telefono"),
    correo: texto(datos, "correo"),
    servicio_sst_tipo: texto(datos, "servicio_sst"),
    servicio_sst_fecha_registro: texto(datos, "servicio_sst_registro"),
    psst_fecha_registro: texto(datos, "psst_registro"),
    parroquia: texto(datos, "parroquia"),
    sector: texto(datos, "sector"),
    mes_inicio_gestion: Math.min(12, Math.max(1, Number(datos.get("mes_inicio_gestion")) || 1)),
    periodicidad_meses: Math.min(60, Math.max(1, Number(datos.get("periodicidad_meses")) || 12)),
    dias_aviso_examen: Math.min(180, Math.max(0, Number(datos.get("dias_aviso_examen") ?? 30) || 0)),
    dias_post_vacacional: Math.min(60, Math.max(0, Number(datos.get("dias_post_vacacional") ?? 5) || 0)),
    // Casilla marcada = aviso encendido; se guardan los apagados. Solo si el formulario trae las casillas
    // (marca «avisos_en_formulario»): otro formulario sin ellas no apaga nada sin querer.
    ...(datos.get("avisos_en_formulario") === "1" ? {
      avisos_apagados: AVISOS_EMPRESA.map((a) => a.clave).filter((k) => datos.get(`aviso_${k}`) !== "on"),
      ignorar_alerta_legal: datos.get("aviso_datos_legales") !== "on",
    } : {}),
  };

  const supabase = await crearClienteServidor();
  // El id de la nueva se crea aquí para colgarle sus dependencias sin pedir la fila de vuelta
  const empresaId = id ?? crypto.randomUUID();
  const { error } = id
    ? await supabase.from("empresas").update(campos).eq("id", id)
    : await supabase.from("empresas").insert({ ...campos, id: empresaId, org_id: c.sesion.orgId! });
  if (error) {
    return { ok: false, mensaje: error.code === "23505" ? "Ya existe una empresa con ese RIF." : "No se pudo guardar: " + error.message };
  }
  // Dependencias o departamentos, una por línea (como en el SAME): solo se agregan las que la empresa no tiene
  const lineas = [...new Map(String(datos.get("dependencias") ?? "").split(/\r?\n/).map((d) => d.trim().replace(/\s+/g, " "))
    .filter(Boolean).map((d) => [d.toLocaleLowerCase("es"), d])).entries()];
  let nuevas = 0;
  if (lineas.length) {
    const { data: hay } = await supabase.from("dependencias").select("nombre").eq("empresa_id", empresaId);
    const ya = new Set((hay ?? []).map((d) => d.nombre.trim().toLocaleLowerCase("es")));
    const filas = lineas.filter(([k]) => !ya.has(k)).map(([, nombre]) => ({ org_id: c.sesion.orgId!, empresa_id: empresaId, nombre }));
    if (filas.length) {
      const { error: e } = await supabase.from("dependencias").insert(filas);
      if (e) return { ok: false, mensaje: `${razonSocial} se guardó, pero no sus dependencias: ${e.message}` };
      nuevas = filas.length;
    }
  }
  invalidarEmpresas();
  revalidatePath("/", "layout");
  const deps = nuevas ? ` ${nuevas === 1 ? "1 dependencia agregada" : `${nuevas} dependencias agregadas`}.` : "";
  return { ok: true, mensaje: (id ? "Datos actualizados." : `${razonSocial} registrada.`) + deps };
}

// Oculta (o vuelve a mostrar) el aviso de datos legales incompletos de una empresa
export async function ignorarAlertaLegal(id: string, ignorar: boolean): Promise<Resultado> {
  const c = await soloAdministrador();
  if ("error" in c) return { ok: false, mensaje: c.error! };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("empresas").update({ ignorar_alerta_legal: ignorar }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  invalidarEmpresas();
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// Pausar (o reactivar) todos los avisos de una empresa de un toque: las que no se atienden por un tiempo.
// Vale en la web, el escritorio y el celular (se guarda en la empresa). Los plazos legales de accidentes siguen avisando.
export async function pausarAvisos(id: string, pausar: boolean): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("pausar_avisos_empresa", { p_empresa: id, p_pausar: pausar });
  if (error) return { ok: false, mensaje: error.code === "42501" ? "Solo el administrador o el gerente médico pausan avisos." : `No se guardó: ${error.message}` };
  invalidarEmpresas();
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "" };
}

// Ajuste rápido desde la alerta del Inicio: mostrar u ocultar los vencimientos de UNA empresa, con sus días de aviso
// y su periodicidad. Solo toca la casilla «vencimientos»: los demás avisos de la empresa quedan como estaban.
export async function ajustarAlertaVencimientos(id: string, ajuste: { mostrar: boolean; diasAviso: number; periodicidad: number }): Promise<Resultado> {
  const c = await soloAdministrador();
  if ("error" in c) return { ok: false, mensaje: c.error! };
  const dias = Math.trunc(Number(ajuste.diasAviso));
  const meses = Math.trunc(Number(ajuste.periodicidad));
  if (!Number.isFinite(dias) || dias < 0 || dias > 180) return { ok: false, mensaje: "Los días de aviso van de 0 a 180." };
  if (!Number.isFinite(meses) || meses < 1 || meses > 60) return { ok: false, mensaje: "La periodicidad va de 1 a 60 meses." };
  const supabase = await crearClienteServidor();
  const { data: actual, error: e1 } = await supabase.from("empresas").select("avisos_apagados").eq("id", id).maybeSingle();
  if (e1) return { ok: false, mensaje: "No se pudo leer la empresa: " + e1.message };
  if (!actual) return { ok: false, mensaje: "No se encontró la empresa." };
  const otros = ((actual.avisos_apagados ?? []) as string[]).filter((k) => k !== "vencimientos");
  const { data, error } = await supabase.from("empresas")
    .update({ avisos_apagados: ajuste.mostrar ? otros : [...otros, "vencimientos"], dias_aviso_examen: dias, periodicidad_meses: meses })
    .eq("id", id).select("id");
  if (error) return { ok: false, mensaje: "No se pudo guardar: " + error.message };
  // Sin filas de vuelta = la base no dejó cambiarla (permisos): se dice, nunca «guardado» en falso
  if (!data?.length) return { ok: false, mensaje: "No se guardó: tu usuario no tiene permiso para cambiar esta empresa." };
  invalidarEmpresas();
  revalidatePath("/", "layout");
  return { ok: true, mensaje: ajuste.mostrar ? "Ajuste guardado." : "Listo: esta empresa ya no avisa vencimientos en el Inicio." };
}

// Inactivar (o reactivar) una empresa con la que ya no se trabaja. NO borra nada: la empresa, sus dependencias,
// cargos, trabajadores, consultas y documentos quedan intactos (respaldo legal) y la bitácora guarda quién y cuándo.
// Inactiva = fuera del selector, los listados, el Inicio, los avisos y los formularios; sus trabajadores se siguen
// encontrando por cédula en el buscador para pasarlos a otra empresa si vuelven como candidatos.
export async function cambiarEstadoEmpresa(id: string, activa: boolean): Promise<Resultado> {
  const c = await soloAdministrador();
  if ("error" in c) return { ok: false, mensaje: c.error! };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("empresas").update({ activa }).eq("id", id).select("razon_social");
  if (error) return { ok: false, mensaje: "No se pudo cambiar: " + error.message };
  if (!data?.length) return { ok: false, mensaje: "No se encontró la empresa." };
  // Si era la elegida en el encabezado, se vuelve a «Todas las empresas»
  const almacen = await cookies();
  if (!activa && almacen.get(COOKIE_EMPRESA)?.value === id) almacen.delete(COOKIE_EMPRESA);
  invalidarEmpresas();
  revalidatePath("/", "layout");
  const nombre = data[0].razon_social;
  return { ok: true, mensaje: activa ? `${nombre} está activa otra vez.` : `${nombre} quedó inactiva. Sus datos siguen guardados; puedes reactivarla cuando quieras.` };
}

const LOGO_VALIDO = /^data:image\/(png|jpeg|webp);base64,/;

// Logo de la empresa para el membrete de sus informes (null lo quita)
export async function guardarLogoEmpresa(id: string, logo: string | null): Promise<Resultado> {
  const c = await soloAdministrador();
  if ("error" in c) return { ok: false, mensaje: c.error! };
  if (logo && (!LOGO_VALIDO.test(logo) || logo.length > 600_000)) return { ok: false, mensaje: "La imagen no es válida o es muy grande." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("empresas").update({ logo }).eq("id", id);
  if (error) return { ok: false, mensaje: "No se pudo guardar: " + error.message };
  revalidatePath(`/empresas/${id}`);
  return { ok: true, mensaje: logo ? "Logo guardado. Ya sale en los informes de esta empresa." : "Logo quitado." };
}
