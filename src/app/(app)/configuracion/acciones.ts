"use server";

import { plazoSala } from "@/lib/telemedicina-tipos";
import { normalizarPermisos } from "@/lib/permisos-portal";
import { empresaDeInvitacion, esRolEmpresa, nombreRolInvitado, ROLES_INVITABLES } from "@/lib/sesion-roles";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { telefonoWhatsApp } from "@/lib/envios-tipos";
import { URL_PUBLICA } from "@/lib/invitaciones";
import { invalidarEmpresas } from "@/lib/empresas";
import { invalidarSesion, obtenerSesion, type Rol } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { cambiosSugeridos } from "@/lib/paraclinicos-sugeridos";
import { CLASES } from "@/lib/estudios";
import { esCategoria } from "@/lib/recomendaciones-categorias";
import { ahora } from "@/lib/fecha";
import { recordatorioCitasDeFormulario } from "@/lib/recordatorio-citas";

export type Resultado = { ok: boolean; mensaje: string };

const texto = (d: FormData, k: string) => String(d.get(k) ?? "").trim() || null;
const ROLES_EDITAN_LISTAS: Rol[] = ["administrador", "gerente_medico"];

async function contexto(roles?: Rol[]) {
  const sesion = await obtenerSesion();
  if (sesion.demo) throw new Error("En modo demo no se guardan datos.");
  if (!sesion.orgId) throw new Error("Tu usuario no tiene organización asignada.");
  if (roles && (!sesion.titularAdministrativo || !sesion.rol || !roles.includes(sesion.rol))) throw new Error("Tu rol no permite hacer este cambio.");
  return { sesion, supabase: await crearClienteServidor() };
}

async function contextoPerfilProfesional() {
  const sesion = await obtenerSesion();
  if (esRolEmpresa(sesion.rol)) throw new Error("Tu cuenta no permite modificar un perfil profesional.");
  if (sesion.orgId || sesion.demo) return contexto();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("mis_alcances_colaborador");
  if (!(data as { rol: string }[] | null)?.some(({ rol }) => rol === "medico")) throw new Error("Tu cuenta no tiene acceso profesional.");
  return { sesion, supabase };
}

function fallo(e: unknown): Resultado {
  return { ok: false, mensaje: (e as Error).message };
}

