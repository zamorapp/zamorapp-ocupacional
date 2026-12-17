import { esRolEmpresa, type Rol } from "@/lib/sesion-roles";

// Solo las áreas asistenciales y la cuenta personal. Una sección administrativa nueva
// no se habilita por defecto. Esta regla se comparte con menús, páginas, impresión y descargas.
const REPORTES = new Set([
  "enfermeria", "tension", "morbilidad-enfermeria", "morbilidad-unida", "dias-atencion",
  "morbilidad", "diagnosticos", "aptitud", "limitaciones", "reposos", "interconsultas",
  "examenes", "vencimientos", "accidentalidad", "discapacidad",
]);
const IMPRESOS = new Set([
  "acuse", "anexos", "cita", "enfermeria", "evento", "historia", "historia-laboral",
  "indicacion", "investigacion", "lote", "notificacion-riesgos", "orden", "paquete",
  "registro-previa", "remision", "constancia", "reposo", "informe", "informe-trabajador",
  "preoperatoria", "recipe", "certificado", "referencia", "reubicacion", "recomendaciones-laborales",
  "libre", "atencion", "oam", "control-ta", "dieta", "bienestar",
]);

function normalizarRuta(href: string): string | null {
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  let ruta: string;
  try { ruta = decodeURIComponent(href.split(/[?#]/, 1)[0]).replace(/\/$/, ""); }
  catch { return null; }
  if (/[\\%?#]/.test(ruta) || ruta.split("/").slice(1).some(p => !p || p === "." || p === "..")) return null;
  return ruta;
}

export function rutaPermitidaPortal(href: string): boolean {
  const ruta = normalizarRuta(href);
  if (!ruta) return false;
  const [, area, hijo, opcion] = ruta.split("/");
  switch (area) {
    case "portal": return !hijo || ["ordenes", "nomina"].includes(hijo);
    case "pacientes": return !["importar", "nomina-excel", "depurar-excel"].includes(hijo) && (!opcion || opcion === "editar");
    case "accidentes": case "ayuda": case "menu": return true;
    case "configuracion": return !opcion && (hijo === "perfil" || hijo === "ingreso");
    case "imprimir": return ["cita", "orden", "evento", "investigacion", "ergonomia", "psicosocial", "riesgos", "relacion", "notificacion-riesgos"].includes(hijo);
    default: return false;
  }
}

export function rutaPermitidaEnfermeria(href: string): boolean {
  const ruta = normalizarRuta(href);
  if (!ruta) return false;
  const [, area, hijo, opcion, extra] = ruta.split("/");
  switch (area) {
    case "panel": case "menu": case "ayuda": case "enfermeria": case "documentos":
      return !hijo;
    case "configuracion": return !opcion && (hijo === "perfil" || hijo === "ingreso");
    case "pacientes":
      return !["importar", "nomina-excel", "depurar-excel"].includes(hijo) && (!opcion || (opcion === "editar" && !extra));
    case "atencion":
      return !["citas-lote", "resultados-lote", "por-confirmar", "hojas"].includes(hijo) && (!opcion || (opcion === "remisiones" && !extra));
    case "accidentes": return !opcion || (opcion === "investigacion" && !extra);
    case "reportes":
      return !hijo || (REPORTES.has(hijo) && (!opcion || (opcion === "excel" && !extra)));
    case "imprimir":
      if (hijo === "reporte") return REPORTES.has(opcion) && !extra;
      return IMPRESOS.has(hijo) && !extra;
    default: return false;
  }
}

// Solo se confía en la combinación de usuario autenticado, organización y membresía activa.
// La relación se lee desde la base, nunca de campos editables del perfil ni de una cookie.
export function esTitularDeOrganizacion(usuarioId: string, miembro: {
  rol?: string | null;
  organizaciones?: unknown;
} | null): boolean {
  if (!usuarioId || (miembro?.rol !== "administrador" && miembro?.rol !== "gerente_medico")) return false;
  const org = miembro.organizaciones as { titular_administrativo_id?: string } | null;
  return org?.titular_administrativo_id === usuarioId;
}

// El cuarto argumento llega desde el servidor para las cuentas gestionadas.
// Sin él solo se evalúa el catálogo estático del rol (p. ej. al construir la ayuda).
function rutaConActividad(rol: string, ruta: string, activas: readonly string[]) {
  const [, area, hijo, opcion] = ruta.split("/");
  const tiene = (a: string) => activas.includes(a);
  if (rol === "enfermeria") {
    switch (area) {
      case "accidentes": return tiene("historia");
      case "pacientes": return hijo === "nuevo" || opcion === "editar" ? tiene("registro") : hijo ? tiene("historia") : ["registro", "signos", "historia", "citas"].some(tiene);
      case "atencion": return !hijo ? tiene("citas") : hijo === "enlaces" ? tiene("registro") : tiene("historia");
      case "enfermeria": return tiene("signos") || tiene("historia");
      case "reportes": return tiene("historia") && (opcion !== "excel" || tiene("descargas"));
      case "documentos": return tiene("descargas") && tiene("historia");
      case "imprimir": return tiene("descargas") && tiene(hijo === "cita" ? "citas" : "historia");
    }
  }
  if (["gerente_empresa", "supervisor", "delegado_prevencion", "auditor"].includes(rol)) {
    if (area === "portal" && hijo === "ordenes") return tiene("relacion") && (opcion !== "excel" || tiene("descargas"));
    if (area === "portal" && hijo === "nomina") return tiene("nomina");
    if (area === "imprimir") {
      if (!tiene("descargas")) return false;
      if (hijo === "relacion") return tiene("relacion");
      if (hijo === "cita" || hijo === "orden") return tiene("citas") || tiene("relacion");
    }
  }
  return true;
}

export function rutaPermitidaPorRol(rol: string | null | undefined, href: string, titularAdministrativo = false, activas?: readonly string[]): boolean {
  const ruta = normalizarRuta(href);
  if (!rol || !ruta || (activas && !rutaConActividad(rol, ruta, activas))) return false;
  if (esRolEmpresa(rol as Rol)) return rutaPermitidaPortal(ruta);
  if (rol === "enfermeria") return rutaPermitidaEnfermeria(ruta);
  if (titularAdministrativo && (rol === "administrador" || rol === "gerente_medico")) return ruta !== "/portal/facturas";
  // Un cargo interno sin titularidad da acceso al trabajo asistencial de su perfil.
  // Las comprobaciones de alcance por empresa y de acceso clínico siguen siendo necesarias.
  const [, area, hijo] = ruta.split("/");
  const medico = rol === "medico" || rol === "gerente_medico";
  const sst = rol === "coordinador_sst";
  if (!medico && !sst && rol !== "recepcion" && rol !== "administrador") return false;
  switch (area) {
    case "configuracion": case "pacientes": case "accidentes": case "ayuda": case "panel": case "menu":
      return rutaPermitidaEnfermeria(ruta);
    case "atencion": return hijo !== "por-confirmar" && hijo !== "hojas" && (hijo !== "resultados-lote" || medico);
    case "documentos": return !hijo || (medico && hijo === "firmar");
    case "enfermeria": return !hijo && medico;
    case "vigilancia-preventiva": return medico;
    case "ergonomia": case "psicosocial": case "evaluaciones": case "riesgos": return medico || sst;
    case "reportes":
      return !hijo || rutaPermitidaEnfermeria(ruta) || (medico && hijo === "declaracion");
    case "imprimir":
      if (hijo === "firmado" || hijo === "expediente") return (medico || rol === "administrador") &&
        /^\/imprimir\/(?:firmado|expediente)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ruta);
      return rutaPermitidaEnfermeria(ruta) || (medico && ruta === "/imprimir/reporte/declaracion")
        || ((sst || medico) && ["ergonomia", "psicosocial", "riesgos", "vigilancia", "puesto"].includes(hijo));
    default: return false;
  }
}
