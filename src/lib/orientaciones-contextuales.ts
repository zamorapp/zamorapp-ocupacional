import type { Referencia } from "./fuentes-prevencion";

// Los textos para la persona y los de la empresa tienen recorridos independientes.
// Un caso de mortalidad no puede definir ni una hoja ni frases para copiar.
type Base = {
  nombre: string;
  nombresCie: string[];
  revisar: string;
  fuentes: Referencia[];
};
type Hoja = {
  ficha: string;
  palabras: string;
  porque: string;
  inicio: string;
  casa: string;
  alarma: string;
};
export type Orientacion = Base & (
  | { publico: "soloMedico" }
  | (Hoja & (
      | { publico: "adulto"; empresa: string }
      | { publico: "neonatal" | "familia" }
    ))
);

const catalogo = {
  F100: {
    nombre: "Atención tras una intoxicación por alcohol", publico: "adulto",
    nombresCie: ["Trastornos mentales y del comportamiento debidos al uso del alcohol: intoxicación aguda",
      "Intoxicación aguda por alcohol", "Intoxicación alcohólica aguda", "Intoxicación etílica aguda"],
    revisar: "Valora ahora conciencia y respiración. Si hay sospecha de intoxicación grave, activa emergencias. Revisa también golpes y otras sustancias. Entrega pautas solo a una persona en condiciones de comprenderlas o a quien la asiste.",
    ficha: "salud-alcohol-agudo", palabras: "intoxicación alcohol etílica aguda acompañante",
    porque: "La respiración y el estado de alerta pueden empeorar aunque la persona haya dejado de beber. La atención inmediata tiene prioridad.",
    empresa: "Si se compromete la seguridad, interrumpir la tarea, activar el protocolo de asistencia y organizar un traslado seguro con acompañamiento.",
    inicio: "Suspenda la tarea de riesgo. No conduzca ni maneje equipos mientras esté afectado. Pida ayuda y cuente al equipo sanitario qué tomó y cuándo.",
    casa: "Quien acompaña debe permanecer al lado de la persona y vigilar su respiración. No le dé café, no use duchas frías ni provoque el vómito.",
    alarma: "Ante sospecha de intoxicación grave, dificultad para despertar, respiración lenta o irregular o convulsiones, llame a emergencias de inmediato. No espere a que aparezcan todos los signos.",
    fuentes: ["intoxicacion", "alcohol"],
  },
  H261: {
    nombre: "Visión después de una lesión ocular", publico: "adulto",
    nombresCie: ["Catarata traumática", "Catarata postraumática", "Catarata postraumática del ojo", "Catarata por traumatismo"],
    revisar: "Distingue una lesión reciente de una secuela estable. Comprueba cambios visuales, exposición, protección y seguimiento por oftalmología. Una lesión reciente o pérdida brusca de visión requiere atención inmediata.",
    ficha: "salud-vision-trauma", palabras: "catarata traumática postraumática lesión ocular vista ojo protección",
    porque: "Los cambios de visión tras una lesión pueden aparecer de inmediato o más adelante. El control permite valorar qué actividades son seguras.",
    empresa: "Revisar iluminación y protección frente a impactos o salpicaduras. Ajustar las tareas de precisión o riesgo según la valoración funcional.",
    inicio: "Use la protección ocular indicada para la tarea. Si no distingue obstáculos o distancias, suspenda la maniobra y pida apoyo. Evite conducir con visión alterada.",
    casa: "Mantenga el control con oftalmología y anote cambios de visión o deslumbramiento. No se frote ni presione un ojo lesionado.",
    alarma: "Acuda de inmediato a urgencias por un nuevo traumatismo, pérdida repentina de visión, dolor intenso o visión doble de aparición reciente.",
    fuentes: ["catarataTrauma", "ocular", "ojos"],
  },
  I80: {
    nombre: "Dolor o inflamación de una vena", publico: "adulto",
    nombresCie: ["Flebitis y tromboflebitis", "Flebitis", "Tromboflebitis", "Flebitis o tromboflebitis"],
    revisar: "Precisa el sitio y la evolución. Descarta afectación venosa profunda y señales de embolia antes de aconsejar ejercicio o compresión. La categoría I80 por sí sola no indica la profundidad.",
    ficha: "salud-valoracion-venosa", palabras: "flebitis tromboflebitis vena inflamación hinchazón",
    porque: "El dolor y la hinchazón pueden tener causas distintas. La evaluación determina qué vena está afectada y qué actividad conviene.",
    empresa: "Facilitar la valoración oportuna y ajustar desplazamientos o posturas prolongadas según las indicaciones funcionales vigentes.",
    inicio: "Si aparece hinchazón de un solo lado, dolor o calor en una extremidad, interrumpa la actividad y busque valoración urgente ese mismo día.",
    casa: "Anote cuándo empezó el cambio y cómo avanza. Consulte antes de iniciar ejercicio o usar medias de compresión y siga el plan que le indiquen.",
    alarma: "Ante falta de aire repentina, dolor de pecho, desmayo o tos con sangre, llame de inmediato a emergencias. No conduzca por su cuenta.",
    fuentes: ["vena", "trombosis", "flebitis"],
  },
  P508: {
    nombre: "Vigilancia del recién nacido", publico: "neonatal",
    nombresCie: ["Otras pérdidas de sangre fetal", "Otra pérdida de sangre fetal", "Otras pérdidas sanguíneas fetales"],
    revisar: "Verifica a quién corresponde el registro y si se trata de una pérdida actual o de un antecedente perinatal. Si es actual, prioriza atención neonatal inmediata. Confirma la etapa neonatal y el representante antes de orientar a la familia.",
    ficha: "salud-cuidado-neonatal", palabras: "recién nacido neonatal perinatal pérdida sangre fetal bebé",
    porque: "Esta hoja es para la familia después de la valoración neonatal. Una pérdida importante de sangre puede afectar al bebé rápidamente.",
    inicio: "Antes de salir del centro, confirme con neonatología qué se debe vigilar, el próximo control y a dónde acudir si hay cambios.",
    casa: "Observe el color, la respiración, la alimentación y la respuesta del bebé. Conserve las indicaciones y llévelas al control.",
    alarma: "Busque atención de emergencia si el bebé está muy pálido, respira rápido o con dificultad, no logra alimentarse, sangra o cuesta despertarlo. No espere al control.",
    fuentes: ["sangreNeonatal", "recienNacido"],
  },
  P835: {
    nombre: "Hidrocele en la infancia", publico: "familia",
    nombresCie: ["Hidrocele congénito", "Hidrocele congénito del recién nacido"],
    revisar: "Confirma el contexto pediátrico y el representante. Ante dolor o aumento brusco de volumen, descarta una urgencia escrotal antes de indicar vigilancia.",
    ficha: "salud-hidrocele-infantil", palabras: "hidrocele congénito infantil escroto hinchazón ingle",
    porque: "La hinchazón puede variar durante el día. El examen pediátrico permite decidir si corresponde observarla o consultar a un especialista.",
    inicio: "Comente al equipo de pediatría desde cuándo nota la hinchazón, si cambia de tamaño o si aparece un bulto en la ingle.",
    casa: "Observe los cambios sin apretar la zona. Mantenga el control indicado y consulte si la hinchazón aumenta o persiste.",
    alarma: "Acuda de inmediato a urgencias si aparece dolor súbito, inflamación rápida o un bulto duro y doloroso, en especial si hay vómitos o llanto inconsolable.",
    fuentes: ["hidroceleInfantil", "escroto"],
  },
  R69: {
    nombre: "Seguimiento de síntomas sin causa definida", publico: "adulto",
    nombresCie: ["Causas de morbilidad desconocidas y no especificadas", "Causa de morbilidad no especificada"],
    revisar: "Aclara el motivo, los signos actuales, las pruebas pendientes y el plazo para volver. Evita atribuir una enfermedad, incapacidad u origen laboral a este código.",
    ficha: "salud-seguimiento-sintomas", palabras: "morbilidad causa no especificada síntomas sin diagnóstico revisión",
    porque: "Aunque la causa aún no esté clara, puede acordar cómo vigilar los cambios y cuándo volver a consultar.",
    empresa: "Facilitar el control acordado y revisar con el servicio de salud las tareas en las que se indiquen ajustes temporales.",
    inicio: "Si una molestia afecta la seguridad de la tarea, deténgase y pida ayuda. Registre qué hacía cuando apareció y cuánto duró.",
    casa: "Anote los cambios, confirme cómo conocer los resultados pendientes y acuerde cuándo volver. Consulte antes si empeora o aparecen síntomas nuevos.",
    alarma: "Llame a emergencias si presenta dificultad para respirar, dolor intenso de pecho, confusión repentina o pérdida de conciencia.",
    fuentes: ["consultaSeguimiento", "urgencias"],
  },
  R95: {
    nombre: "Verificación del registro de mortalidad infantil", publico: "soloMedico",
    nombresCie: ["Síndrome de la muerte súbita infantil", "Síndrome de muerte súbita del lactante", "Síndrome de muerte súbita infantil", "Muerte súbita del lactante"],
    revisar: "Revisión exclusivamente médica. Este código corresponde a mortalidad infantil. Verifica la historia, la fuente y la codificación antes de continuar. No corresponde emitir pautas laborales ni una ficha de autocuidado. Si hay un lactante que no responde, activa emergencias de inmediato.",
    fuentes: ["muerteInfantil", "urgencias"],
  },
  Y535: {
    nombre: "Posible reacción a un medicamento", publico: "adulto",
    nombresCie: ["Efectos adversos de digestivos", "Efecto adverso de digestivos", "Efecto adverso de un medicamento digestivo"],
    revisar: "Identifica el producto, la dosis, la secuencia de síntomas y la gravedad. Comprueba la manifestación clínica asociada. El código de causa externa no basta para diagnosticar alergia, sobredosis ni enfermedad digestiva.",
    ficha: "salud-reaccion-medicamento", palabras: "reacciones adversas medicamentos digestivos efectos secundarios",
    porque: "Un cambio tras tomar un medicamento merece revisión. El envase y la hora de la toma ayudan a evaluar qué ocurrió.",
    empresa: "Facilitar la valoración y disponer de apoyo para interrumpir de forma segura una tarea si disminuye la capacidad de respuesta.",
    inicio: "Si nota mareo, somnolencia o visión borrosa, suspenda la tarea de riesgo y evite conducir. Pida apoyo para recibir atención.",
    casa: "Anote el producto, la dosis, la hora y los síntomas. Lleve los envases y consulte cuanto antes al profesional que lo indicó para decidir cómo proceder antes de la siguiente toma.",
    alarma: "Llame de inmediato a emergencias si se hinchan la lengua o la garganta, le cuesta respirar o pierde el conocimiento. No espere a la próxima consulta.",
    fuentes: ["reacciones", "alergia", "conduccionSegura"],
  },
  Z001: {
    nombre: "Control de salud infantil", publico: "familia",
    nombresCie: ["Control de salud de rutina del niño", "Control del niño sano", "Control de niño sano", "Control de salud infantil", "Control de la niña sana"],
    revisar: "Verifica la edad, el representante y el motivo de control. Individualiza crecimiento, desarrollo, seguridad y vacunación según la edad y el programa local. No deduzcas aptitud deportiva o laboral.",
    ficha: "salud-control-infantil", palabras: "control niño niña sano pediatría crecimiento desarrollo vacunas infancia",
    porque: "El control permite revisar el crecimiento, el desarrollo y las dudas de la familia antes de que aparezcan dificultades.",
    inicio: "Lleve el registro de vacunas y controles. Comente los cambios de alimentación, sueño, aprendizaje y actividad que haya observado.",
    casa: "Acuerde medidas de seguridad y rutinas apropiadas para la edad. Anote las vacunas pendientes y la próxima revisión. Avise si el niño pierde habilidades que ya tenía.",
    alarma: "Busque atención de emergencia ante dificultad para respirar, color azulado de los labios, convulsiones o dificultad para despertar al niño.",
    fuentes: ["controlInfantil", "urgencias"],
  },
  Z032: {
    nombre: "Apoyo durante una valoración de salud mental", publico: "adulto",
    nombresCie: ["Observación por sospecha de trastorno mental y del comportamiento", "Observación por sospecha de trastorno mental o del comportamiento"],
    revisar: "Verifica el propósito de la observación, la seguridad actual y el seguimiento. No asumas un trastorno confirmado. Ante peligro inmediato, prioriza la asistencia de emergencia y el acompañamiento.",
    ficha: "salud-observacion-apoyo", palabras: "observación salud mental comportamiento valoración apoyo acompañamiento",
    porque: "Una valoración permite hablar de lo que está ocurriendo y acordar apoyo sin dar por confirmado un diagnóstico.",
    empresa: "Facilitar un canal confidencial para solicitar apoyo y acordar con el servicio de salud los ajustes funcionales y su revisión.",
    inicio: "Si le resulta difícil realizar una tarea con seguridad, póngase a resguardo y pida apoyo. Puede hablar en privado con el servicio de salud.",
    casa: "Identifique a una persona de confianza y acuerde a quién llamar si empeora. Anote cambios en el sueño, el ánimo y las actividades para comentarlos en el control.",
    alarma: "Si existe peligro inmediato de hacerse daño o dañar a alguien, pida ayuda de emergencia ahora. Busque compañía y manténgase en un lugar seguro.",
    fuentes: ["mental", "crisis"],
  },
  Z302: {
    nombre: "Decisiones sobre anticoncepción permanente", publico: "adulto",
    nombresCie: ["Esterilización", "Esterilización anticonceptiva", "Consulta de esterilización"],
    revisar: "Confirma si es una consulta previa o un control posterior. Verifica libre decisión, información sobre alternativas, procedimiento y plan de seguimiento. No infieras técnica, sexo, eficacia inmediata ni intervención realizada.",
    ficha: "salud-decision-anticonceptiva", palabras: "anticoncepción permanente esterilización planificación orientación",
    porque: "Es una decisión personal que se plantea como permanente. Puede pedir tiempo y comparar opciones reversibles antes de decidir.",
    empresa: "Facilitar los controles y aplicar solo los ajustes de actividad que indique el servicio de salud, con revisión en el plazo acordado.",
    inicio: "Pregunte qué actividades puede hacer y cuándo puede retomar esfuerzos si hubo una intervención. Comparta en el trabajo solo los ajustes necesarios.",
    casa: "Confirme con su equipo cuándo el método es eficaz y si necesita protección adicional o pruebas de control. La anticoncepción permanente no protege frente a infecciones de transmisión sexual.",
    alarma: "Si hubo un procedimiento, consulte de urgencia ante dolor intenso o creciente, fiebre, sangrado abundante o salida de pus por la herida.",
    fuentes: ["eleccionLibre", "anticoncepcion", "controlPosquirurgico"],
  },
  Z582: {
    nombre: "Agua segura tras una posible exposición", publico: "adulto",
    nombresCie: ["Exposición al agua contaminada", "Exposición a agua contaminada", "Exposición a aguas contaminadas"],
    revisar: "Comprueba la fuente, el uso del agua, el posible contaminante y los síntomas. Verifica el aviso sanitario vigente. Determina por separado si la fuente está en el trabajo. No atribuyas infección ni origen laboral por el código.",
    ficha: "salud-agua-segura", palabras: "agua contaminada potable exposición ambiental biológica química",
    porque: "Las precauciones cambian según el contaminante. Hervir el agua puede matar microbios, pero no elimina sustancias químicas peligrosas.",
    empresa: "Si se identifica una fuente insegura en el centro, señalizarla, controlar su uso y ofrecer agua segura hasta que se verifique su calidad.",
    inicio: "Si sospecha que una fuente es insegura, deje de utilizarla y repórtela. Averigüe qué usos se permiten antes de volver a emplearla.",
    casa: "Use agua de una fuente segura para beber, preparar alimentos, hacer hielo y cepillarse los dientes. Si el aviso prohíbe todo uso, evite también el contacto con la piel.",
    alarma: "Ante posible ingestión de sustancias tóxicas, confusión, desmayo o ausencia de orina, solicite atención de emergencia. Informe de la fuente y el momento de exposición.",
    fuentes: ["aguaSegura", "aguaQuimica", "perdidaLiquidos", "toxicos"],
  },
  Z711: {
    nombre: "Preguntas sobre la salud y próximos pasos", publico: "adulto",
    nombresCie: ["Persona que teme estar enferma, a quien no se hace diagnóstico", "Persona que teme estar enferma y a quien no se hace diagnóstico", "Temor a estar enfermo sin diagnóstico"],
    revisar: "Escucha la preocupación, aclara el alcance de lo evaluado y acuerda motivos para consultar de nuevo. No atribuyas un trastorno de ansiedad ni descartes síntomas nuevos por este código.",
    ficha: "salud-dudas-seguimiento", palabras: "temor preocupación salud dudas preguntas sin diagnóstico",
    porque: "Puede salir de la consulta con un plan claro aunque no se haya identificado una enfermedad. Sus preguntas son parte de ese plan.",
    empresa: "Mantener disponible la consulta confidencial de salud y facilitar el control acordado cuando corresponda.",
    inicio: "Si su duda se relaciona con una tarea, anote qué ocurrió y coméntelo con el servicio de salud. Pida que le expliquen las medidas de prevención aplicables.",
    casa: "Revise qué se evaluó, qué queda pendiente y cuándo volver. Consulte si aparecen cambios, persisten las molestias o la preocupación interfiere en su vida diaria.",
    alarma: "No atribuya un cambio grave a una preocupación previa. Busque ayuda de emergencia ante dolor de pecho, falta de aire importante o pérdida de conciencia.",
    fuentes: ["conversacion", "consultaSeguimiento", "urgencias"],
  },
} satisfies Record<string, Orientacion>;