// ─── Listas ───────────────────────────────────────────
export async function guardarItem(_: Resultado | null, datos: FormData): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    const id = texto(datos, "id");
    const lista = texto(datos, "lista")!;
    const nombre = texto(datos, "nombre");
    if (!nombre) return { ok: false, mensaje: "Escribe el nombre." };
    const campos: Record<string, unknown> = { nombre, codigo: texto(datos, "codigo"), grupo: texto(datos, "grupo"), texto: texto(datos, "texto") };
    // Paraclínicos: unidad y rango de referencia (se combinan con lo que ya tenga datos, p. ej. códigos del SAME)
    if (lista === "paraclinico") {
      const numero = (k: string) => {
        const v = texto(datos, k);
        if (v === null) return null;
        const n = Number(v.replace(",", "."));
        if (!Number.isFinite(n)) throw new Error("El rango debe ser un número (usa coma o punto para los decimales).");
        return n;
      };
      const anterior = id ? (await supabase.from("lista_items").select("datos").eq("id", id).eq("org_id", sesion.orgId!).maybeSingle()).data?.datos : null;
      const r = { rango_min: numero("d_rango_min"), rango_max: numero("d_rango_max"), rango_min_f: numero("d_rango_min_f"), rango_max_f: numero("d_rango_max_f") };
      if (r.rango_min !== null && r.rango_max !== null && r.rango_min > r.rango_max) return { ok: false, mensaje: "El mínimo no puede ser mayor que el máximo." };
      // Otros nombres con que lo escriben los laboratorios (lector de resultados): hasta 20, de hasta 60 letras
      const sinonimos = [...new Set((texto(datos, "d_sinonimos") ?? "").split(",").map((x) => x.replace(/\s+/g, " ").trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
      // Fuente del rango (sociedad o guía y año): se ve en la lista; hasta 400 letras
      const fuente = (texto(datos, "d_fuente") ?? "").replace(/\s+/g, " ").slice(0, 400);
      // Clase de estudio (laboratorio, imagen, funcional): vacía = se deduce del nombre
      const clase = texto(datos, "d_clase");
      const previos: Record<string, unknown> = { ...((anterior as Record<string, unknown>) ?? {}) };
      delete previos.clase;
      campos.datos = { ...previos, tipo: texto(datos, "d_tipo") === "informe" ? "informe" : "numero", unidad: texto(datos, "d_unidad") ?? "", ...r, sinonimos, fuente, ...(clase && clase in CLASES ? { clase } : {}) };
    }

    // Perfiles de paraclínicos: empresas y tipos de examen (motivos) donde se sugieren
    if (lista === "grupo_paraclinicos" && (datos.has("d_empresas") || datos.has("d_motivos"))) {
      const uuids = (k: string) => (texto(datos, k) ?? "").split(",").map((x) => x.trim()).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
      const anterior = id ? (await supabase.from("lista_items").select("datos").eq("id", id).eq("org_id", sesion.orgId!).maybeSingle()).data?.datos : null;
      campos.datos = { ...((anterior as Record<string, unknown>) ?? {}), empresas: uuids("d_empresas"), motivos: uuids("d_motivos") };
    }

    // Recomendaciones de empresa y trabajador: categoría del botón desplegable de la consulta ("" = automática)
    if ((lista === "recomendacion_empresa" || lista === "recomendacion_paciente") && datos.has("d_categoria")) {
      const anterior = id ? (await supabase.from("lista_items").select("datos").eq("id", id).eq("org_id", sesion.orgId!).maybeSingle()).data?.datos : null;
      const previos: Record<string, unknown> = { ...((anterior as Record<string, unknown>) ?? {}) };
      const categoria = texto(datos, "d_categoria");
      if (categoria && esCategoria(categoria)) previos.categoria = categoria;
      else delete previos.categoria;
      campos.datos = previos;
    }

    if (id) {
      const { error } = await supabase.from("lista_items").update(campos).eq("id", id).eq("org_id", sesion.orgId!);
      if (error) throw error;
    } else {
      const { data: ultimo } = await supabase
        .from("lista_items").select("orden").eq("org_id", sesion.orgId!).eq("lista", lista)
        .order("orden", { ascending: false }).limit(1).maybeSingle();
      const { error } = await supabase.from("lista_items").insert({ ...campos, lista, org_id: sesion.orgId!, orden: (ultimo?.orden ?? 0) + 1 });
      if (error) throw error;
    }
    revalidatePath("/configuracion", "layout");
    return { ok: true, mensaje: "Guardado." };
  } catch (e) {
    return fallo(e);
  }
}

// Paraclínicos: completa con los valores sugeridos solo lo que está vacío (unidad, rango, otros nombres). Se calcula
// otra vez aquí con lo que hay en la base, así que nunca pisa algo que se escribió mientras la vista previa estaba abierta.
export async function completarSugeridos(): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    const { data, error } = await supabase.from("lista_items").select("id, nombre, datos").eq("org_id", sesion.orgId!).eq("lista", "paraclinico");
    if (error) throw error;
    const { cambios } = cambiosSugeridos(data ?? []);
    if (!cambios.length) return { ok: true, mensaje: "No había nada vacío que completar." };
    const r = await Promise.all(cambios.map((c) => supabase.from("lista_items").update({ datos: c.datos }).eq("id", c.id).eq("org_id", sesion.orgId!)));
    const fallidos = r.filter((x) => x.error).length;
    revalidatePath("/configuracion", "layout");
    return fallidos
      ? { ok: false, mensaje: `Se completaron ${cambios.length - fallidos} de ${cambios.length}. Vuelve a intentarlo para los que faltan.` }
      : { ok: true, mensaje: `Listo: ${cambios.length} exámenes completados. Revísalos y ajústalos a tu laboratorio.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function alternarItem(id: string, activo: boolean): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    const { error } = await supabase.from("lista_items").update({ activo }).eq("id", id).eq("org_id", sesion.orgId!);
    if (error) throw error;
    revalidatePath("/configuracion", "layout");
    return { ok: true, mensaje: activo ? "Activado." : "Desactivado." };
  } catch (e) {
    return fallo(e);
  }
}

// Intercambia el orden con el vecino de arriba o de abajo
export async function moverItem(lista: string, id: string, direccion: -1 | 1): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    const { data } = await supabase
      .from("lista_items").select("id, orden").eq("org_id", sesion.orgId!).eq("lista", lista)
      .order("orden").order("nombre");
    const filas = data ?? [];
    const i = filas.findIndex((f) => f.id === id);
    const j = i + direccion;
    if (i < 0 || j < 0 || j >= filas.length) return { ok: true, mensaje: "" };
    // Renumera toda la lista para que el orden quede limpio
    const nuevo = [...filas];
    [nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
    await Promise.all(nuevo.map((f, k) => supabase.from("lista_items").update({ orden: k + 1 }).eq("id", f.id)));
    revalidatePath("/configuracion", "layout");
    return { ok: true, mensaje: "" };
  } catch (e) {
    return fallo(e);
  }
}

// Borra del sistema (todas las empresas y motivos). Devuelve la fila completa para que «Deshacer» la reponga igual.
export type FilaBorrada = { id: string; lista: string; codigo: string | null; nombre: string; grupo: string | null; texto: string | null; orden: number; activo: boolean; datos: Record<string, unknown> | null; base_id: string | null; origen: string | null; codigo_origen: string | null; lote_importacion: string | null };
const COLUMNAS_ITEM = "id, lista, codigo, nombre, grupo, texto, orden, activo, datos, base_id, origen, codigo_origen, lote_importacion";

export async function eliminarItem(id: string): Promise<Resultado & { fila?: FilaBorrada }> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    const { data: fila } = await supabase.from("lista_items").select(COLUMNAS_ITEM).eq("id", id).eq("org_id", sesion.orgId!).maybeSingle();
    if (!fila) return { ok: false, mensaje: "Ese elemento ya no existe." };
    const { data: borradas, error } = await supabase.from("lista_items").delete().eq("id", id).eq("org_id", sesion.orgId!).select("id");
    if (error) {
      if (error.code === "23503") return { ok: false, mensaje: "Este valor ya se usa en registros. Ocúltalo (el ojo) en lugar de borrarlo." };
      throw error;
    }
    // La RLS puede impedir el borrado sin dar error: se dice, no se finge
    if (!borradas?.length) return { ok: false, mensaje: "No se borró: tu usuario no puede borrar este elemento. Pídeselo al administrador." };
    revalidatePath("/configuracion", "layout");
    return { ok: true, mensaje: `«${fila.nombre}» se borró del sistema.`, fila: fila as FilaBorrada };
  } catch (e) {
    return fallo(e);
  }
}

// «Deshacer» de eliminarItem: repone la misma fila (mismo id) en la organización de quien la borró
export async function restaurarItem(fila: FilaBorrada): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(ROLES_EDITAN_LISTAS);
    if (!/^[0-9a-f-]{36}$/i.test(fila?.id ?? "") || typeof fila.lista !== "string" || typeof fila.nombre !== "string" || !fila.nombre.trim()) {
      return { ok: false, mensaje: "No se pudo deshacer: datos incompletos." };
    }
    const { error } = await supabase.from("lista_items").insert({
      id: fila.id, lista: fila.lista, org_id: sesion.orgId!, codigo: fila.codigo, nombre: fila.nombre, grupo: fila.grupo, texto: fila.texto,
      orden: Number(fila.orden) || 0, activo: fila.activo !== false, datos: fila.datos ?? {}, base_id: fila.base_id, origen: fila.origen,
      codigo_origen: fila.codigo_origen, lote_importacion: fila.lote_importacion,
    });
    if (error) {
      if (error.code === "23505") {
        // Solo es «ya repuesto» si la fila está en la propia organización y en la misma lista
        const { data: existe } = await supabase.from("lista_items").select("id").eq("id", fila.id).eq("org_id", sesion.orgId!).eq("lista", fila.lista).maybeSingle();
        return existe ? { ok: true, mensaje: "Ya estaba repuesto." } : { ok: false, mensaje: "No se pudo deshacer: ese elemento ya existe en otro lugar. Créalo de nuevo con «Agregar»." };
      }
      throw error;
    }
    revalidatePath("/configuracion", "layout");
    return { ok: true, mensaje: `«${fila.nombre}» volvió a su lugar.` };
  } catch (e) {
    return fallo(e);
  }
}

// ─── Organización ─────────────────────────────────────
export async function guardarOrganizacion(_: Resultado | null, datos: FormData): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(["administrador"]);
    const nombre = texto(datos, "nombre");
    if (!nombre) return { ok: false, mensaje: "Escribe el nombre." };
    // Se parte de lo guardado: un ajuste que no esté en esta pantalla (o que agregue una migración) no se pierde
    const { data: actual, error: e0 } = await supabase.from("organizaciones").select("ajustes").eq("id", sesion.orgId!).maybeSingle();
    if (e0) throw e0;
    const ajustes = {
      ...((actual?.ajustes ?? {}) as Record<string, unknown>),
      palabra_aptitud: texto(datos, "palabra_aptitud") ?? "Elegible",
      titulo_constancia: texto(datos, "titulo_constancia") ?? "Constancia de Aptitud",
      // Leyendas legales: vacío ("") = no imprimirla; null = la del Integral
      observacion_idoneidad: String(datos.get("observacion_idoneidad") ?? "").trim(),
      constancia_copia: datos.get("constancia_copia") === "on",
      firma_paciente_constancia: datos.get("firma_paciente_constancia") === "on",
      firma_medico_ocupacional: datos.get("firma_medico_ocupacional") === "on",
      reposo_pie_copia: texto(datos, "reposo_pie_copia"),
      reposo_pie_original: texto(datos, "reposo_pie_original"),
      reposo_diagnostico_original: false,
      orden_nota: texto(datos, "orden_nota"),
      orden_nota_preempleo: String(datos.get("orden_nota_preempleo") ?? "").trim(),
      nota_riesgos_puesto: String(datos.get("nota_riesgos_puesto") ?? "").trim(),
      mensaje_cita: texto(datos, "mensaje_cita"),
      mensaje_aptitud: texto(datos, "mensaje_aptitud"),
      certificado_titulo: texto(datos, "certificado_titulo"),
      certificado_nota: String(datos.get("certificado_nota") ?? "").trim(),
      firma_sello_separados: datos.get("firma_sello_separados") === "on",
      // Centinela de plazos legales: además de la campana, avisar por correo al personal de salud
      centinela_correo: datos.get("centinela_correo") === "on",
      meses_examen_periodico: Number(texto(datos, "meses_examen_periodico") ?? 12) || 12,
      // Consulta: aviso (no bloquea) si la fecha de la evaluación pasa de N días hacia adelante
      dias_aviso_fecha_futura: Math.min(3650, Math.max(1, Math.round(Number(texto(datos, "dias_aviso_fecha_futura") ?? 90)) || 90)),
      // Recordatorios de citas (20261030955000): 3 avisos editables, celular, correo y hora de los avisos de días
      recordatorio_citas: recordatorioCitasDeFormulario(datos),
      // 0 = sin recordatorio de resultados pendientes en la campana
      recordatorio_resultados_dias: Math.min(30, Math.max(0, Math.round(Number(texto(datos, "recordatorio_resultados_dias") ?? 3)) || 0)),
      seguimiento_distancia_dias: plazoSala(texto(datos, "seguimiento_distancia_dias") ?? 30),
      // Equipo de confianza: días sin pedir el código de dos pasos (0 = pedirlo siempre; máximo 90)
      dias_equipo_confianza: Math.min(90, Math.max(0, Math.round(Number(texto(datos, "dias_equipo_confianza") ?? 30)) || 0)),
      // Informes que salen a la empresa (vigilancia): celdas con menos de N casos se muestran como «<N» (0 = mostrar todo)
      celda_minima_empresa: Math.min(10, Math.max(0, Math.round(Number(texto(datos, "celda_minima_empresa") ?? 3)) || 0)),
      membrete_lema: texto(datos, "membrete_lema"),
      // Nota de cobro y recibo: condiciones (vacío = no imprimir) y datos bancarios / pago móvil
      cobro_condiciones: String(datos.get("cobro_condiciones") ?? "").trim().slice(0, 400),
      cobro_datos_pago: String(datos.get("cobro_datos_pago") ?? "").trim().slice(0, 1200),
      factura_datos_pago: String(datos.get("factura_datos_pago") ?? "").trim().slice(0, 400),
      // Membrete: titular y su especialidad van antes del nombre del servicio en todos los impresos (vacío = no salen)
      membrete_titular: texto(datos, "membrete_titular")?.slice(0, 80) ?? null,
      membrete_credenciales: texto(datos, "membrete_credenciales")?.slice(0, 160) ?? null,
      // Invitación de RR. HH.: «Le invita el Dr. …» (vacío = el nombre del servicio)
      invita_como: texto(datos, "invita_como")?.slice(0, 120) ?? null,
      certificacion_trabajador: String(datos.get("certificacion_trabajador") ?? "").trim(),
      // Informe de vigilancia: por defecto, los mismos criterios del SAME (para que la marcha en paralelo cuadre)
      vigilancia_poblacion: texto(datos, "vigilancia_poblacion") === "todos" ? "todos" : "efectivos",
      vigilancia_horas: texto(datos, "vigilancia_horas") === "nomina" ? "nomina" : "same",
    };
    const { data: hecho, error } = await supabase
      .from("organizaciones")
      .update({ nombre, rif: texto(datos, "rif"), direccion: texto(datos, "direccion"), telefono: texto(datos, "telefono"), correo: texto(datos, "correo"), ajustes })
      .eq("id", sesion.orgId!)
      .select("id");
    if (error) throw error;
    if (!hecho?.length) return { ok: false, mensaje: "No se guardó: tu usuario no tiene permiso para cambiar la organización. Entra como administrador." };
    invalidarSesion();
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Datos de la organización guardados." };
  } catch (e) {
    return fallo(e);
  }
}

// Logo del servicio de salud: va a la izquierda del membrete en todos los documentos (null lo quita)
export async function guardarLogoOrganizacion(logo: string | null): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(["administrador"]);
    if (logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 600_000)) return { ok: false, mensaje: "La imagen no es válida o es muy grande." };
    const { error } = await supabase.from("organizaciones").update({ logo }).eq("id", sesion.orgId!);
    if (error) throw error;
    revalidatePath("/configuracion/organizacion");
    return { ok: true, mensaje: logo ? "Logo guardado." : "Logo quitado." };
  } catch (e) {
    return fallo(e);
  }
}

// ─── Mi perfil ────────────────────────────────────────
export async function guardarPerfil(_: Resultado | null, datos: FormData): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contextoPerfilProfesional();
    const nombre = texto(datos, "nombre_completo");
    if (!nombre) return { ok: false, mensaje: "Escribe tu nombre." };
    const { error } = await supabase
      .from("perfiles")
      .update({
        nombre_completo: nombre,
        cedula: texto(datos, "cedula"),
        telefono: texto(datos, "telefono"),
        mpps: texto(datos, "mpps"),
        colegio_medicos: texto(datos, "colegio_medicos"),
        registro_inpsasel: texto(datos, "registro_inpsasel"),
        especialidad: texto(datos, "especialidad"),
        correo: texto(datos, "correo"),
      })
      .eq("id", sesion.usuarioId);
    if (error) throw error;
    invalidarSesion();
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Perfil guardado." };
  } catch (e) {
    return fallo(e);
  }
}

// ─── Usuarios ─────────────────────────────────────────
export async function agregarUsuario(_: Resultado | null, datos: FormData): Promise<Resultado> {
  try {
    const { supabase } = await contexto(["administrador"]);
    const correo = texto(datos, "correo");
    const rol = texto(datos, "rol") as Rol | null;
    if (!correo || !rol) return { ok: false, mensaje: "Escribe el correo y elige el rol." };
    if (rol === "administrador") return { ok: false, mensaje: "La administración está reservada al titular." };
    const empresas = datos.getAll("empresas").map(String).filter(Boolean);
    const { error } = await supabase.rpc("agregar_miembro", { p_correo: correo, p_rol: rol, p_empresas: empresas.length ? empresas : null });
    if (error) return { ok: false, mensaje: error.message };
    invalidarEmpresas();
    invalidarSesion();
    revalidatePath("/configuracion/usuarios");
    return { ok: true, mensaje: `${correo} agregado.` };
  } catch (e) {
    return fallo(e);
  }
}

// Invitación por enlace con su rol (RR. HH., enfermería, médico…): 7 días, un solo uso. Devuelve el enlace (solo se ve
// ahora) y, si hay teléfono, el mensaje de WhatsApp listo para mandarlo desde el teléfono del servicio. Sin «rol» en el
// formulario (botón «Invitar a RR. HH.» de Empresas) es RR. HH., como antes. La base repite las reglas (migración 966).
export async function crearInvitacion(_: unknown, datos: FormData): Promise<Resultado & { enlace?: string; whatsapp?: string }> {
  try {
    const { sesion, supabase } = await contexto(["administrador"]);
    const rol = (texto(datos, "rol") ?? "gerente_empresa") as Rol;
    if (!ROLES_INVITABLES.includes(rol)) return { ok: false, mensaje: "Ese rol no se invita por enlace." };
    const reglaEmpresa = empresaDeInvitacion(rol);
    const empresaId = reglaEmpresa === "ninguna" ? null : texto(datos, "empresa_id");
    if (reglaEmpresa === "obligatoria" && !empresaId) return { ok: false, mensaje: "Elige la empresa." };
    const esRrhh = rol === "gerente_empresa";
    const nombre = texto(datos, "nombre")?.slice(0, 120) ?? null;
    const telefono = texto(datos, "telefono")?.slice(0, 30) ?? null;
    const token = randomBytes(32).toString("base64url");
    const [{ data: empresa }, { data: org }] = await Promise.all([
      empresaId ? supabase.from("empresas").select("razon_social, nombre_comercial").eq("id", empresaId).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from("organizaciones").select("ajustes").eq("id", sesion.orgId!).maybeSingle(),
    ]);
    const invita = String((org?.ajustes as { invita_como?: string | null } | null)?.invita_como ?? "").trim();
    const { error } = await supabase.from("invitaciones").insert({
      org_id: sesion.orgId,
      empresa_id: empresaId,
      rol,
      nombre,
      telefono,
      token_hash: "\\x" + createHash("sha256").update(token).digest("hex"),
      // Qué podrá hacer en el portal (solo RR. HH.); sin casillas en el formulario (otra pantalla) = todo
      permisos_portal: esRrhh && datos.get("permisos_enviados") ? normalizarPermisos(datos.getAll("permisos")) : null,
    });
    if (error) return { ok: false, mensaje: error.message };
    revalidatePath("/configuracion/usuarios");
    const enlace = `${URL_PUBLICA}/invitacion/${token}`;
    const nombreEmpresa = empresa?.nombre_comercial || empresa?.razon_social || "su empresa";
    const saludo = `Hola${nombre ? ` ${nombre.split(" ")[0]}` : ""}, le saluda ${invita || sesion.organizacion}.`;
    const mensajeWa = [
      esRrhh
        ? `${saludo} Le invito al portal de salud ocupacional de ${nombreEmpresa}, para pedir evaluaciones y ver los resultados.`
        : `${saludo} Le invito a zamorApp como ${nombreRolInvitado(rol)}${empresa ? ` de ${nombreEmpresa}` : ""}.`,
      "",
      "Son 3 pasos:",
      "1. Toque este enlace y llene su nombre, su correo y una contraseña (mínimo 8 letras o números):",
      enlace,
      "2. Abra su correo y toque el botón de confirmación que le llegó (si no lo ve, busque en Spam).",
      `3. Se abre de nuevo la página: toque el botón verde «${esRrhh ? "Aceptar y entrar al portal" : "Aceptar y entrar"}». ¡Listo!`,
      "",
      "El enlace vale 7 días y sirve una sola vez. Cualquier duda, responda este mensaje.",
    ].join("\n");
    const numero = telefono ? telefonoWhatsApp(telefono) : "";
    return {
      ok: true,
      mensaje: `Enlace de ${nombreRolInvitado(rol)} listo. Mándalo por WhatsApp o cópialo: solo se muestra ahora.`,
      enlace,
      whatsapp: `https://wa.me/${numero.length >= 10 ? numero : ""}?text=${encodeURIComponent(mensajeWa)}`,
    };
  } catch (e) {
    return fallo(e);
  }
}

