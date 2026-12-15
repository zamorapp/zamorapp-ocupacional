import type { TemaManual } from "@/lib/manual";
import type { Sesion } from "@/lib/sesion";
import { puedePortal } from "@/lib/permisos-portal";

export function manualPortal(sesion: Pick<Sesion, "rol" | "permisos">): TemaManual[] {
  const rrhh = sesion.rol === "gerente_empresa";
  const relacion = (rrhh || sesion.rol === "auditor") && puedePortal(sesion, "relacion");
  const citas = rrhh && puedePortal(sesion, "citas");
  const descargas = puedePortal(sesion, "descargas");
  const nomina = rrhh && puedePortal(sesion, "nomina");

  return [
    {
      id: "portal",
      titulo: "Portal de empresas",
      para: "empresa",
      resumen: "En Inicio puedes consultar la actividad de tu empresa y las próximas citas.",
      pasos: [
        "Selecciona la empresa y verifica el día de la cita. En la campana encontrarás los avisos de tu cuenta.",
        ...(citas ? [
          "En «Solicitar cita» busca al trabajador, elige el tipo de evaluación y selecciona una fecha y hora disponibles. Puedes agregar varios trabajadores y revisar la orden de evaluación antes de imprimirla.",
          "Si el servicio médico propone otra hora, pulsa «Aceptar» para confirmarla o «Pedir otra» para sugerir otra fecha y hora.",
        ] : []),
        "Abre «Evaluaciones firmadas» y consulta el historial de constancias de aptitud por nombre, apellido o período.",
        ...(descargas ? ["Pulsa «Descargar constancia» cuando esté disponible. Si sigue pendiente, contacta al servicio médico."] : []),
        ...(relacion ? ["En «Órdenes y relación de atendidos», elige el período para consultar las órdenes y las evaluaciones realizadas. Puedes imprimir la relación o descargarla en Excel."] : []),
      ],
    },
    {
      id: "pacientes",
      titulo: "Trabajadores",
      para: "empresa",
      resumen: "Consulta la nómina de tu empresa y la aptitud vigente.",
      pasos: [
        "En «Trabajadores», busca a la persona por nombre o cédula y abre su ficha.",
        ...(nomina ? [
          "Para actualizar la nómina, elige tu empresa y pulsa «Crear enlace». Úsalo solo con otra cuenta de RR. HH. autorizada en esa empresa.",
          "Marca «Sigue» o «Ya no está», agrega las personas que falten y pulsa «Enviar». El servicio médico revisará los cambios.",
        ] : []),
      ],
    },
    {
      id: "solicitudes",
      titulo: "Solicitudes y documentos",
      para: "empresa",
      resumen: "En el portal, busca «Solicitudes al servicio médico».",
      pasos: [
        ...(rrhh ? ["Pulsa «Nueva solicitud» para pedir una copia, un informe o una constancia."] : []),
        "Revisa el estado y la respuesta de cada solicitud.",
        ...(descargas ? ["Si hay un archivo disponible, pulsa «Descargar documento»."] : []),
      ],
    },
    {
      id: "accidentes",
      titulo: "Accidentes e incidentes",
      para: "empresa",
      resumen: "Abre «Accidentes» para consultar los eventos de tu empresa.",
      pasos: [
        ...(rrhh ? ["Pulsa «Reportar evento». Indica trabajador, fecha, hora, lugar y qué ocurrió. El servicio médico recibirá el aviso."] : []),
        "Selecciona el evento para revisar su estado.",
      ],
    },
    {
      id: "ingreso",
      titulo: "Tu cuenta y el acceso en el celular",
      para: "empresa",
      resumen: "Usa tu cuenta personal y cierra la sesión cuando termines en un equipo compartido.",
      pasos: [
        "En Android, abre zamorApp en Chrome y elige «Instalar». En iPhone, abre Safari y pulsa «Compartir» y «Agregar a Inicio».",
        ...(rrhh ? ["En el portal, pulsa «Recibir avisos en este equipo» para activar los avisos en el celular."] : []),
        "Si olvidaste la contraseña, pide un enlace y abre el correo más reciente en el mismo navegador donde lo solicitaste.",
      ],
    },
  ];
}