export type CodigoOrientacion = keyof typeof catalogo;
export const ORIENTACIONES: Record<CodigoOrientacion, Orientacion> = catalogo;
export const CODIGOS_ORIENTACION = Object.keys(catalogo) as CodigoOrientacion[];

export const normalizarNombre = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[-_.,:;()\/·]+/g, " ").replace(/\s+/g, " ").trim();

const porNombre = new Map(CODIGOS_ORIENTACION.flatMap(k =>
  ORIENTACIONES[k].nombresCie.map(n => [normalizarNombre(n), k] as const)));

// Solo títulos completos, no fragmentos de una nota. «Sospecha» en el nombre
// oficial de Z03.2 describe el motivo de observación, no un trastorno confirmado.
export function identificarOrientacion(codigo: string, nombre: string) {
  const descrito = porNombre.get(normalizarNombre(nombre));
  const indicado = Object.hasOwn(ORIENTACIONES, codigo) ? codigo as CodigoOrientacion : undefined;
  if (indicado && (!nombre || indicado === descrito)) return indicado;
  if (!codigo && descrito) return descrito;
  return indicado || descrito ? "discordante" : undefined;
}

export function compatibleConEdad(p: Orientacion, edad?: number | null) {
  if (edad == null || !Number.isInteger(edad) || edad < 0) return false;
  if (p.publico === "adulto") return edad >= 18;
  if (p.publico === "familia") return edad < 18;
  // La edad en años no prueba que se trate de un recién nacido.
  return p.publico === "neonatal" && edad === 0;
}