export async function anularInvitacion(id: string): Promise<Resultado> {
  try {
    const { supabase } = await contexto(["administrador"]);
    const { error } = await supabase.from("invitaciones").update({ revocada_en: new Date(ahora()).toISOString() }).eq("id", id).is("revocada_en", null);
    if (error) throw error;
    revalidatePath("/configuracion/usuarios");
    return { ok: true, mensaje: "Invitación anulada." };
  } catch (e) {
    return fallo(e);
  }
}

// Qué puede hacer una persona de la empresa en el portal (consultas, atendidos del mes, descargas). Todo = null.
export async function cambiarPermisosPortal(miembroId: string, permisos: string[]): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(["administrador"]);
    const { data: actualizado, error } = await supabase.from("miembros").update({ permisos_portal: normalizarPermisos(permisos) })
      .eq("id", miembroId).eq("org_id", sesion.orgId!).eq("rol", "gerente_empresa").select("id").maybeSingle();
    if (!error && !actualizado) return { ok: false, mensaje: "No se encontró un perfil de RR. HH. de esta organización." };
    if (error) throw error;
    invalidarSesion();
    revalidatePath("/configuracion/usuarios");
    return { ok: true, mensaje: "Permisos guardados. Los verá la próxima vez que abra el portal." };
  } catch (e) {
    return fallo(e);
  }
}

