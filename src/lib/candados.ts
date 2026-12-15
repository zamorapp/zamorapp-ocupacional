import type { Rol } from "./sesion-roles";

export const titulosActividad = {
  registro: "Registrar y editar trabajadores",
  signos: "Registrar signos y atenciones",
  historia: "Consultar historia clínica",
  citas: "Gestionar citas",
  descargas: "Descargar documentos",
  relacion: "Ver relación de atendidos",
  nomina: "Proponer cambios de nómina",
} as const;
export type Actividad = keyof typeof titulosActividad;
export type Modo = "permitido" | "temporal" | "bloqueado";
export type Regla = { modo: Modo; hasta: string | null };
export type Reglas = Partial<Record<Actividad, Regla>>;
export type EstadoActividades = {
  ahora: string;
  habilitadas: Actividad[];
  proximo_vencimiento: string | null;
  revision_candados: number;
};
export type Cambio = {
  miembro: string; actividad: Actividad; modo: Modo; revision: number;
  minutos: number | null; hasta: string | null;
};

const actividades: Partial<Record<Rol, readonly Actividad[]>> = {
  enfermeria: ["registro", "signos", "historia", "citas", "descargas"],
  gerente_empresa: ["citas", "relacion", "descargas", "nomina"],
  auditor: ["relacion", "descargas"],
  supervisor: ["descargas"],
  delegado_prevencion: ["descargas"],
};

export function actividadesRol(rol?: Rol | null): readonly Actividad[] {
  return rol && Object.hasOwn(actividades, rol) ? actividades[rol] ?? [] : [];
}
export function tituloActividad(rol: Rol, actividad: Actividad) {
  if (rol !== "enfermeria") {
    if (actividad === "descargas") return "Descargar documentos laborales sin diagnóstico";
    if (actividad === "citas") return "Solicitar citas";
  }
  return titulosActividad[actividad];
}

export function validarCambio(c: Cambio): boolean {
  if (!c || typeof c.miembro !== "string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(c.miembro)
    || typeof c.actividad !== "string" || !Object.hasOwn(titulosActividad, c.actividad)
    || !Number.isSafeInteger(c.revision) || c.revision < 0) return false;
  if (c.modo !== "temporal") return (c.modo === "bloqueado" || c.modo === "permitido") && c.minutos === null && c.hasta === null;
  if (c.minutos !== null) return c.hasta === null && Number.isInteger(c.minutos) && c.minutos > 0 && c.minutos <= 2147483647;
  return typeof c.hasta === "string" && Number.isFinite(Date.parse(c.hasta)) && new Date(c.hasta).toISOString() === c.hasta;
}

export function leerEstado(rol: Rol, valor: unknown): EstadoActividades | null {
  const e = valor as EstadoActividades | null;
  if (!e || !Number.isSafeInteger(e.revision_candados) || e.revision_candados < 0 ||
    !Array.isArray(e.habilitadas) || !Number.isFinite(Date.parse(e.ahora)) ||
    (e.proximo_vencimiento !== null && !(Date.parse(e.proximo_vencimiento) > Date.parse(e.ahora)))) return null;
  return {
    ...e,
    habilitadas: actividadesRol(rol).filter(a => e.habilitadas.includes(a)),
  };
}

type Acceso = { usuarioId?: string; orgId?: string | null; rol: Rol | null; estadoActividades?: EstadoActividades | null };
// Este filtro solo restringe permisos. El rol, la empresa y el alcance del documento también deben coincidir.
export function admiteActividad(s: Acceso, actividad: Actividad) {
  return !actividadesRol(s.rol).length || s.estadoActividades?.habilitadas.includes(actividad) === true;
}

export function vigencia(s: Acceso) {
  const e = s.estadoActividades;
  if (!actividadesRol(s.rol).length) return null;
  return {
    firma: [s.usuarioId, s.orgId, s.rol, e?.revision_candados ?? "?", ...(e?.habilitadas ?? [])].join("/"),
    restante: e?.proximo_vencimiento ? Date.parse(e.proximo_vencimiento) - Date.parse(e.ahora) : null,
  };
}
