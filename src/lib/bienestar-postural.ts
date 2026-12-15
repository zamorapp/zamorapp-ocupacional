import type { TemaBienestar } from "./bienestar";

// Los tres primeros grupos corresponden a los números en la ilustración.
// Se editan y versionan con las mismas claves que el resto de Bienestar.
const aviso = {
  titulo: "Cuándo pedir ayuda",
  alarma: true,
  items: ["Si hay dolor que se repite, hormigueo o pérdida de fuerza, interrumpa la tarea de riesgo. Avise y solicite valoración en salud ocupacional."],
} as const;

function ficha(clave: string, puesto: string, titulo: string, palabras: string[], objetivo: string,
  pasos: [string, string][], ejemplo: string, fuente: string): TemaBienestar {
  return {
    clave: "postura-" + clave, boton: "Higiene postural · " + puesto, titulo, palabras,
    porque: [objetivo],
    grupos: [...pasos.map(([titulo, consejo]) => ({ titulo, items: [consejo] })), { ...aviso, items: [...aviso.items] }],
    nota: ejemplo, fuente,
  };
}

export const POSTURAS = [
  ficha("oficina", "Oficina", "Ajuste su escritorio para trabajar con comodidad",
    ["computadora", "computador", "pantalla", "silla", "laptop", "monitor", "teclado", "escritorio", "teletrabajo", "sentado", "administrativo", "ratón", "mouse"],
    "Acerque el trabajo a usted. Si se inclina para leer o estira el brazo para usar el ratón, revise la distribución antes de seguir.",
    [
      ["Pantalla al frente", "Coloque el borde superior a la altura de los ojos o algo más bajo. Aumente el tamaño de la letra hasta poder leer sin adelantar la cabeza."],
      ["Brazos relajados", "Acerque teclado y ratón. Deje los codos junto al cuerpo, los hombros sueltos y las muñecas alineadas con los antebrazos."],
      ["Espalda y pies apoyados", "Apoye la zona lumbar en el respaldo. Ajuste el asiento para apoyar ambos pies en el piso o en un reposapiés estable."],
    ],
    "Al terminar una llamada, cambie de posición. Si la tarea lo permite, levántese y camine unos pasos antes de volver a la pantalla.",
    "OSHA, Computer Workstations. HSE, Work routine and breaks y Upper limb disorders."),
  ficha("taller", "Taller", "Adapte el banco de trabajo a la tarea",
    ["banco de trabajo", "herramientas", "de pie", "mantenimiento", "mecánica", "ensamblaje", "muñeca", "industrial", "operario", "montaje", "reparación"],
    "La altura útil es donde trabajan sus manos. Una pieza alta sobre un banco bajo también puede obligarle a levantar los hombros.",
    [
      ["Altura de la pieza", "Use el codo como referencia. Para precisión, suba un poco la pieza y apoye los antebrazos. Para aplicar fuerza hacia abajo, baje el plano de trabajo."],
      ["Herramienta y agarre", "Elija un mango que le permita mantener recta la muñeca. Acerque las herramientas de uso frecuente para evitar alcances largos."],
      ["Espacio para moverse", "Deje sitio para los pies y cambie de apoyo. Cuando sea seguro, alterne tareas de pie con otras que pueda hacer sentado."],
    ],
    "Si para ver una pieza tiene que encorvarse, detenga la tarea. Pida un soporte estable y autorizado para elevarla antes de continuar.",
    "CCOHS, Working in a Standing Position y Hand Tool Ergonomics. HSE, Upper limb disorders."),
  ficha("almacen", "Almacén", "Organice el traslado antes de levantar una carga",
    ["cajas", "bultos", "cargas", "depósito", "levantamiento", "peso", "logística", "estantes", "carretilla", "despacho", "mercancía", "almacenista"],
    "Primero valore si puede evitar levantar la carga a mano. El tamaño, el agarre, el recorrido y la frecuencia importan tanto como el peso.",
    [
      ["Ruta y ayuda", "Despeje el camino y prepare dónde va a dejar la carga. Si es inestable, dificulta ver o cuesta sujetarla, use una ayuda adecuada o pida apoyo."],
      ["Carga cerca del cuerpo", "Si es seguro levantarla, acérquese, separe los pies y flexione un poco caderas y rodillas. Sujete bien con ambas manos y suba sin tirones."],
      ["Giro con los pies", "Para cambiar de dirección, dé pasos cortos y mantenga hombros y caderas orientados hacia el mismo lado. Apoye la carga antes de acomodarla."],
    ],
    "Si una caja queda por encima de sus hombros, solicite ayuda o un equipo de acceso adecuado. Proponga bajar los productos de uso frecuente.",
    "HSE, Good handling technique y Upper limb disorders. OSHA, Grocery Warehousing, Storage."),
  ficha("general", "Trabajo en general", "Cambie de postura a lo largo de la jornada",
    ["general", "jornada", "trabajos", "trabajador", "rotación", "de pie", "sentado", "posturas", "turno", "repetitivo", "movimiento", "prevención"],
    "La misma posición mantenida durante mucho tiempo puede causar fatiga. Organice el puesto para poder cambiar de posición y reducir los esfuerzos repetidos.",
    [
      ["Prepare el espacio", "Coloque de frente lo que utiliza a menudo, a una altura cómoda y al alcance de las manos. Deje sitio para acercarse sin torcer el tronco."],
      ["Cambie la tarea", "Alterne actividades que usen distintos músculos. Si pasa mucho tiempo de pie, cambie de apoyo o siéntese cuando sea posible."],
      ["Muévase en un lugar seguro", "Aproveche las transiciones entre tareas para caminar o mover suavemente hombros y manos. Hágalo lejos del tránsito y de equipos en marcha."],
    ],
    "Elija un cambio para hoy. Al finalizar el turno, anote la tarea que le causó molestias y coméntela con quien coordina su trabajo para ajustar el puesto.",
    "NIOSH, Ergonomics and Work-Related Musculoskeletal Disorders. CCOHS, Working in a Standing Position. HSE, Upper limb disorders."),
];