// El administrador delimita la cobertura sin modificar el rol ni habilitar acceso clínico.
export async function asignarEmpresas(miembroId: string, ids: string[]): Promise<Resultado> {
  try {
    const {sesion,supabase} = await contexto(["administrador"]);
    if (!sesion.orgId || !Array.isArray(ids) || !ids.length ||
        ids.some(id=>typeof id!=="string" || !/^[0-9a-f-]{36}$/i.test(id))) {
      return {ok:false,mensaje:"Selecciona al menos una empresa."};
    }
    const unicas=Array.from(new Set(ids));
    const {data: validas,error: e}=await supabase.from("empresas").select("id")
      .eq("org_id",sesion.orgId).in("id",unicas);
    if (e || validas?.length!==unicas.length) return {ok:false,mensaje:"Revisa las empresas seleccionadas."};
    const {data,error}=await supabase.from("miembros").update({empresas_permitidas:unicas})
      .eq("org_id",sesion.orgId).eq("id",miembroId).neq("usuario_id",sesion.usuarioId)
      .in("rol",["medico","gerente_empresa","supervisor","delegado_prevencion","auditor"])
      .select("id").maybeSingle();
    if(error || !data) return {ok:false,mensaje:"No se pudo cambiar el alcance de este perfil."};
    invalidarEmpresas(); invalidarSesion(); revalidatePath("/configuracion/usuarios");
    return {ok:true,mensaje:"Acceso limitado a las empresas seleccionadas."};
  } catch(e) {return fallo(e);}
}

