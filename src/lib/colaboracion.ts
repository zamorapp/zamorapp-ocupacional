export const TIPOS_SOLICITUD_SEGURIDAD = [
  "Evaluación médica",
  "Vigilancia epidemiológica",
  "Informe médico especial",
  "Evaluación de puesto de trabajo",
  "Constancia de prestación de servicios",
] as const;

export type AlcanceColaborador = {
  id: string;
  rol: "medico" | "seguridad";
  empresa: string;
  proyecto: string | null;
  contrato: string | null;
  sede: string | null;
};

export type TrabajadorColaborador = {
  id: string;
  nombre: string;
  cedula: string;
};

export type ConsultaColaborador = {
  id: string;
  fecha: string;
  motivo_texto: string | null;
  enfermedad_actual: string | null;
  conclusiones: string | null;
  indicaciones: string | null;
  estado: "borrador" | "cerrada" | "firmada";
};

export const MODULOS_COLABORADOR = [
  ["documentos", "Firmar y emitir informes"],
  ["aptitud", "Aptitud ocupacional"],
  ["recipe", "Tratamientos y récipes"],
  ["referencia", "Referencias"],
] as const;

export type MotivoColaborador = { id: string; nombre: string; grupo: "preventivo" | "no_preventivo" };
