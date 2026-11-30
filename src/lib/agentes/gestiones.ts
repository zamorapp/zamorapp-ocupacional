// Catálogo cerrado. Los enlaces solo se abren desde la sesión humana.
export const GESTIONES = {
  editar_ficha: { titulo: "Editar datos personales", ruta: "/pacientes", ambito: "paciente", permiso: "documentos" },
  traslado_empresa: { titulo: "Trasladar trabajador", ruta: "/pacientes", ambito: "traslado", permiso: "documentos" },
  consulta_borrador: { titulo: "Preparar consulta médica", ruta: "/atencion", ambito: "paciente", permiso: "documentos" },
  historia_borrador: { titulo: "Preparar antecedentes dictados", ruta: "/pacientes", ambito: "paciente", permiso: "documentos" },
  restricciones: { titulo: "Revisar restricciones y reubicación", ruta: "/atencion", ambito: "paciente", permiso: "documentos" },
  enfermeria: { titulo: "Preparar atención de enfermería", ruta: "/enfermeria", ambito: "paciente", permiso: "documentos" },
  paraclinicos: { titulo: "Preparar revisión de resultados", ruta: "/atencion/resultados-lote", ambito: "paciente", permiso: "documentos" },
  remision: { titulo: "Preparar remisión a prestador", ruta: "/atencion", ambito: "paciente", permiso: "documentos" },
  recepcion_parcial: { titulo: "Preparar recepción parcial de exámenes", ruta: "/atencion/resultados-pendientes", ambito: "paciente", permiso: "documentos" },
  referencia: { titulo: "Preparar referencia para revisión", ruta: "/atencion", ambito: "paciente", permiso: "documentos" },
  documentos_paciente: { titulo: "Preparar paquete de documentos al paciente", ruta: "/pacientes", ambito: "paciente", permiso: "documentos" },
  correo_individual: { titulo: "Preparar un correo con un documento", ruta: "/envios", ambito: "paciente", permiso: "documentos" },
  bienestar: { titulo: "Seleccionar hojas de bienestar y alimentación", ruta: "/atencion/hojas", ambito: "paciente", permiso: "documentos" },
  accidente: { titulo: "Preparar revisión de un accidente o incidente", ruta: "/accidentes", ambito: "empresa", permiso: "vigilancia" },
  investigacion: { titulo: "Preparar investigación y medidas correctivas", ruta: "/accidentes", ambito: "empresa", permiso: "vigilancia" },
  riesgo_puesto: { titulo: "Preparar evaluación de un puesto", ruta: "/riesgos", ambito: "empresa", permiso: "vigilancia" },
  ergonomia: { titulo: "Preparar evaluación ergonómica", ruta: "/ergonomia", ambito: "empresa", permiso: "vigilancia" },
  psicosocial: { titulo: "Preparar evaluación psicosocial colectiva", ruta: "/psicosocial", ambito: "empresa", permiso: "vigilancia" },
  inspeccion: { titulo: "Preparar revisión de cumplimiento", ruta: "/inspeccion", ambito: "empresa", permiso: "vigilancia" },
  proyecto: { titulo: "Preparar vigilancia de un contrato", ruta: "/empresas", ambito: "contrato", permiso: "vigilancia" },
  nomina: { titulo: "Revisar una propuesta de nómina", ruta: "/empresas", ambito: "empresa", permiso: "base" },
  solicitud_rrhh: { titulo: "Preparar respuesta a una solicitud de RR. HH.", ruta: "/solicitudes", ambito: "empresa", permiso: "base" },
  avisos_rrhh: { titulo: "Preparar aviso administrativo a RR. HH.", ruta: "/actividad-rrhh", ambito: "empresa", permiso: "base" },
  jornada: { titulo: "Preparar convocatoria o jornada", ruta: "/atencion/citas-lote", ambito: "empresa", permiso: "base" },
  prestador: { titulo: "Revisar directorio de prestadores", ruta: "/configuracion/prestadores", ambito: "empresa", permiso: "documentos" },
  facturacion: { titulo: "Preparar conciliación administrativa", ruta: "/facturacion", ambito: "empresa", permiso: "cobros" },
  configuracion: { titulo: "Proponer ajustes operativos de la organización", ruta: "/configuracion/organizacion", ambito: "org", permiso: "base" },
  equipos: { titulo: "Preparar revisión de un equipo", ruta: "/configuracion/equipos", ambito: "org", permiso: "base" },
  restauracion: { titulo: "Preparar revisión de respaldo o restauración", ruta: "/configuracion/respaldo", ambito: "org", permiso: "base" },
  sincronizacion: { titulo: "Preparar revisión de un conflicto de sincronización", ruta: "/conflictos", ambito: "org", permiso: "base" },
} as const;

export type GestionModulo = keyof typeof GESTIONES;

export function rutaGestion(operacion: GestionModulo, empresa: string | null, trabajador: string | null) {
  if (trabajador && ["editar_ficha", "traslado_empresa", "historia_borrador", "documentos_paciente"].includes(operacion)) {
    return "/pacientes/" + trabajador + (operacion === "editar_ficha" ? "/editar" : "");
  }
  if (empresa && operacion === "proyecto") return "/empresas/" + empresa + "/vigilancia-proyectos";
  if (empresa && operacion === "nomina") return "/empresas/" + empresa;
  return GESTIONES[operacion].ruta;
}