export async function cambiarRol(miembroId: string, rol: Rol, activo: boolean, accesoClinico: boolean): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contexto(["administrador"]);
    const { data: m } = await supabase.from("miembros").select("usuario_id, rol").eq("id", miembroId).eq("org_id", sesion.orgId!).maybeSingle();
    if (!m) return { ok: false, mensaje: "No se encontró el perfil en esta organización." };
    if (rol === "administrador" && m.usuario_id !== sesion.usuarioId && (m.rol !== "administrador" || activo)) {
      return { ok: false, mensaje: "La administración está reservada al titular." };
    }
    if (m?.usuario_id === sesion.usuarioId && (rol !== "administrador" || !activo)) {
      return { ok: false, mensaje: "No puedes quitarte a ti mismo el rol de administrador." };
    }
    // Roles de empresa nunca son clínicos (la base lo exige: miembros_empresa_sin_clinico)
    const { error } = await supabase.from("miembros").update({ rol, activo, acceso_clinico: esRolEmpresa(rol) ? false : accesoClinico }).eq("id", miembroId).eq("org_id", sesion.orgId!);
    if (error) throw error;
    invalidarEmpresas();
    invalidarSesion();
    revalidatePath("/configuracion/usuarios");
    return { ok: true, mensaje: "Usuario actualizado." };
  } catch (e) {
    return fallo(e);
  }
}

