import type { TemaManual } from "@/lib/manual";
import novedadesEnfermeria from "@/lib/novedades/2026-12-14-menu-enfermeria.json";

// El tema general de Enfermería también explica cómo invitar al personal y cómo
// organizar el servicio. En este perfil solo viaja al navegador la guía de trabajo.
export const MANUAL_ENFERMERIA: TemaManual[] = [
  {
    id: "enfermeria",
    titulo: "Registrar una atención de enfermería",
    para: "servicio",
    resumen: "Abre «Enfermería» y comprueba la empresa y el día de la atención.",
    pasos: [
      "En «Nueva atención», elige la actividad. Puedes registrar signos, tratamientos, procedimientos, curas, primeros auxilios, orientaciones e inspecciones.",
      "Busca al trabajador por cédula o nombre y confirma su identidad. Para una inspección del lugar de trabajo, escribe el área y los hallazgos sin elegir trabajador.",
      "Selecciona o escribe el motivo, anota los signos y registra lo realizado. Marca «Referir al médico» cuando corresponda.",
      "Pulsa «Guardar atención». Revisa la lista del día. Para corregir una atención tuya, toca el lápiz «Corregir».",
    ],
    consejos: ["Si registras una atención de un día anterior, elige la fecha en que la realizaste."],
  },
  {
    id: "pacientes",
    titulo: "Buscar a un trabajador y revisar su historia",
    para: "servicio",
    resumen: "Puedes consultar la historia de los trabajadores de la empresa que tienes asignada.",
    pasos: [
      "Toca la lupa o pulsa Ctrl+K. Busca por nombre o cédula y abre la ficha del trabajador.",
      "En «Enfermería», al seleccionar al trabajador, verás sus últimas consultas. Pulsa «Leer» para revisar los registros del médico.",
      "En la pestaña «Enfermería» de la historia puedes consultar la evolución registrada.",
    ],
  },
  {
    id: "atencion",
    titulo: "Anotar una evolución y cumplir una orden",
    para: "servicio",
    resumen: "Los registros del médico se abren en modo de lectura. La evolución de enfermería queda vinculada a la consulta que elijas.",
    pasos: [
      "En «Enfermería» selecciona al trabajador y marca la consulta correspondiente. Elige «Evolución», escribe tu nota y guárdala.",
      "También puedes abrir la consulta y pulsar «Escribir evolución de enfermería».",
      "En «Órdenes del médico por cumplir», revisa la indicación. Una vez aplicada, toca «Cumplida».",
    ],
  },
  {
    id: "reportes",
    titulo: "Control de tensión y reportes de enfermería",
    para: "servicio",
    resumen: "Abre «Reportes de enfermería» para revisar tus actividades del día, la semana o el mes.",
    pasos: [
      "Para imprimir el registro diario, selecciona la fecha y pulsa «Imprimir el día».",
      "Abre «Control de tensión» y elige el período. Busca un trabajador para revisar su control personal. También puedes imprimir «Hoja de tensión en blanco».",
      "En «Morbilidad de enfermería» consulta los motivos registrados durante el período elegido.",
    ],
    claves: "tension arterial presion signos morbilidad actividades",
  },
  {
    id: "accidentes",
    titulo: "Accidentes e investigaciones",
    para: "servicio",
    resumen: "Abre «Accidentes» para revisar el caso del trabajador.",
    pasos: [
      "Confirma que el evento y la empresa correspondan al trabajador.",
      "Puedes completar y corregir las investigaciones que tú elaboraste. Las investigaciones del médico se consultan en modo de lectura.",
    ],
  },
  {
    id: "ingreso",
    titulo: "Entrar, instalar la aplicación y activar avisos",
    para: "servicio",
    resumen: "Entra con tu cuenta personal. Revisa los avisos en la campana.",
    pasos: [
      "En Android, abre zamorApp en Chrome y pulsa el icono de instalación junto a la lupa. En iPhone, abre Safari y elige «Compartir» y «Agregar a Inicio».",
      "Para recibir avisos en este equipo, abre tu perfil en «Mi cuenta». Pulsa «Activar avisos» y permite las notificaciones. Puedes enviar un aviso de prueba desde ahí.",
      "Si olvidaste tu contraseña, solicita el enlace desde el navegador donde lo abrirás. Usa el correo más reciente y abre el enlace una sola vez en ese mismo navegador.",
      "Al terminar en un equipo compartido, cierra tu sesión.",
    ],
  },
];

export const NOVEDADES_ENFERMERIA = [novedadesEnfermeria];
