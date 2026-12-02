import "server-only";
import { cache } from "react";
import { ahora, hoyCaracas } from "@/lib/fecha";
import type { DatosDocumento } from "@/lib/documentos";
import type { DatosConsulta } from "@/lib/consultas-tipos";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

type Carga = {
  consulta: {
    id: string; fecha: string; revision: number; hora_inicio: string; hora_cierre: string;
    empresa_id: string; medico_id: string; tipo: DatosConsulta["tipo"]; motivo_id: string | null;
    motivo_texto: string | null; enfermedad_actual: string | null; conclusiones: string | null; indicaciones: string | null;
    tratamiento: DatosConsulta["tratamiento"] | null; interconsultas: DatosConsulta["interconsultas"] | null;
  };
  trabajador: { id: string; nombres: string; apellidos: string; cedula: string; sexo: string | null; fecha_nacimiento: string | null };
  empresa: DatosDocumento["empresa"];
  org: DatosDocumento["org"];
  medico: DatosDocumento["medicoDatos"];
  motivo: DatosDocumento["motivo"];
  aptitud: { clasificacion: DatosConsulta["aptitud"]["clasificacion"]; observacion: string | null; limitaciones: string[] | null; vigente_hasta: string | null } | null;
};

export const obtenerDocumentoColaborador = cache(async (id: string): Promise<DatosDocumento | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [supabase, sesion] = await Promise.all([crearClienteServidor(), obtenerSesion()]);
  if (sesion.demo) return null;
  const { data } = await supabase.rpc("cargar_documento_colaborador", { p_consulta: id });
  const r = data as Carga | null;
  if (!r?.consulta || !r.empresa || !r.org || !r.trabajador) return null;
  const { consulta: c, trabajador: t } = r;
  const medico = r.medico?.nombre_completo ?? null;
  const nombre = `${t.nombres} ${t.apellidos}`;
  const edad = t.fecha_nacimiento ? Math.floor((ahora() - Date.parse(t.fecha_nacimiento)) / (365.25 * 864e5)) : null;
  return {
    medico, medicoId: c.medico_id, firmadaEnSame: null, nueva: false, registrada: hoyCaracas(c.hora_inicio),
    trabajador: { id: t.id, nombre, nombres: t.nombres, apellidos: t.apellidos, cedula: t.cedula, sexo: t.sexo,
      nacimiento: t.fecha_nacimiento, edad, empresa: r.empresa.razon_social, empresaId: c.empresa_id, cargo: "", riesgos: {} },
    datos: {
      id: c.id, estado: "firmada", revision: c.revision, fecha: c.fecha, tipo: c.tipo, motivoId: c.motivo_id,
      motivoTexto: c.motivo_texto ?? "", especialidad: "", enfermedadActual: c.enfermedad_actual ?? "",
      antecedentes: [], habitos: [], signos: {}, examenFuncional: [], examenFisico: [], paraclinicos: [], diagnosticos: [],
      aptitud: { clasificacion: r.aptitud?.clasificacion ?? "", observacion: r.aptitud?.observacion ?? "",
        limitaciones: r.aptitud?.limitaciones ?? [], vigenteHasta: r.aptitud?.vigente_hasta ?? "" },
      tratamiento: c.tratamiento ?? [], indicaciones: c.indicaciones ?? "", interconsultas: c.interconsultas ?? [],
      conclusiones: c.conclusiones ?? "", recomendacionesEmpresa: "", recomendacionesTrabajador: "",
      reposo: { activo: false, causa: "", ente: "", desde: c.fecha, hasta: c.fecha, cie10: "", medicoExterno: "", centroIvss: "", validadoIvss: false },
      reubicacion: { activa: false, tipo: "temporal", puestoActual: "", puestoPropuesto: "", desde: c.fecha, hasta: "", motivo: "", restricciones: "", resultado: "" },
      informeLibre: { titulo: "", dirigidoA: "", cuerpo: "" }, observacionPrivada: "", autorizaPaciente: false,
      sano: false, potencialDiscapacidad: false, discapacidadNota: "",
    },
    org: r.org, medicoDatos: r.medico, motivo: r.motivo, empresa: r.empresa, dependencia: null,
    extra: { fecha_nacimiento: t.fecha_nacimiento, fecha_ingreso: null, fecha_ingreso_cargo: null, turno: null, numero_historia: 0, ficha: null, tipo_contrato: null, tipo: null },
    impreso: { por: sesion.nombre, revision: c.revision, el: new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas" }).format(new Date(ahora())) },
    hora: c.hora_inicio, cierre: c.hora_cierre, sin: [], copia: false, firmaEnlace: null,
  };
});