// Perdió el teléfono y los códigos de respaldo: otro administrador borra su verificación en dos pasos y en la
// próxima entrada escanea un QR nuevo. La base exige que quien reinicia ya haya hecho su propio segundo paso.
export async function reiniciarDosPasos(usuarioId: string): Promise<Resultado> {
  try {
    const { supabase } = await contexto(["administrador"]);
    const { error } = await supabase.rpc("reiniciar_dos_pasos", { p_usuario: usuarioId });
    if (error) return { ok: false, mensaje: error.message };
    return { ok: true, mensaje: "Verificación reiniciada: al entrar escaneará un código QR nuevo con su teléfono." };
  } catch (e) {
    return fallo(e);
  }
}

// Usuario corto para entrar sin escribir el correo (vacío lo quita). La base valida el formato y que no se repita.
export async function guardarUsuarioIngreso(usuarioId: string, usuario: string): Promise<Resultado & { usuario?: string | null }> {
  try {
    const { supabase } = await contexto(["administrador"]);
    const { data, error } = await supabase.rpc("asignar_usuario_ingreso", { p_usuario_id: usuarioId, p_usuario: usuario });
    if (error) return { ok: false, mensaje: error.message };
    revalidatePath("/configuracion/usuarios");
    return { ok: true, mensaje: data ? `Ya puede entrar con «${data}» y su contraseña.` : "Usuario quitado: entra con su correo.", usuario: data };
  } catch (e) {
    return fallo(e);
  }
}

// Firma y sello del médico (imagen PNG en data URL, ya reducida en el navegador) y si se imprimen
export async function guardarImagenFirma(tipo: "firma" | "sello", imagen: string | null): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contextoPerfilProfesional();
    if (tipo !== "firma" && tipo !== "sello") return { ok: false, mensaje: "Tipo de imagen inválido." };
    if (imagen && (!/^data:image\/(png|jpeg);base64,/.test(imagen) || imagen.length > 600_000)) return { ok: false, mensaje: "La imagen no es válida o es muy grande." };
    const { error } = await supabase.from("perfiles").update({ [`${tipo}_url`]: imagen }).eq("id", sesion.usuarioId);
    if (error) throw error;
    revalidatePath("/configuracion/perfil");
    return { ok: true, mensaje: imagen ? (tipo === "firma" ? "Firma guardada." : "Sello guardado.") : "Imagen quitada." };
  } catch (e) {
    return fallo(e);
  }
}

export async function mostrarFirmaSello(campo: "mostrar_firma" | "mostrar_sello", valor: boolean): Promise<Resultado> {
  try {
    const { sesion, supabase } = await contextoPerfilProfesional();
    if (campo !== "mostrar_firma" && campo !== "mostrar_sello") return { ok: false, mensaje: "Opción inválida." };
    const { error } = await supabase.from("perfiles").update({ [campo]: valor }).eq("id", sesion.usuarioId);
    if (error) throw error;
    return { ok: true, mensaje: "Guardado." };
  } catch (e) {
    return fallo(e);
  }
}

// Revocar o reactivar una PC registrada. La RLS de equipos solo deja al administrador; la PC revocada deja de sincronizar.
export async function activarEquipo(id: string, activo: boolean): Promise<{ ok: boolean; mensaje: string }> {
  const sesion = await obtenerSesion();
  if (sesion.demo) return { ok: false, mensaje: "En modo demo no se guardan cambios." };
  if (!sesion.titularAdministrativo || sesion.rol !== "administrador") return { ok: false, mensaje: "Solo el titular gestiona los equipos." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("equipos").update({ activo }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath("/configuracion/equipos");
  return { ok: true, mensaje: activo ? "Equipo reactivado." : "Equipo revocado: deja de sincronizar desde ya." };
}
