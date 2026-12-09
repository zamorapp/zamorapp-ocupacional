// Contenido de la hoja de recomendaciones de bienestar que el médico entrega al trabajador: pausas activas (rutina
// por zona del cuerpo y frecuencia), cuidados ocupacionales (lumbalgia, cuello, várices, hernias) y salud mental
// (higiene mental, estrés, sobrecarga, acoso, inteligencia emocional, meditación, gerentes). Cada tema lleva su fuente. Antes de imprimir, el médico puede tocar cualquier texto y cambiarlo.
import { TEMAS_OSTEOMUSCULARES } from "./bienestar-osteomuscular";

export type EjercicioPausa = { figura: string; hacer: string; dosis: string };
export type ZonaPausa = { zona: string; ejercicios: EjercicioPausa[] };

export const PAUSAS = {
  intro: "Pausas cortas de movimiento para prevenir dolores, fatiga visual y cansancio. De pie o sentado, sin equipo.",
  frecuencia: [
    { cifra: "Cada 2 h", texto: "pausa de 5 a 10 min (3 a 4 por jornada)" },
    { cifra: "Cada hora", texto: "micro-pausa de 30 a 60 s en tareas repetitivas" },
    { cifra: "20-20-20", texto: "en pantallas: cada 20 min, mirar a 6 m por 20 s" },
  ],
  // Textos cortos (una línea con letra de 9 pt): la rutina completa tiene que caber en una carta
  zonas: [
    { zona: "Cuello", ejercicios: [
      { figura: "oreja-hombro", hacer: "Oreja al hombro, sin subirlo", dosis: "10 s c/lado" },
      { figura: "menton-pecho", hacer: "Mentón al pecho y volver despacio", dosis: "5 veces" },
      { figura: "mirar-hombro", hacer: "Girar y mirar sobre cada hombro", dosis: "5 c/lado" },
    ] },
    { zona: "Hombros", ejercicios: [
      { figura: "subir-hombros", hacer: "Subir los hombros y soltarlos", dosis: "10 veces" },
      { figura: "circulos-hombros", hacer: "Círculos de hombros hacia atrás", dosis: "10 veces" },
      { figura: "brazo-cruzado", hacer: "Brazo cruzado sobre el pecho", dosis: "15 s c/lado" },
    ] },
    { zona: "Brazos y muñecas", ejercicios: [
      { figura: "palma-arriba", hacer: "Palma arriba: bajar los dedos", dosis: "15 s c/lado" },
      { figura: "palma-abajo", hacer: "Palma abajo: bajar el dorso", dosis: "15 s c/lado" },
      { figura: "circulos-munecas", hacer: "Círculos lentos de muñecas", dosis: "10 veces" },
    ] },
    { zona: "Manos y dedos", ejercicios: [
      { figura: "abrir-cerrar", hacer: "Abrir la mano y cerrar el puño suave", dosis: "10 veces" },
      { figura: "pulgar-dedos", hacer: "Pulgar a la punta de cada dedo", dosis: "3 rondas" },
      { figura: "sacudir-manos", hacer: "Sacudir las manos sueltas", dosis: "10 s" },
    ] },
    { zona: "Espalda alta y pecho", ejercicios: [
      { figura: "abrir-pecho", hacer: "Manos atrás entrelazadas: abrir el pecho", dosis: "15 s" },
      { figura: "redondear-espalda", hacer: "Manos al frente: redondear la espalda", dosis: "15 s" },
      { figura: "juntar-omoplatos", hacer: "Juntar los omóplatos, codos atrás", dosis: "10 veces" },
    ] },
    { zona: "Cintura y espalda baja", ejercicios: [
      { figura: "inclinarse-atras", hacer: "Manos en la cintura: inclinarse atrás", dosis: "5 veces" },
      { figura: "inclinarse-lado", hacer: "Brazo arriba: inclinarse al otro lado", dosis: "10 s c/lado" },
      { figura: "girar-tronco", hacer: "Sentado: girar el tronco", dosis: "10 s c/lado" },
    ] },
    { zona: "Piernas", ejercicios: [
      { figura: "puntas-pie", hacer: "Puntas de pie, apoyado en una silla", dosis: "15 veces" },
      { figura: "talon-nalga", hacer: "Talón a la nalga, apoyado", dosis: "15 s c/pierna" },
      { figura: "estirar-pierna", hacer: "Sentado: estirar la pierna, punta arriba", dosis: "15 s c/pierna" },
    ] },
    { zona: "Ojos", ejercicios: [
      { figura: "mirar-lejos", hacer: "Mirar un punto lejano", dosis: "20 s" },
      { figura: "parpadear", hacer: "Parpadear despacio", dosis: "10 veces" },
      { figura: "mirar-lados", hacer: "Mirar arriba, abajo y a los lados", dosis: "5 c/lado" },
    ] },
  ] as ZonaPausa[],
  // Teoría breve: por qué sirven (pedido de Cesar, 12-nov: sumar contenido teórico, no quitar)
  porque: [
    "Pasar horas en la misma postura, sentado o de pie, cansa los músculos, endurece las articulaciones y frena la circulación de las piernas.",
    "Los dolores de espalda, cuello, hombros y manos son las molestias de origen laboral más frecuentes; moverse a menudo es la forma más sencilla de prevenirlos.",
    "Romper el tiempo sentado con movimiento, aunque sea corto, mejora la circulación, el azúcar en la sangre y el ánimo.",
    "Fijar la vista en una pantalla reduce el parpadeo y seca los ojos: mirar lejos y parpadear los descansa.",
  ],
  reglas: [
    "Lento, sin rebotes ni dolor; respire normal y termine con 3 respiraciones profundas.",
    "Si un ejercicio duele, no lo haga y avise al servicio médico. Con lesión, hernia o cirugía reciente, solo los que indique el médico.",
  ],
  fuente:
    "OMS, Directrices sobre actividad física y comportamientos sedentarios (2020). EU-OSHA, Trastornos musculoesqueléticos relacionados con el trabajo: prevalencia, costes y demografía en la UE (2019). Centro Canadiense de Salud y Seguridad Ocupacional (CCOHS), Office Ergonomics: Stretching (2023). Academia Americana de Oftalmología, regla 20-20-20 (2024).",
};

// Días de la semana para marcar cada pausa hecha (4 por jornada)
export const REGISTRO_PAUSAS = { dias: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"], pausas: 4 };

// Ejercicios de equilibrio (rehabilitación vestibular) con figura: «equilibrio» tiene su propio diseño, como las pausas.
// Cada ejercicio nombra su dibujo (imprimir/figuras.tsx). Las claves de ?c= empiezan con «equilibrio-».
export type EjercicioEquilibrio = { figura: string; titulo: string; pasos: string[]; dosis: string[]; nivel: "Fácil" | "Medio" };
export const EQUILIBRIO = {
  intro: "Rutina para hacer en casa. Lento, con un apoyo firme cerca y sin prisa: el mareo leve mientras los hace es parte del entrenamiento.",
  frecuencia: [
    { cifra: "3 × día", texto: "mañana, tarde y noche" },
    { cifra: "5–10 min", texto: "cada sesión, todos los días" },
    { cifra: "15 min", texto: "si el mareo dura más, hágalos más suave" },
  ],
  ejercicios: [
    { figura: "cabeza-no", titulo: "Cabeza «no» con la mirada fija", pasos: ["Sentado, mire una letra pegada en la pared a un brazo de distancia.", "Gire la cabeza a los lados sin dejar de verla nítida."], dosis: ["1 minuto", "Luego de pie"], nivel: "Fácil" },
    { figura: "cabeza-si", titulo: "Cabeza «sí» con la mirada fija", pasos: ["Igual que el anterior, mirando la misma letra.", "Mueva la cabeza arriba y abajo sin perderla de vista."], dosis: ["1 minuto", "Más rápido poco a poco"], nivel: "Fácil" },
    { figura: "ojos-ab", titulo: "Ojos de un punto a otro", pasos: ["Dos letras a la altura de los ojos, separadas un palmo.", "Pase la vista de A a B solo con los ojos; luego ojos y cabeza juntos."], dosis: ["10 veces cada forma"], nivel: "Fácil" },
    { figura: "pies-juntos", titulo: "De pie, pies juntos, junto a la pared", pasos: ["Párese con la pared o una mesa al alcance de la mano.", "Pies juntos, quieto. Cuando sea fácil, cierre los ojos."], dosis: ["30 segundos", "3 veces"], nivel: "Medio" },
    { figura: "caminar-girando", titulo: "Caminar girando la cabeza", pasos: ["Camine en línea recta por un pasillo con buena luz.", "Gire la cabeza a un lado y al otro cada 3 pasos, con alguien al lado al principio."], dosis: ["2 a 3 minutos"], nivel: "Medio" },
    { figura: "sentarse-pararse", titulo: "Sentarse y pararse sin manos", pasos: ["Silla firme contra la pared. Párese sin apoyar las manos.", "Quédese de pie 3 segundos y siéntese despacio."], dosis: ["5 veces"], nivel: "Medio" },
  ] as EjercicioEquilibrio[],
  levantarse: [
    "Al despertar, quédese acostado 1 minuto y gire de lado.",
    "Siéntese en el borde, pies en el piso, y espere 30 segundos.",
    "Párese apoyado en algo firme y espere unos segundos antes de caminar.",
  ],
  desmayo: "De pie: cruce las piernas apretando los muslos y apriete los puños. Mejor aún: acuéstese con las piernas en alto.",
  trabajo: [
    "Nada de escaleras, andamios, techos ni bordes sin baranda.",
    "No manejar ni operar máquinas hasta que el médico lo autorice.",
    "Pisos secos, ordenados y con buena luz; evite giros bruscos de cabeza.",
    "Si aparece el mareo: deténgase, siéntese o agárrese y avise.",
  ],
  alarma: [
    "Dolor de cabeza o de cuello muy fuerte.",
    "Visión doble o dificultad para hablar o tragar.",
    "Debilidad o adormecimiento de un lado.",
    "No puede pararse ni caminar.",
    "Pierde la audición de golpe.",
    "Se cae y se golpea la cabeza.",
  ],
  fuente:
    "Hall CD y cols., Guía APTA de rehabilitación vestibular, J Neurol Phys Ther 2022;46:118. Brignole M y cols., Guía ESC 2018 de síncope, Eur Heart J 2018;39:1883. Edlow JA y cols., GRACE-3, Acad Emerg Med 2023;30:442.",
};

// Ejercicio ilustrado de un tema (figura en imprimir/figuras.tsx) y comparación «así sí / así no»
export type EjercicioTema = { figura: string; titulo: string; pasos: string[]; dosis: string[] };
export type ComparaTema = { figura: string; bien: boolean; texto: string };
// porque: la teoría («qué le pasa y por qué»); comparar y ejercicios: la práctica ilustrada; nota: aviso bajo los ejercicios.
// Los grupos de siempre conservan su número (claves «<clave>-<n>» de ?c= y de la versión del servicio): lo nuevo va aparte
export type TemaBienestar = {
  clave: string; boton: string; titulo: string;
  palabras?: string[];
  porque?: string[];
  grupos: { titulo?: string; alarma?: true; items: string[] }[];
  comparar?: ComparaTema[];
  ejercicios?: EjercicioTema[];
  nota?: string;
  // Título de la sección de práctica (por omisión «Ejercicios · hágalos a diario»)
  practica?: string;
  fuente: string;
};

// Temas que el médico agrega con un botón. «pausas» tiene su propio diseño (rutina por zona y registro)
export const TEMAS: TemaBienestar[] = [
  {
    clave: "lumbalgia",
    boton: "Lumbalgia no traumática",
    titulo: "Lumbalgia sin golpe reciente: cuidar la espalda baja en el trabajo",
    porque: [
      "Casi todos los dolores de la espalda baja vienen de músculos, ligamentos y articulaciones cansados o sobrecargados, no de una lesión grave. La mayoría mejora en 2 a 6 semanas.",
      "Moverse acelera la recuperación: el músculo activo recibe más sangre y se relaja. El reposo en cama lo debilita y el dolor dura más.",
      "En el trabajo lo provocan levantar o girar con peso, las posturas sostenidas (agachado, sentado o de pie muchas horas) y la vibración de vehículos y máquinas.",
      "La faja no previene el dolor de espalda. Lo que protege es la buena técnica, las ayudas mecánicas y unos músculos fuertes.",
    ],
    grupos: [
      {
        items: [
          "Mantenerse activo: el reposo en cama prolongado retrasa la mejoría.",
          "Al levantar una carga: pies separados, rodillas dobladas, espalda recta y la carga pegada al cuerpo; para girar, mover los pies, nunca torcer el tronco con peso.",
          "Empujar es mejor que halar; usar carretilla, transpaleta o pedir ayuda para lo pesado.",
          "Sentado: espalda apoyada con soporte en la cintura, pies en el piso y levantarse cada hora.",
          "De pie mucho tiempo: apoyar un pie en un escalón o barra baja y alternar.",
          "Al manejar: asiento cerca del volante y parar a caminar cada 2 horas.",
          "Fortalecer abdomen y espalda con los ejercicios que le indiquen, y caminar a diario.",
          "Bajar de peso si hay sobrepeso: descarga la columna.",
          "Urgencia: dolor con pérdida de fuerza en las piernas, adormecimiento entre las piernas o problemas para orinar o defecar.",
        ],
      },
    ],
    comparar: [
      { figura: "levantar-mal", bien: false, texto: "Doblado por la cintura, piernas rectas y la carga lejos del cuerpo." },
      { figura: "levantar-bien", bien: true, texto: "Rodillas dobladas, espalda recta y la carga pegada al cuerpo." },
      { figura: "sentado-mal", bien: false, texto: "Encorvado, sin apoyo en la cintura y la pantalla abajo." },
      { figura: "sentado-bien", bien: true, texto: "Espalda apoyada, pies en el piso y la pantalla a la altura de los ojos." },
    ],
    ejercicios: [
      { figura: "basculacion", titulo: "Báscula de pelvis", pasos: ["Boca arriba, rodillas dobladas.", "Apriete el abdomen y pegue la cintura al piso. Sostenga 5 segundos y suelte."], dosis: ["10 veces", "2 veces al día"] },
      { figura: "rodillas-pecho", titulo: "Rodillas al pecho", pasos: ["Boca arriba, abrace una rodilla y llévela al pecho sin dolor.", "Luego la otra y después las dos juntas."], dosis: ["20 segundos", "3 veces cada una"] },
      { figura: "gato-camello", titulo: "Gato y camello", pasos: ["En cuatro puntos, manos bajo los hombros.", "Suba la espalda mirando el ombligo; luego bájela suave mirando al frente."], dosis: ["10 veces, lento"] },
      { figura: "puente", titulo: "Puente", pasos: ["Boca arriba, rodillas dobladas y brazos a los lados.", "Suba la cadera apretando los glúteos hasta alinear hombros, cadera y rodillas. Sostenga 5 segundos."], dosis: ["10 veces"] },
      { figura: "brazo-pierna", titulo: "Brazo y pierna opuestos", pasos: ["En cuatro puntos, espalda recta como una mesa.", "Estire un brazo y la pierna contraria sin arquear la espalda. Sostenga 5 segundos y cambie."], dosis: ["8 veces cada lado"] },
      { figura: "extension-pie", titulo: "Extensión de pie, en el trabajo", pasos: ["De pie, manos en la cintura y pies separados.", "Incline el tronco hacia atrás despacio y vuelva. Ideal tras estar agachado o sentado."], dosis: ["5 veces", "Cada 1 a 2 horas"] },
    ],
    nota: "Haga los ejercicios sin forzar: una molestia leve es normal; si el dolor baja por la pierna o aumenta, pare y consulte.",
    fuente: "OMS, Guía para el manejo no quirúrgico del dolor lumbar crónico primario en adultos (2023). NICE NG59, Low back pain and sciatica in over 16s (2016, actualizada 2020). Qaseem A y cols., Guía ACP 2017 de dolor lumbar, Ann Intern Med 2017;166:514. NIOSH, ecuación revisada de levantamiento de cargas (1994) y Workplace use of back belts (1994).",
  },
  {
    clave: "cuello",
    boton: "Cervicalgia",
    titulo: "Cervicalgia y cervicobraquialgia: cuidar el cuello y los brazos",
    porque: [
      "La cabeza pesa unos 5 kilos. Cuando se adelanta para mirar una pantalla baja o el celular, el cuello y los hombros cargan varias veces ese peso y se contracturan.",
      "Casi todos los dolores de cuello son mecánicos: mejoran en semanas con ejercicio, buena postura y pausas.",
      "Si se irrita un nervio del cuello, el dolor baja al brazo con hormigueo o pérdida de fuerza (cervicobraquialgia).",
    ],
    grupos: [
      {
        items: [
          "Pantalla a la altura de los ojos y a un brazo de distancia; los papeles en un atril al lado de la pantalla.",
          "Teléfono con audífonos o altavoz; nunca sostenerlo entre la oreja y el hombro.",
          "Hombros relajados y codos apoyados en ángulo recto; teclado y ratón cerca del cuerpo.",
          "Evitar trabajar mucho tiempo con los brazos por encima de los hombros: usar escalera o plataforma.",
          "Cada 30 a 60 minutos, los ejercicios de cuello y hombros de las pausas activas.",
          "Calor local 15 minutos en la noche si hay contractura.",
          "Dormir de lado o boca arriba, con una almohada que mantenga el cuello recto; no dormir boca abajo.",
          "Consultar si el dolor baja al brazo con hormigueo o pérdida de fuerza, o si dura más de 6 semanas.",
        ],
      },
    ],
    comparar: [
      { figura: "pantalla-mal", bien: false, texto: "Pantalla baja: el cuello se dobla y la cabeza se adelanta." },
      { figura: "sentado-bien", bien: true, texto: "Borde de la pantalla a la altura de los ojos, a un brazo de distancia." },
      { figura: "celular-mal", bien: false, texto: "Celular a la altura de la cintura: cuello doblado mucho rato." },
      { figura: "celular-bien", bien: true, texto: "Celular a la altura de los ojos y pausas para soltar el cuello." },
    ],
    ejercicios: [
      { figura: "retraer-menton", titulo: "Mentón atrás", pasos: ["Sentado derecho, mirando al frente.", "Lleve el mentón hacia atrás, como haciendo doble mentón, sin bajar la cabeza. Sostenga 5 segundos."], dosis: ["10 veces", "3 veces al día"] },
      { figura: "estirar-lado", titulo: "Estirar el lado del cuello", pasos: ["Incline la oreja hacia el hombro sin subir el hombro.", "La otra mano baja hacia el piso. Sostenga 20 segundos."], dosis: ["3 veces cada lado"] },
      { figura: "girar-cabeza", titulo: "Girar la cabeza", pasos: ["Hombros quietos, gire despacio a mirar sobre un hombro.", "Sostenga 5 segundos y gire al otro lado."], dosis: ["5 veces cada lado"] },
      { figura: "omoplatos", titulo: "Juntar los omoplatos", pasos: ["Codos doblados, hombros relajados.", "Lleve los omoplatos hacia atrás y abajo, como para sujetar un lápiz entre ellos. Sostenga 5 segundos."], dosis: ["10 veces"] },
      { figura: "isometrico", titulo: "Fuerza sin mover el cuello", pasos: ["Palma en la frente: empuje la cabeza contra la mano sin que se mueva.", "Repita con la mano a cada lado y atrás de la cabeza."], dosis: ["5 segundos", "5 veces cada dirección"] },
      { figura: "hombros-atras", titulo: "Círculos de hombros", pasos: ["Brazos sueltos a los lados.", "Haga círculos amplios con los hombros hacia atrás, sin prisa."], dosis: ["10 veces", "En cada pausa"] },
    ],
    nota: "Muévase sin dolor fuerte. Si aparece hormigueo en el brazo o mareo al girar la cabeza, pare y consulte.",
    fuente: "Blanpied PR y cols., Guía de práctica clínica de dolor de cuello, J Orthop Sports Phys Ther 2017;47:A1. INSST (España), Guía técnica de pantallas de visualización de datos (2021). OSHA, Computer Workstations eTool.",
  },
  {
    clave: "venas",
    boton: "Insuficiencia venosa y dolor de piernas",
    titulo: "Insuficiencia venosa (várices) y dolor de piernas por estar de pie o sentado",
    porque: [
      "Las venas de las piernas suben la sangre al corazón contra la gravedad, gracias a unas válvulas que no la dejan regresar y al bombeo de la pantorrilla al caminar.",
      "La enfermedad venosa crónica puede causar pesadez, várices, hinchazón y cambios en la piel. La hinchazón y el dolor de piernas también tienen otras causas que requieren evaluación.",
    ],
    grupos: [
      {
        titulo: "En el trabajo: bipedestación o sedestación prolongada",
        items: [
          "Si trabaja de pie en un punto fijo, acuerde rotación hacia tareas que pueda hacer sentado o que le permitan caminar. Cambie de postura con regularidad durante el turno.",
          "Organice pausas breves para sentarse o caminar en una zona segura. Defina con salud ocupacional su frecuencia y duración según los síntomas, el puesto y la jornada.",
          "Si el puesto lo permite, disponga de un asiento alto o regulable para alternar posturas y de un reposapiés fijo para cambiar el apoyo. En pisos duros, valore alfombra antifatiga con bordes seguros y sin riesgo de tropiezos.",
          "Use calzado cómodo y compatible con el equipo de protección. En puestos sentados o de conducción, levántese y camine al parar en un lugar seguro. Mientras esté sentado y sin operar equipos, mueva suavemente los tobillos.",
          "Si la hinchazón o el dolor empeoran pese a los ajustes, solicite reevaluación. Las restricciones y adaptaciones se deciden según la valoración clínica y las exigencias del puesto.",
        ],
      },
      {
        titulo: "En casa",
        items: [
          "Camine a un ritmo cómodo y eleve las piernas al descansar si eso alivia los síntomas.",
          "Use compresión graduada solo según la indicación médica. El profesional debe valorar la circulación y elegir la talla y la presión adecuadas.",
        ],
      },
      {
        titulo: "Según los síntomas y el aspecto de la pierna",
        items: [
          "Arañitas o venas visibles sin molestias: coméntelo en una consulta de rutina si cambian o le preocupan.",
          "Várices con dolor, picor o pesadez: consulte si los síntomas persisten o afectan la jornada.",
          "Hinchazón persistente, manchas, eccema o piel endurecida: solicite evaluación para identificar la causa y decidir el tratamiento.",
          "Herida abierta o antecedente de úlcera: acuda a control para el cuidado de la herida o la prevención de recaídas. Use compresión según el plan del profesional.",
        ],
      },
      {
        titulo: "Busque atención urgente",
        alarma: true,
        items: [
          "Hinchazón súbita de una sola pierna, sobre todo con dolor, calor o enrojecimiento: requiere valoración urgente.",
          "Falta de aire repentina, dolor de pecho, desmayo o tos con sangre: acuda a emergencia de inmediato.",
          "Si sangra una várice, eleve la pierna y presione directamente con un paño limpio. Si el sangrado es abundante o no cede, acuda a emergencia.",
        ],
      },
    ],
    ejercicios: [
      { figura: "puntas-pie", titulo: "Puntas de pie", pasos: ["De pie, apoyado en una mesa o pared.", "Suba en puntas de pie y baje despacio: la pantorrilla ayuda al retorno venoso."], dosis: ["A ritmo cómodo", "En una pausa segura"] },
      { figura: "talon-punta", titulo: "Talón y punta, sentado", pasos: ["Sentado, pies en el piso.", "Levante las puntas y luego los talones, como si pisara un pedal."], dosis: ["Movimientos suaves", "Cuando esté sentado"] },
      { figura: "circulos-tobillo", titulo: "Círculos de tobillo", pasos: ["Sentado, estire una pierna con el pie en el aire.", "Dibuje círculos con el pie hacia un lado y hacia el otro."], dosis: ["A ritmo cómodo", "Cada pie"] },
      { figura: "marcha", titulo: "Marcha en el sitio", pasos: ["De pie, levante las rodillas una y otra vez.", "Mueva los brazos y respire tranquilo."], dosis: ["Pausa breve", "Si el lugar es seguro"] },
      { figura: "piernas-arriba", titulo: "Piernas en alto", pasos: ["Acostado, apoye las piernas sobre almohadas, por encima del corazón.", "Mueva los tobillos de vez en cuando."], dosis: ["15 a 20 minutos", "Al llegar a casa"] },
      { figura: "bicicleta", titulo: "Bicicleta acostado", pasos: ["Boca arriba, piernas en el aire.", "Pedalee despacio, como en una bicicleta."], dosis: ["1 minuto", "En casa"] },
    ],
    practica: "Pausas de movimiento según su evaluación",
    nota: "Haga los ejercicios de forma cómoda y según la evaluación médica. Si aparece una señal de alarma, interrumpa la rutina y busque atención.",
    fuente: "Guía ESVS 2022, doi:10.1016/j.ejvs.2021.12.024. Guía SVS/AVF/AVLS 2023, parte II, sobre várices. CDC, About Venous Thromboembolism. CCOHS, Working in a Standing Position.",
  },
  ...(["derecho", "izquierdo"] as const).map((lado): TemaBienestar => ({
    clave: `esguince-tobillo-${lado}`,
    boton: `Esguince de tobillo ${lado}`,
    titulo: `Esguince de tobillo ${lado}: cuidados y retorno al trabajo`,
    porque: [
      "Esta hoja acompaña la evaluación del esguince lateral. El plan de apoyo y ejercicio depende de la gravedad y de las tareas del trabajo.",
    ],
    grupos: [
      { titulo: "Al comienzo", items: [
        "Proteja el tobillo. Use la tobillera o las muletas si se las indicaron y aumente el apoyo en forma gradual según su tolerancia y el plan médico.",
        "Eleve el pie al descansar. Si le recomendaron frío, use una compresa envuelta en una toalla durante 10 a 15 minutos. Retírela si la piel se adormece o cambia de color.",
      ] },
      { titulo: "Vuelta al trabajo", items: [
        "Acuerde tareas temporales según su capacidad de caminar y mantenerse de pie. Revise con salud ocupacional el uso de escaleras, la carga, los pisos irregulares y el manejo de equipos.",
        "Retome esas tareas gradualmente según la evaluación médica. Consulte si continúa la sensación de que el tobillo falla o si empeoran el dolor o la hinchazón.",
      ] },
      { titulo: "Busque atención urgente", alarma: true, items: [
        "Si no puede caminar unos pasos, el dolor es intenso o la hinchazón aumenta, solicite una valoración urgente.",
        "Si el tobillo se ve deformado o el pie queda frío, azulado o adormecido, acuda a emergencia.",
      ] },
    ],
    ejercicios: [
      { figura: "talon-punta", titulo: "Movilidad suave", pasos: [`Sentado, mueva el pie ${lado} hacia arriba y hacia abajo en un recorrido cómodo.`], dosis: ["Cuando se lo indiquen"] },
      { figura: "puntas-pie", titulo: "Recuperar fuerza", pasos: ["Cuando tolere apoyar, practique subir y bajar los talones con ambos pies y un apoyo firme, según su plan de rehabilitación."], dosis: ["Progrese con orientación clínica"] },
    ],
    practica: "Ejercicios para cuando se los indiquen",
    nota: "Si el dolor o la hinchazón aumentan tras un ejercicio, deténgase y consulte cómo ajustar la actividad.",
    fuente: "Martin RL y cols., guía APTA/JOSPT 2021 sobre esguince lateral de tobillo, doi:10.2519/jospt.2021.0302. NHS, Sprains and strains.",
  })),
  {
    clave: "crioterapia-trauma",
    boton: "Crioterapia y compresas frías tras un golpe o esguince",
    titulo: "Crioterapia en lesiones traumáticas: cómo aplicar frío en casa",
    porque: [
      "El frío puede aliviar el dolor y ayudar a controlar la hinchazón temprana tras un golpe o esguince. Úselo como apoyo a las indicaciones de su evaluación.",
    ],
    grupos: [
      { titulo: "Antes de empezar", items: [
        "Use el frío sobre piel intacta y con sensibilidad normal. Si tiene mala circulación, alteración de la sensibilidad o una reacción conocida al frío, consulte antes de usarlo.",
      ] },
      { titulo: "Cuándo parar y pedir ayuda", alarma: true, items: [
        "Retire la compresa si siente ardor, dolor creciente, hormigueo o adormecimiento, o si la piel se pone pálida, azulada o manchada.",
        "Si después del golpe hay deformidad, dolor intenso, pérdida de sensibilidad o dificultad marcada para apoyar o mover la zona, busque atención urgente.",
      ] },
    ],
    practica: "Aplicación paso a paso",
    ejercicios: [
      { figura: "frio-envolver", titulo: "Envuelva la compresa", pasos: ["Ponga hielo en una bolsa cerrada o use una compresa fría. Envuélvala en una toalla fina antes de acercarla a la piel."], dosis: ["Use una barrera de tela"] },
      { figura: "frio-aplicar", titulo: "Aplique y revise", pasos: ["Apoye la compresa suavemente y ponga un temporizador. Revise el color y la sensibilidad de la piel cada 5 minutos."], dosis: ["10 a 15 minutos por sesión"] },
      { figura: "frio-retirar", titulo: "Retire y deje descansar", pasos: ["Deje que la piel recupere su temperatura normal. Si hace falta, repita cada 2 a 3 horas mientras esté despierto durante los primeros dos días, según la indicación médica."], dosis: ["Deje al menos 2 horas entre sesiones"] },
    ],
    nota: "Evite dormir con la compresa puesta y aplicarla justo antes de una tarea que requiera fuerza, equilibrio o sensibilidad.",
    fuente: "Gloucestershire Hospitals NHS, Soft tissue injuries to the foot and ankle e Ice and heat treatment at home. Guía APTA/JOSPT 2021, doi:10.2519/jospt.2021.0302.",
  },
  {
    clave: "hernias",
    boton: "Hernia umbilical o inguinal",
    titulo: "Hernia umbilical o inguinal: cuidados en el trabajo",
    porque: [
      "Una hernia es la salida de grasa o intestino por un punto débil de la pared del abdomen: el ombligo o la ingle.",
      "Todo lo que sube la presión dentro del abdomen la empuja hacia afuera: levantar peso aguantando el aire, pujar, toser mucho o el sobrepeso.",
      "La hernia no se cierra sola. Hasta que el cirujano decida, el objetivo es que no crezca ni se complique.",
    ],
    grupos: [
      {
        items: [
          "Evitar levantar cargas pesadas y los esfuerzos bruscos; el peso máximo lo indica el médico.",
          "Al levantar algo: exhalar al hacer la fuerza y no aguantar el aire (no pujar).",
          "Pedir ayuda o usar carretilla para las cargas pesadas.",
          "Evitar el estreñimiento con fibra y agua, y tratar la tos crónica: ambos aumentan la presión del abdomen.",
          "Bajar de peso si hay sobrepeso: reduce la presión sobre la pared del abdomen.",
          "La faja o el braguero no curan la hernia: usarlos solo si el médico lo indica.",
          "Después de la operación: volver al trabajo y a las cargas poco a poco, según indique el cirujano.",
          "Urgencia: si la hernia no se mete, se pone dura, muy dolorosa o morada, o hay vómitos.",
        ],
      },
    ],
    comparar: [
      { figura: "levantar-mal", bien: false, texto: "Levantar doblado y aguantando el aire: la presión empuja la hernia." },
      { figura: "levantar-bien", bien: true, texto: "Rodillas dobladas, carga pegada y soltando el aire al hacer fuerza." },
    ],
    ejercicios: [
      { figura: "exhalar-fuerza", titulo: "Soltar el aire al hacer fuerza", pasos: ["Tome aire antes de levantar.", "Sople despacio mientras hace la fuerza; nunca aguante el aire."], dosis: ["Siempre que cargue"] },
      { figura: "levantarse-de-lado", titulo: "Levantarse de la cama de lado", pasos: ["Gire de lado con las rodillas dobladas.", "Empújese con los brazos para sentarse, sin hacer abdominales."], dosis: ["Cada vez que se levante"] },
      { figura: "caminar", titulo: "Caminar a diario", pasos: ["Camine a paso cómodo en terreno plano.", "Ayuda a bajar de peso y a evitar el estreñimiento."], dosis: ["30 minutos", "5 días por semana"] },
    ],
    nota: "No haga abdominales ni levante pesas sin permiso del médico. Si la hernia no se mete, se pone dura o morada, acuda a emergencia.",
    fuente: "HerniaSurge Group, International guidelines for groin hernia management, Hernia 2018;22:1. Henriksen NA y cols., Guía EHS/AHS de hernias umbilicales y epigástricas, Br J Surg 2020;107:171.",
  },
  {
    clave: "viral-respiratorio",
    boton: "Cuadro viral respiratorio",
    titulo: "Cuadro viral respiratorio: cuidados y prevención",
    porque: ["La tos, la congestión y el dolor de garganta pueden deberse a distintos virus respiratorios. Con los síntomas por sí solos puede ser difícil saber cuál es."],
    grupos: [{ items: [
      "Descanse y tome líquidos. Evite automedicarse con antibióticos. Si tiene mayor riesgo de complicaciones, consulte pronto por la posibilidad de influenza o COVID-19.",
      "Si tiene síntomas, permanezca en casa y reduzca el contacto con otras personas. En general, retome sus actividades cuando mejore y lleve al menos 24 horas sin fiebre, sin usar medicamentos para bajarla. Siga las indicaciones del servicio médico de su trabajo.",
      "Durante los cinco días siguientes, refuerce la ventilación, la higiene de manos y el uso de una mascarilla bien ajustada al estar cerca de otras personas, especialmente si son vulnerables.",
    ] }],
    nota: "Si presenta dificultad para respirar o dolor persistente en el pecho, acuda a emergencia. Consulte si empeora después de haber mejorado o si tiene signos de deshidratación.",
    fuente: "CDC, Preventing Spread of Respiratory Viruses When You're Sick y Manage Common Cold.",
  },
  {
    clave: "rinitis-alergica",
    boton: "Rinitis alérgica",
    titulo: "Rinitis alérgica: cómo reducir las molestias",
    porque: ["Los estornudos, la picazón, el moco claro y la congestión pueden aparecer al respirar alérgenos como ácaros, polen o caspa animal. La fiebre orienta a buscar otra causa."],
    grupos: [{ items: [
      "Anote cuándo aparecen los síntomas, qué contacto los precede y si ceden al alejarse. Lleve esa información a la consulta.",
      "Si los ácaros son un desencadenante, use fundas antiácaros en colchón y almohadas y lave regularmente la ropa de cama. Limpie el polvo con un paño húmedo.",
      "Si usa un lavado nasal, utilice agua estéril, destilada o previamente hervida y enfriada. Consulte si los síntomas interfieren con el sueño o el trabajo, o si hay tos persistente o silbidos.",
    ] }],
    nota: "Si tiene dificultad marcada para respirar o hinchazón de labios o lengua, acuda a emergencia.",
    fuente: "AAAAI, Rhinitis (Hay Fever) y Managing Indoor Allergen Culprits. FDA, Is Rinsing Your Sinuses With Neti Pots Safe?",
  },
  {
    clave: "polvo-quimicos",
    boton: "Síntomas por polvo o químicos",
    titulo: "Polvo y químicos en el trabajo: alergia e irritación",
    porque: ["Los polvos, vapores y aerosoles pueden irritar la nariz, los ojos y las vías respiratorias. Algunos productos también pueden causar sensibilización o agravar el asma."],
    grupos: [{ items: [
      "Avise a su supervisor y al servicio médico si los síntomas aparecen con una tarea o mejoran en los días libres. Anote el producto, la tarea y el horario. Lleve la ficha de datos de seguridad si está disponible.",
      "Pida una evaluación del puesto para controlar la exposición en su origen mediante sustitución, extracción localizada u otros controles del proceso. Use la protección indicada para el agente y la tarea.",
      "Si aparece tos, silbidos o presión en el pecho al trabajar, solicite evaluación médica temprana. Ante una exposición aguda, aléjese a una zona segura y siga el procedimiento de emergencia del lugar.",
    ] }],
    nota: "Si presenta dificultad importante para respirar, desmayo o hinchazón de la cara, acuda a emergencia.",
    fuente: "CDC/NIOSH, Work-related Asthma: Early Recognition and Prevention y Preventing Work-related Asthma.",
  },
  {
    clave: "higiene",
    boton: "Higiene mental",
    titulo: "Higiene mental: cuidar la mente cada día",
    porque: [
      "La salud mental no es solo no estar enfermo: es sentirse capaz de afrontar las tensiones normales de la vida, trabajar bien y aportar a los suyos.",
      "Así como cepillarse los dientes a diario evita las caries, unos hábitos pequeños y diarios protegen la mente del desgaste.",
      "Los pilares son el sueño, el movimiento, la luz del día, el contacto con otros, los límites sanos y algo que le dé sentido.",
    ],
    grupos: [
      {
        items: [
          "Rutina estable: horas fijas para dormir, comer, trabajar y descansar.",
          "Reservar cada día un rato para algo que disfrute: música, lectura, un oficio, la fe o la naturaleza.",
          "Limitar las noticias y las redes sociales a horarios fijos; evitar el teléfono al despertar y al acostarse.",
          "Tomar la luz del sol por la mañana y moverse todos los días.",
          "Practicar la gratitud: anotar cada noche tres cosas buenas del día.",
          "Poner límites: aprender a decir que no, sin culpa.",
          "Hablarse con amabilidad: cambiar el «no sirvo» por «estoy aprendiendo».",
          "Ponerse metas pequeñas y celebrarlas al cumplirlas.",
          "Pedir ayuda a tiempo: hablar de lo que siente no es debilidad.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Rutina estable", pasos: ["Horas fijas para dormir, comer, trabajar y descansar.", "La rutina da calma y orden."], dosis: ["Cada día"] },
      { figura: "musica", titulo: "Un rato para disfrutar", pasos: ["Reserve un momento para algo que le guste: música, lectura, un oficio, la fe o la naturaleza.", "Anótelo en su día como una cita."], dosis: ["15 a 30 minutos", "Cada día"] },
      { figura: "gratitud", titulo: "Tres cosas buenas", pasos: ["Cada noche, anote tres cosas buenas del día, aunque sean pequeñas.", "Entrena la mente a ver lo positivo."], dosis: ["5 minutos", "Cada noche"] },
      { figura: "luz-manana", titulo: "Luz y movimiento", pasos: ["Salga a la luz del día por la mañana.", "Muévase todos los días."], dosis: ["15 minutos de sol", "30 minutos de movimiento"] },
      { figura: "limites-no", titulo: "Poner límites", pasos: ["Diga que no con amabilidad cuando algo le sobrepasa.", "Decir que no a algo es decirse que sí a usted."], dosis: ["Cuando haga falta"] },
      { figura: "metas-escalera", titulo: "Metas pequeñas", pasos: ["Divida lo que quiere lograr en pasos cortos.", "Celebre cada paso cumplido."], dosis: ["1 meta por semana"] },
    ],
    nota: "Si nota que por más de 2 semanas no disfruta, no duerme o está irritable, pida ayuda a tiempo.",
    fuente: "OMS, Informe mundial sobre salud mental: transformar la salud mental para todos (2022). OMS, En tiempos de estrés, haz lo que importa (2020).",
  },
  {
    clave: "meditacion",
    boton: "Meditación",
    titulo: "Meditación y atención plena",
    porque: [
      "Meditar es entrenar la atención: llevarla a un punto, como la respiración, notar cuando se va y traerla de vuelta sin juzgarse.",
      "La práctica regular baja la ansiedad, el estrés y el dolor en muchas personas, y mejora la concentración. No hace falta dejar la mente en blanco.",
      "Como un músculo, mejora con la constancia: poco tiempo cada día rinde más que mucho de vez en cuando.",
    ],
    grupos: [
      {
        items: [
          "Elegir un momento fijo del día (al despertar, en el descanso o antes de dormir); empezar con 5 minutos y subir poco a poco hasta 10 o 20.",
          "Sentarse con la espalda recta, los pies en el piso y las manos sobre los muslos; cerrar los ojos o mirar un punto en el piso.",
          "Respirar por la nariz y fijar la atención en el aire que entra y sale; contar 1 al inhalar y 2 al exhalar, hasta 10, y volver a empezar.",
          "La mente se va a distraer muchas veces: notar el pensamiento sin juzgarlo y volver con calma a la respiración. Eso es meditar.",
          "Recorrido del cuerpo: llevar la atención de los pies a la cabeza, soltando la tensión de cada parte.",
          "Atención plena en lo cotidiano: comer, caminar o bañarse con los cinco sentidos y sin el teléfono.",
          "La constancia vale más que la duración: 10 minutos diarios rinden más que una hora a la semana.",
          "Si tiene depresión, ansiedad intensa o vivió un trauma, practíquela con la guía de un profesional.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "postura-meditar", titulo: "Postura cómoda", pasos: ["Sentado, espalda recta, pies en el piso y manos sobre los muslos.", "Cierre los ojos o mire un punto en el piso."], dosis: ["5 minutos al empezar", "Hasta 20"] },
      { figura: "contar-10", titulo: "Contar respiraciones", pasos: ["Cuente 1 al inhalar y 2 al exhalar, hasta 10.", "Al llegar a 10, vuelva a empezar."], dosis: ["5 a 10 minutos"] },
      { figura: "volver-respiracion", titulo: "Volver a la respiración", pasos: ["Cuando aparezca un pensamiento, nótelo sin pelear con él.", "Vuelva con calma a la respiración. Eso es meditar."], dosis: ["Las veces que haga falta"] },
      { figura: "recorrido-cuerpo", titulo: "Recorrido del cuerpo", pasos: ["Lleve la atención de los pies a la cabeza, parte por parte.", "Suelte la tensión que encuentre."], dosis: ["10 minutos", "Antes de dormir"] },
      { figura: "comer-atento", titulo: "Atención en lo diario", pasos: ["Coma, camine o báñese con los cinco sentidos.", "Sin el teléfono."], dosis: ["1 actividad al día"] },
      { figura: "calendario-checks", titulo: "Constancia", pasos: ["Marque en un calendario cada día que practique.", "Si falla un día, retome al siguiente sin culpa."], dosis: ["Todos los días"] },
    ],
    nota: "Si vivió un trauma o tiene depresión o ansiedad intensa, practique con la guía de un profesional.",
    fuente: "Goyal M y cols., Meditation programs for psychological stress and well-being, JAMA Intern Med 2014;174:357. NCCIH (EE. UU.), Meditation and Mindfulness: Effectiveness and Safety (2022).",
  },
  {
    clave: "estres",
    boton: "Manejo del estrés",
    titulo: "Manejo del estrés",
    porque: [
      "El estrés es la respuesta del cuerpo ante una exigencia: se acelera el corazón, se tensan los músculos y la mente se pone en alerta. En dosis cortas ayuda a resolver.",
      "Cuando dura semanas sin descanso, agota: aparecen insomnio, dolor de cabeza o de espalda, irritabilidad, errores y más riesgo de accidentes y de tensión alta.",
      "En el trabajo lo causan la carga excesiva, el poco control sobre las tareas, los conflictos y la falta de apoyo. Algunas cosas dependen de usted y otras de la empresa: ambas cuentan.",
    ],
    grupos: [
      {
        items: [
          "Respiración 4-6: inhalar en 4 segundos y exhalar en 6, durante 2 a 5 minutos, apenas note la tensión.",
          "Identificar qué le causa estrés y separar lo que puede cambiar de lo que no; actuar sobre lo primero.",
          "Organizar el día con una lista corta de 3 prioridades; una tarea a la vez, con pausas entre tareas.",
          "Dormir 7 a 8 horas con horario fijo; dejar las pantallas una hora antes de acostarse.",
          "Moverse: 30 minutos de caminata al día bajan la tensión y mejoran el ánimo.",
          "No calmar el estrés con alcohol, cigarrillo, exceso de café o comida.",
          "Hablar con alguien de confianza y mantener el contacto con la familia y los amigos.",
          "Separar el trabajo del descanso: fuera del horario, silenciar el correo y los grupos del trabajo cuando sea posible.",
          "Consultar al servicio médico si por más de 2 semanas tiene insomnio, tristeza, irritabilidad, palpitaciones o no logra rendir.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "respiracion-46", titulo: "Respiración 4-6", pasos: ["Inhale por la nariz contando hasta 4.", "Bote el aire por la boca contando hasta 6. Exhalar más largo calma el corazón."], dosis: ["3 a 5 minutos", "Al sentir tensión"] },
      { figura: "tres-prioridades", titulo: "Tres prioridades", pasos: ["Al empezar el día, escriba solo 3 tareas importantes.", "Haga una a la vez, empezando por la primera."], dosis: ["Cada mañana"] },
      { figura: "cambiar-o-no", titulo: "Lo que puedo cambiar", pasos: ["Anote lo que le preocupa en dos columnas: lo que puede cambiar y lo que no depende de usted.", "Actúe sobre la primera; suelte la segunda."], dosis: ["1 vez por semana"] },
      { figura: "caminar", titulo: "Moverse", pasos: ["Camine a paso rápido, de ser posible al aire libre.", "Baja las hormonas del estrés y mejora el ánimo."], dosis: ["30 minutos", "5 días por semana"] },
      { figura: "hablar", titulo: "Hablarlo", pasos: ["Cuente a alguien de confianza lo que le pesa.", "Pedir apoyo a tiempo evita que el problema crezca."], dosis: ["Cuando lo necesite"] },
      { figura: "desconectar", titulo: "Desconectarse", pasos: ["Fuera de la jornada, silencie el correo y los grupos del trabajo.", "Una hora antes de dormir, sin pantallas."], dosis: ["Cada día"] },
    ],
    nota: "Si el estrés no le deja dormir, rendir o disfrutar por más de 2 semanas, consulte al servicio médico: tiene solución.",
    fuente: "OMS, En tiempos de estrés, haz lo que importa: guía ilustrada (2020). OMS y OIT, Directrices sobre salud mental en el trabajo (2022).",
  },
  {
    clave: "sobrecarga",
    boton: "Sobrecarga de trabajo",
    titulo: "Si se siente agobiado por el trabajo",
    porque: [
      "La sobrecarga aparece cuando las tareas superan el tiempo, la fuerza o los recursos disponibles. Mantenida en el tiempo, lleva al agotamiento (burnout).",
      "El burnout es un problema del trabajo reconocido por la OMS: cansancio que no se quita, distancia o rechazo hacia el trabajo y sensación de no rendir.",
      "Organizar las tareas ayuda, pero la carga también se conversa con la empresa: la ley obliga a una jornada y descansos que protejan la salud.",
    ],
    grupos: [
      {
        items: [
          "Hacer una lista de todo lo pendiente y clasificarlo: urgente, importante, puede esperar o se puede delegar.",
          "Hablar con su supervisor con la lista en la mano y pedir ayuda para fijar prioridades y plazos realistas.",
          "Dividir las tareas grandes en pasos pequeños y empezar por el primero.",
          "Respetar la jornada y la hora de almuerzo: las horas extra seguidas aumentan los errores y los accidentes.",
          "Hacer las pausas de la jornada aunque haya mucho trabajo: se rinde más.",
          "Al terminar la jornada, anotar lo pendiente para mañana y dejar el trabajo allí.",
          "Señales de agotamiento (burnout): cansancio que no mejora con el descanso, desgano, distancia con el trabajo y sentirse ineficaz. Consulte al servicio médico.",
          "La ley protege su jornada, sus descansos y sus vacaciones.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "matriz", titulo: "Ordenar lo pendiente", pasos: ["Clasifique cada tarea: urgente e importante, planificar, delegar o puede esperar.", "Empiece por la casilla anaranjada."], dosis: ["Cada mañana"] },
      { figura: "hablar", titulo: "Hablar con el supervisor", pasos: ["Lleve su lista y pida ayuda para fijar prioridades y plazos realistas.", "Proponga qué puede esperar."], dosis: ["Cuando se acumule"] },
      { figura: "metas-escalera", titulo: "Pasos pequeños", pasos: ["Divida la tarea grande en pasos cortos.", "Empiece solo por el primero."], dosis: ["Con cada tarea grande"] },
      { figura: "pausa-reloj", titulo: "Respetar las pausas", pasos: ["Haga las pausas y la hora de almuerzo aunque haya mucho trabajo.", "Descansar evita errores."], dosis: ["Cada jornada"] },
      { figura: "cerrar-jornada", titulo: "Cerrar la jornada", pasos: ["Antes de salir, anote lo pendiente para mañana.", "Deje el trabajo en el trabajo."], dosis: ["5 minutos", "Al salir"] },
      { figura: "bateria", titulo: "Señales de agotamiento", pasos: ["Cansancio que no mejora, desgano, distancia con el trabajo, sentirse ineficaz.", "Si las nota, consulte al servicio médico."], dosis: ["No espere"] },
    ],
    nota: "La ley protege su jornada, sus descansos y sus vacaciones (LOPCYMAT y LOTTT).",
    fuente: "OMS, CIE-11, QD85 Síndrome de desgaste ocupacional (2019). OMS y OIT, Directrices sobre salud mental en el trabajo (2022). LOPCYMAT (2005), art. 53. LOTTT (2012).",
  },
  {
    clave: "acoso",
    boton: "Acoso laboral",
    titulo: "Acoso laboral: cómo reconocerlo y qué hacer",
    porque: [
      "El acoso laboral es un trato hostil o humillante que se repite y busca intimidar, aislar o sacar a una persona. Incluye el acoso sexual.",
      "Daña la salud: ansiedad, insomnio, tristeza, dolores y hasta enfermedad. Por eso es un riesgo psicosocial que la empresa debe prevenir y corregir.",
      "La ley venezolana y el Convenio 190 de la OIT lo prohíben. Nadie tiene por qué aguantarlo.",
    ],
    grupos: [
      {
        titulo: "Cómo reconocerlo",
        items: [
          "Trato hostil, humillante o intimidante que se repite: gritos, burlas, insultos, amenazas o aislamiento.",
          "Quitarle tareas sin razón o cargarlo de trabajo imposible para hacerlo fallar.",
          "Comentarios, contactos o propuestas sexuales no deseadas.",
          "No es su culpa y no tiene por qué aguantarlo.",
        ],
      },
      {
        titulo: "Qué hacer",
        items: [
          "Anotar cada hecho: fecha, hora, lugar, qué pasó, quién lo hizo y quién lo vio; guardar mensajes y correos.",
          "Si se siente seguro, decir con calma y claridad que esa conducta no es aceptable.",
          "Denunciarlo por escrito ante su supervisor, Recursos Humanos o el Comité de Seguridad y Salud Laboral, y pedir copia sellada.",
          "Puede acudir al Delegado o Delegada de Prevención y a la Gerencia Estadal de Salud de los Trabajadores (INPSASEL).",
          "Buscar apoyo en la familia, en compañeros de confianza y en el servicio médico: el acoso afecta la salud y se puede atender.",
          "Si es testigo: apoyar a la persona afectada y servir de testigo.",
        ],
      },
    ],
    practica: "Qué hacer, paso a paso",
    ejercicios: [
      { figura: "anotar-hechos", titulo: "Anotar cada hecho", pasos: ["Fecha, hora, lugar, qué pasó, quién lo hizo y quién lo vio.", "Guarde mensajes y correos."], dosis: ["Cada vez que ocurra"] },
      { figura: "denunciar", titulo: "Denunciar por escrito", pasos: ["Ante su supervisor, Recursos Humanos o el Comité de Seguridad y Salud Laboral.", "Pida copia sellada; también puede acudir al Delegado de Prevención o a INPSASEL."], dosis: ["Cuanto antes"] },
      { figura: "hablar", titulo: "Buscar apoyo", pasos: ["Hable con su familia, compañeros de confianza y el servicio médico.", "El daño a la salud se atiende."], dosis: ["No lo cargue a solas"] },
    ],
    nota: "Si es testigo, apoye a la persona afectada y ofrézcase como testigo.",
    fuente: "LOPCYMAT (2005), art. 56, numeral 5. LOTTT (2012), art. 164. OIT, Convenio 190 sobre la violencia y el acoso (2019).",
  },
  {
    clave: "emocional",
    boton: "Inteligencia emocional",
    titulo: "Inteligencia emocional",
    porque: [
      "La inteligencia emocional es la capacidad de reconocer lo que uno siente, manejarlo y entender lo que sienten los demás.",
      "No se nace con ella: se aprende. Mejora el trabajo en equipo, baja los conflictos y protege la salud mental.",
      "Las emociones no son buenas ni malas: dan información. Lo que importa es qué hacemos con ellas.",
    ],
    grupos: [
      {
        items: [
          "Conocerse: ponerle nombre a lo que siente (rabia, miedo, tristeza, frustración); nombrar la emoción baja su intensidad.",
          "Hacer una pausa antes de reaccionar: respirar y contar hasta 10 antes de responder un mensaje o una discusión.",
          "Si la emoción es muy fuerte, retirarse unos minutos y retomar la conversación con calma.",
          "Escuchar para entender, no para responder: dejar terminar a la otra persona y repetir con sus palabras lo que entendió.",
          "Ponerse en el lugar del otro: preguntarse cómo ve la situación y qué necesita.",
          "Hablar en primera persona, sin atacar ni callar: «Yo me siento… cuando… y necesito…».",
          "Diario de emociones: cada noche, anotar una situación, lo que sintió, cómo respondió y qué haría distinto.",
          "Reconocer lo bueno: agradecer y felicitar a otros con hechos concretos.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "nombrar-emocion", titulo: "Ponerle nombre", pasos: ["Pregúntese: ¿qué siento? Rabia, miedo, tristeza, frustración…", "Nombrar la emoción baja su intensidad."], dosis: ["Cuando la note"] },
      { figura: "contar-10", titulo: "Pausa antes de reaccionar", pasos: ["Respire y cuente hasta 10 antes de responder.", "Si es muy fuerte, retírese unos minutos."], dosis: ["En cada discusión"] },
      { figura: "escuchar", titulo: "Escuchar para entender", pasos: ["Deje terminar a la otra persona.", "Repita con sus palabras lo que entendió."], dosis: ["En cada conversación"] },
      { figura: "yo-mensaje", titulo: "Hablar en primera persona", pasos: ["«Yo me siento… cuando… y necesito…».", "Sin atacar y sin callar."], dosis: ["En los desacuerdos"] },
      { figura: "gratitud", titulo: "Diario de emociones", pasos: ["Cada noche: una situación, lo que sintió, cómo respondió y qué haría distinto."], dosis: ["5 minutos", "Cada noche"] },
      { figura: "estrella", titulo: "Reconocer lo bueno", pasos: ["Agradezca y felicite a otros con hechos concretos.", "Mejora el clima del equipo."], dosis: ["1 vez al día"] },
    ],
    nota: "Si las emociones le desbordan seguido, hablarlo con un profesional ayuda.",
    fuente: "Mayer JD, Salovey P, What is emotional intelligence? (1997). Goleman D, Inteligencia emocional (1995). OMS, Habilidades para la vida (1997).",
  },
  {
    clave: "gerentes",
    boton: "Para gerentes",
    titulo: "Recomendaciones para gerentes y supervisores",
    porque: [
      "Quien dirige carga presión propia y, a la vez, influye mucho en la salud de su equipo: la forma de mandar es uno de los factores psicosociales más importantes.",
      "La OMS y la OIT recomiendan formar a los gerentes para detectar el estrés, apoyar a su gente y organizar el trabajo de forma saludable.",
      "Cuidarse no es un lujo: un líder agotado decide peor y contagia el estrés.",
    ],
    grupos: [
      {
        titulo: "Su salud",
        items: [
          "Hacerse un control al año como mínimo: tensión, azúcar, colesterol, peso y cintura.",
          "Proteger el descanso: dormir 7 a 8 horas, tomar las vacaciones completas y tener un día a la semana sin trabajo.",
          "Reservar en la agenda la hora de almuerzo, lejos del escritorio, y 30 minutos de actividad física.",
          "Delegar con claridad (qué, para cuándo y con qué recursos) en lugar de cargar con todo.",
          "Reuniones cortas, con agenda y hora de fin; reservar horas sin interrupciones para pensar.",
        ],
      },
      {
        titulo: "Su equipo",
        items: [
          "Dar instrucciones claras y metas alcanzables; revisar la carga de trabajo antes de asignar más.",
          "Reconocer el buen trabajo a tiempo y con hechos concretos; corregir en privado y con respeto.",
          "Conversar a solas con cada persona de forma periódica: preguntar cómo está, no solo qué hizo.",
          "Respetar el horario: no escribir fuera de la jornada salvo urgencias.",
          "Estar atento a señales de estrés (ausencias, errores, irritabilidad, aislamiento) y referir al servicio médico.",
          "Dar el ejemplo: hacer las pausas activas con el equipo y usar el equipo de protección.",
          "Actuar pronto ante conflictos, maltrato o acoso.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "control-anual", titulo: "Su control médico", pasos: ["Tensión, azúcar, colesterol, peso y cintura.", "Tome las vacaciones completas."], dosis: ["1 vez al año"] },
      { figura: "delegar", titulo: "Delegar con claridad", pasos: ["Qué, para cuándo y con qué recursos.", "No cargue con todo."], dosis: ["Cada semana"] },
      { figura: "reunion-corta", titulo: "Reuniones cortas", pasos: ["Con agenda y hora de fin.", "Reserve horas sin interrupciones."], dosis: ["Cada reunión"] },
      { figura: "hablar", titulo: "Conversar a solas", pasos: ["Pregunte cómo está cada persona, no solo qué hizo.", "Escuche y refiera al servicio médico si nota estrés."], dosis: ["1 vez al mes"] },
      { figura: "estrella", titulo: "Reconocer a tiempo", pasos: ["Felicite con hechos concretos.", "Corrija en privado y con respeto."], dosis: ["Cada semana"] },
      { figura: "desconectar", titulo: "Respetar el horario", pasos: ["No escriba fuera de la jornada salvo urgencias.", "Dé el ejemplo con sus propios descansos."], dosis: ["Siempre"] },
    ],
    nota: "Actúe pronto ante conflictos, maltrato o acoso: el silencio del líder también comunica.",
    fuente: "OMS y OIT, Directrices sobre salud mental en el trabajo (2022), recomendación de formar a los gerentes. LOPCYMAT (2005), art. 56, deberes del empleador.",
  },
  // ===== Biblioteca 06-nov (Cesar): más afecciones musculoesqueléticas, heridas y piel, salud mental y estilo de vida
  {
    clave: "escoliosis",
    boton: "Escoliosis",
    titulo: "Escoliosis: espalda fuerte y sin dolor",
    porque: [
      "La escoliosis es una curva de la columna hacia un lado, a veces con giro de las vértebras. La mayoría de los adultos con curvas leves o moderadas trabajan y hacen vida normal.",
      "El dolor no suele venir de la curva sino de músculos cansados por posturas sostenidas: por eso el ejercicio y las pausas son el mejor tratamiento.",
      "Los músculos fuertes del abdomen, la espalda y los glúteos sostienen la columna como una faja natural.",
    ],
    grupos: [
      {
        items: [
          "Con escoliosis se puede trabajar y hacer ejercicio: mantenerse activo protege la espalda.",
          "Hacer a diario los ejercicios que le indiquen para fortalecer abdomen, espalda y glúteos; nadar y caminar ayudan.",
          "Sentado: espalda apoyada, pies en el piso y la pantalla al frente, sin girar el tronco.",
          "Repartir el peso: bolso o morral en ambos hombros; las cargas, cerca del cuerpo y con las dos manos.",
          "Cambiar de postura cada 30 a 60 minutos y hacer las pausas activas de espalda.",
          "Control con su médico según le indique; más seguido si el dolor aumenta o nota que la curva cambia.",
          "Consultar pronto si aparece dolor que no cede con reposo, hormigueo o pérdida de fuerza en las piernas, o falta de aire.",
        ],
      },
    ],
    comparar: [
      { figura: "morral-mal", bien: false, texto: "Todo el peso en un solo hombro: la espalda se ladea." },
      { figura: "morral-bien", bien: true, texto: "Morral en los dos hombros, pegado a la espalda y liviano." },
    ],
    ejercicios: [
      { figura: "gato-camello", titulo: "Gato y camello", pasos: ["En cuatro puntos, manos bajo los hombros.", "Suba la espalda mirando el ombligo; luego bájela suave."], dosis: ["10 veces, lento"] },
      { figura: "puente", titulo: "Puente", pasos: ["Boca arriba, rodillas dobladas.", "Suba la cadera apretando los glúteos y sostenga 5 segundos."], dosis: ["10 veces"] },
      { figura: "brazo-pierna", titulo: "Brazo y pierna opuestos", pasos: ["En cuatro puntos, espalda recta.", "Estire un brazo y la pierna contraria sin arquear; sostenga 5 segundos."], dosis: ["8 veces cada lado"] },
    ],
    nota: "Los ejercicios propios de su curva se los enseña el fisioterapeuta; estos tres fortalecen la espalda de cualquier persona.",
    fuente: "SOSORT, Guías de manejo conservador de la escoliosis (Negrini S y cols., Scoliosis Spinal Disord 2018;13:3). NICE NG59, Low back pain and sciatica (2020).",
  },
  {
    clave: "rodilla",
    boton: "Dolor de rodilla",
    titulo: "Dolor de rodilla (gonalgia): cuidar la articulación",
    porque: [
      "La rodilla soporta varias veces el peso del cuerpo al subir escaleras, agacharse o arrodillarse. Con los años o por sobrecarga, el cartílago se desgasta (artrosis) o se irritan tendones y bolsas.",
      "El músculo del muslo (cuádriceps) es el amortiguador de la rodilla: cuando está fuerte, la articulación sufre menos y duele menos.",
      "El ejercicio es el tratamiento de primera línea según las guías: mejora el dolor tanto como muchos medicamentos y sin efectos adversos.",
    ],
    grupos: [
      {
        titulo: "Cuidados",
        items: [
          "Mantenerse activo con ejercicios suaves: caminar en terreno plano, bicicleta fija o natación.",
          "Fortalecer los muslos (cuádriceps) con los ejercicios que le indiquen: es lo que más protege la rodilla.",
          "Bajar de peso si hay sobrepeso: cada kilo menos alivia la rodilla al caminar.",
          "Hielo 15 minutos, envuelto en un paño, si la rodilla está inflamada; calor si está rígida.",
          "Calzado cómodo, con buena suela y sin tacón alto.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Evitar arrodillarse o ponerse en cuclillas por mucho tiempo; si hace falta, usar rodilleras o un cojín.",
          "Subir y bajar escaleras despacio, con apoyo en el pasamanos.",
          "Alternar estar de pie y sentado; no cargar peso subiendo escaleras.",
          "Consultar pronto si la rodilla se hincha mucho, se traba, falla al apoyar o está caliente y roja.",
        ],
      },
    ],
    ejercicios: [
      { figura: "cuadriceps-isometrico", titulo: "Apretar la rodilla", pasos: ["Boca arriba o sentado con la pierna estirada y una toalla enrollada bajo la rodilla.", "Apriete el muslo empujando la rodilla contra la toalla. Sostenga 5 segundos."], dosis: ["10 veces", "2 veces al día"] },
      { figura: "elevar-pierna", titulo: "Elevar la pierna recta", pasos: ["Boca arriba, una rodilla doblada y la otra recta.", "Apriete el muslo y suba la pierna recta hasta la altura de la otra rodilla; baje despacio."], dosis: ["10 veces cada pierna"] },
      { figura: "extension-sentado", titulo: "Estirar la rodilla sentado", pasos: ["Sentado en una silla firme.", "Estire la rodilla hasta dejar la pierna recta, sostenga 5 segundos y baje despacio."], dosis: ["10 veces cada pierna"] },
      { figura: "sentarse-pararse", titulo: "Sentarse y pararse", pasos: ["Silla firme contra la pared.", "Párese y siéntese despacio; al principio puede ayudarse con las manos."], dosis: ["10 veces"] },
      { figura: "escalon", titulo: "Subir un escalón", pasos: ["Frente al primer escalón, con la mano en el pasamanos.", "Suba con la pierna que duele, baje con la sana."], dosis: ["10 veces cada pierna"] },
      { figura: "bicicleta-fija", titulo: "Bicicleta fija o caminar", pasos: ["Pedalee sin resistencia, o camine en terreno plano.", "Aumente el tiempo poco a poco."], dosis: ["20 a 30 minutos", "3 a 5 días por semana"] },
    ],
    nota: "Una molestia leve que pasa en menos de 2 horas es normal. Si la rodilla se hincha más al día siguiente, baje las repeticiones.",
    fuente: "OARSI, Guidelines for the non-surgical management of knee osteoarthritis (Bannuru RR y cols., Osteoarthritis Cartilage 2019;27:1578). NICE NG226, Osteoarthritis in over 16s (2022).",
  },
  {
    clave: "hombro",
    boton: "Omalgia · dolor de hombro sin golpe reciente",
    titulo: "Omalgia: cuidados para el dolor de hombro sin golpe reciente",
    porque: [
      "Omalgia significa dolor de hombro. Puede tener varias causas. Informe si empeora al alcanzar objetos, al acostarse sobre ese lado o durante una actividad concreta.",
      "Cuando su evaluación lo permita, combine movimiento suave con cambios temporales en tareas que provocan dolor.",
    ],
    grupos: [
      {
        items: [
          "No inmovilizar el hombro: moverlo suave dentro de lo que no duele evita que se ponga rígido.",
          "Acerque los materiales y ajuste la altura de la tarea para mantener los codos cerca del cuerpo.",
          "Cargar pegado al cuerpo y con los codos doblados; no levantar peso con el brazo estirado.",
          "Ejercicios de péndulo: inclinado, dejar colgar el brazo y hacer círculos pequeños, 1 minuto, 3 veces al día.",
          "Hielo 15 minutos después de un esfuerzo si duele.",
          "Dormir boca arriba o del lado sano, con una almohada bajo el brazo que duele.",
          "Consulte si aparece debilidad marcada, no puede levantar el brazo o el dolor sigue limitando sus tareas o el sueño.",
        ],
      },
    ],
    comparar: [
      { figura: "brazos-arriba-mal", bien: false, texto: "Trabajar con los brazos por encima de los hombros." },
      { figura: "plataforma-bien", bien: true, texto: "Subir a una plataforma para trabajar a la altura del pecho." },
    ],
    ejercicios: [
      { figura: "pendulo", titulo: "Péndulo", pasos: ["Apoye la mano sana en una mesa e inclínese.", "Deje colgar el brazo que duele y haga círculos pequeños."], dosis: ["1 minuto", "3 veces al día"] },
      { figura: "pared-dedos", titulo: "Dedos por la pared", pasos: ["De frente a la pared, a un brazo de distancia.", "Suba los dedos por la pared hasta donde no duela y baje despacio."], dosis: ["10 veces"] },
      { figura: "rotacion-externa", titulo: "Rotación hacia afuera", pasos: ["Codo pegado al cuerpo y doblado en ángulo recto.", "Lleve la mano hacia afuera y vuelva despacio; luego con una liga elástica."], dosis: ["10 a 15 veces"] },
      { figura: "omoplatos", titulo: "Juntar los omoplatos", pasos: ["Codos doblados, hombros relajados.", "Lleve los omoplatos hacia atrás y abajo. Sostenga 5 segundos."], dosis: ["10 veces"] },
      { figura: "brazo-cruzado-g", titulo: "Brazo cruzado", pasos: ["Lleve el brazo al pecho, cruzado.", "Con la otra mano empújelo suave hacia usted. Sostenga 20 segundos."], dosis: ["3 veces cada lado"] },
      { figura: "baston", titulo: "Subir con un palo", pasos: ["De pie o acostado, tome un palo de escoba con las dos manos.", "El brazo sano ayuda a subir el que duele por encima de la cabeza."], dosis: ["10 veces"] },
    ],
    nota: "Muévase hasta donde aparece una molestia leve, sin dolor fuerte. Si el dolor dura más de 2 horas después, haga menos.",
    fuente: "Guía APTA/JOSPT 2025 sobre dolor de hombro y tendinopatía del manguito rotador, doi:10.2519/jospt.2025.13182.",
  },
  {
    clave: "muneca",
    boton: "Muñeca y túnel carpiano",
    titulo: "Muñeca y túnel carpiano: manos sin hormigueo",
    porque: [
      "Por el túnel carpiano, un canal estrecho de la muñeca, pasan los tendones de los dedos y el nervio mediano. Si los tendones se inflaman, el nervio queda apretado.",
      "Por eso hay hormigueo o adormecimiento en el pulgar, el índice y el medio, sobre todo de noche o al agarrar con fuerza.",
      "En el trabajo lo favorecen la muñeca doblada mucho rato, la fuerza repetida, las herramientas que vibran y el frío.",
    ],
    grupos: [
      {
        items: [
          "Muñeca recta al trabajar: ni doblada hacia arriba ni hacia abajo; teclado bajo y ratón cerca.",
          "Agarrar con toda la mano, no en pinza; usar herramientas con mango grueso y que no vibren.",
          "Repartir las tareas repetitivas y hacer micro-pausas cada hora: abrir y cerrar la mano, estirar los dedos.",
          "Evitar apoyar la muñeca sobre bordes duros.",
          "Si le indicaron férula, usarla de noche con la muñeca recta.",
          "Sacudir las manos alivia el hormigueo; consultar si se adormecen los dedos pulgar, índice y medio, o si se le caen las cosas.",
        ],
      },
    ],
    comparar: [
      { figura: "muneca-mal", bien: false, texto: "Muñeca doblada hacia arriba al teclear o agarrar." },
      { figura: "muneca-bien", bien: true, texto: "Muñeca recta, alineada con el antebrazo." },
    ],
    ejercicios: [
      { figura: "mano-abrir", titulo: "Abrir y cerrar la mano", pasos: ["Cierre la mano en un puño suave.", "Ábrala estirando bien todos los dedos."], dosis: ["10 veces", "Cada hora"] },
      { figura: "estirar-flexores", titulo: "Estirar la palma", pasos: ["Brazo al frente, palma hacia afuera y dedos arriba.", "Con la otra mano lleve los dedos hacia usted. Sostenga 20 segundos."], dosis: ["3 veces cada mano"] },
      { figura: "estirar-extensores", titulo: "Estirar el dorso", pasos: ["Brazo al frente, palma hacia abajo.", "Con la otra mano baje los dedos hacia usted. Sostenga 20 segundos."], dosis: ["3 veces cada mano"] },
    ],
    nota: "Estire hasta sentir tensión, nunca hormigueo. Si el hormigueo aumenta con los ejercicios, pare y consulte.",
    fuente: "AAOS, Management of Carpal Tunnel Syndrome: Evidence-Based Clinical Practice Guideline (2016). INSST (España), Guía técnica de manipulación manual y movimientos repetitivos.",
  },
  {
    clave: "codo",
    boton: "Tendinitis externa del codo · epicondilitis",
    titulo: "Dolor de codo (epicondilitis o «codo de tenista»)",
    porque: [
      "La epicondilitis es una sobrecarga de los tendones que mueven la muñeca y los dedos, donde se pegan al hueso del codo, por fuera.",
      "Aparece con tareas de agarrar, torcer o apretar repetidas: herramientas, destornilladores, teclado, ratón, cargar bolsas con el brazo estirado.",
      "El tendón se recupera con carga dosificada: ejercicios de fuerza lentos y progresivos, más que el reposo completo.",
    ],
    grupos: [
      {
        items: [
          "Bajar las tareas que más duelen por unas semanas, sin dejar de usar el brazo.",
          "Agarrar con la palma hacia arriba cuando sea posible; evitar torcer o apretar con fuerza.",
          "Herramientas más livianas y con mango más grueso; evitar las que vibran.",
          "Estirar: brazo al frente, palma abajo, con la otra mano bajar los dedos 20 segundos, 3 veces al día.",
          "Hielo 15 minutos después del trabajo si duele.",
          "Si le indicaron una banda o codera, ponerla 2 dedos debajo del codo.",
          "Suele mejorar en semanas o meses; consultar si empeora o hay hormigueo en la mano.",
        ],
      },
    ],
    ejercicios: [
      { figura: "estirar-extensores", titulo: "Estirar el antebrazo", pasos: ["Brazo al frente, palma hacia abajo.", "Con la otra mano baje los dedos hasta sentir tensión. Sostenga 20 segundos."], dosis: ["3 veces", "3 veces al día"] },
      { figura: "peso-muneca", titulo: "Fortalecer el antebrazo", pasos: ["Antebrazo apoyado en la mesa, palma abajo y la mano fuera del borde.", "Con una botella pequeña de agua suba la muñeca y bájela muy despacio."], dosis: ["10 a 15 veces", "1 vez al día"] },
      { figura: "apretar-pelota", titulo: "Apretar una pelota blanda", pasos: ["Tome una pelota blanda o una media enrollada.", "Apriétela, sostenga 5 segundos y suelte."], dosis: ["10 veces"] },
    ],
    nota: "Una molestia leve durante el ejercicio está permitida; si el codo duele más al día siguiente, use menos peso.",
    fuente: "NICE CKS, Tennis elbow. Lucado AM y cols., Lateral elbow pain CPG, JOSPT 2022;52:CPG1.",
  },
  {
    clave: "pie",
    boton: "Dolor de talón (fascitis)",
    titulo: "Dolor de talón (fascitis plantar)",
    porque: [
      "La fascia plantar es una banda firme bajo la planta que sostiene el arco del pie. Con muchas horas de pie, calzado duro o sobrepeso se irrita donde se pega al talón.",
      "Por eso duele más en los primeros pasos de la mañana o al levantarse después de estar sentado.",
      "Los estiramientos, el buen calzado y bajar la carga sobre el talón la alivian en la mayoría de las personas.",
    ],
    grupos: [
      {
        items: [
          "Calzado con buen soporte del arco y talón acolchado; no andar descalzo en piso duro.",
          "Estirar la pantorrilla contra la pared, 30 segundos por lado, 3 veces al día.",
          "Antes de levantarse de la cama: doblar los dedos hacia usted con la mano, 10 veces.",
          "Rodar una botella fría bajo la planta del pie 10 minutos al final del día.",
          "Si trabaja de pie: usar plantillas o alfombra antifatiga y alternar con ratos sentado.",
          "Bajar de peso si hay sobrepeso.",
          "Suele mejorar en semanas; consultar si hay hinchazón, moretón o el dolor no deja apoyar.",
        ],
      },
    ],
    ejercicios: [
      { figura: "estirar-pantorrilla", titulo: "Estirar la pantorrilla", pasos: ["Manos en la pared, una pierna atrás con el talón en el piso.", "Doble la rodilla de adelante hasta sentir el estiramiento atrás. Sostenga 30 segundos."], dosis: ["3 veces cada lado", "3 veces al día"] },
      { figura: "estirar-fascia", titulo: "Estirar la planta", pasos: ["Sentado, pase una toalla por la punta del pie.", "Jale suave los dedos hacia usted. Sostenga 30 segundos."], dosis: ["3 veces", "Antes de pararse"] },
      { figura: "rodar-botella", titulo: "Rodar una botella", pasos: ["Sentado, ponga una botella fría bajo la planta.", "Ruédela del talón a los dedos."], dosis: ["10 minutos", "Al final del día"] },
    ],
    nota: "Si el dolor es fuerte al apoyar o hay hinchazón o moretón, no estire: consulte.",
    fuente: "Koc TA y cols., Heel Pain – Plantar Fasciitis CPG, JOSPT 2023;53:CPG1. NICE CKS, Plantar fasciitis.",
  },
  {
    clave: "heridas",
    boton: "Cuidado de heridas",
    titulo: "Cuidado de una herida",
    porque: [
      "La piel se repara sola por etapas: primero un coágulo tapa la herida, luego crece piel nueva desde los bordes y al final queda la cicatriz. Una herida pequeña tarda de 1 a 3 semanas.",
      "Lo que más la retrasa es la infección. Una herida limpia y tapada cierra más rápido y deja menos marca que una herida al aire o «curada» con remedios caseros.",
      "La diabetes, el cigarro y comer mal hacen que sane más lento: por eso esas heridas se vigilan más de cerca.",
    ],
    grupos: [
      {
        titulo: "Cuidados diarios",
        items: [
          "Lavarse bien las manos antes y después de tocar la herida.",
          "Limpiar la herida con agua potable y jabón neutro o con solución fisiológica; secar con gasa a toques, sin frotar.",
          "No usar alcohol, yodo, café, hierbas ni polvos sobre la herida: dañan la piel nueva.",
          "Cubrirla con gasa limpia o apósito y cambiarlo una vez al día, o antes si se moja o se ensucia.",
          "No quitarse las costras ni los puntos; los puntos se retiran el día que le indiquen.",
          "Comer proteínas (huevo, pollo, pescado, granos), frutas y verduras: ayudan a cicatrizar.",
          "Proteger la cicatriz del sol por 6 meses para que no se oscurezca.",
        ],
      },
      {
        titulo: "Acuda a emergencia",
        alarma: true,
        items: [
          "Sangra sin parar tras presionar 10 minutos, es profunda o es por mordedura.",
        ],
      },
      {
        titulo: "Consulte pronto si",
        alarma: true,
        items: [
          "La herida se pone más roja, caliente, hinchada o duele más cada día.",
          "Sale pus o mal olor, o tiene fiebre.",
          "Los bordes de la herida se abren.",
          "La herida fue con un objeto oxidado o sucio y no tiene la vacuna antitetánica al día.",
          "Si tiene diabetes: revisar la herida a diario y no esperar.",
        ],
      },
    ],
    comparar: [
      { figura: "herida-alcohol-mal", bien: false, texto: "Alcohol, yodo, café, hierbas o polvos sobre la herida." },
      { figura: "herida-agua-bien", bien: true, texto: "Agua potable y jabón suave; secar a toques." },
      { figura: "herida-costra-mal", bien: false, texto: "Arrancar la costra o los puntos." },
      { figura: "herida-tapada-bien", bien: true, texto: "Gasa o apósito limpio que cubra los bordes." },
    ],
    practica: "Paso a paso para curarla",
    ejercicios: [
      { figura: "lavar-manos", titulo: "Lávese las manos", pasos: ["Con agua y jabón, antes y después de tocar la herida."], dosis: ["20 segundos", "Siempre"] },
      { figura: "limpiar-herida", titulo: "Limpie y seque", pasos: ["Agua potable o solución fisiológica sobre la herida.", "Seque con gasa a toques, sin frotar."], dosis: ["1 vez al día"] },
      { figura: "cambiar-aposito", titulo: "Tápela y cambie el apósito", pasos: ["Gasa limpia o apósito que cubra todos los bordes.", "Cámbielo antes si se moja o se ensucia."], dosis: ["Cada día"] },
      { figura: "revisar-herida", titulo: "Revísela en cada cura", pasos: ["Mire si está más roja, caliente o hinchada, o si sale pus.", "Si tiene diabetes, no espere: consulte."], dosis: ["En cada cura"] },
      { figura: "vacuna-tetanos", titulo: "Vacuna antitetánica", pasos: ["Si se cortó con algo sucio u oxidado, revise que la tenga al día.", "El refuerzo es cada 10 años."], dosis: ["Pregunte hoy"] },
      { figura: "sol-cicatriz", titulo: "Cicatriz a la sombra", pasos: ["Tápela o use protector solar cuando esté al sol.", "Así no se oscurece."], dosis: ["6 meses"] },
    ],
    nota: "En el trabajo: los guantes y la protección adecuada evitan la mayoría de las cortaduras. Si se corta, avise al servicio médico para curarla y registrar el accidente.",
    fuente: "OMS, Directrices mundiales para la prevención de la infección del sitio quirúrgico (2018). NICE NG125, Surgical site infections (2020). CDC, Tetanus: wound management. OMS, Higiene de las manos (2009). Cruz Roja / IFRC, Guías internacionales de primeros auxilios (2020).",
  },
  {
    clave: "posoperatorio",
    boton: "Herida posoperatoria e infección",
    titulo: "Cómo cuidar la herida después de una cirugía",
    palabras: ["postoperatorio", "posoperatorio", "postoperatoria", "herida quirúrgica", "infectada", "curas", "mano", "pulgar", "dedo", "puntos", "vendaje"],
    grupos: [
      {
        titulo: "Busque atención hoy",
        alarma: true,
        items: [
          "Si hay infección, llame ahora al equipo que le operó. Si no consigue atención hoy, acuda a urgencias.",
          "Consulte aunque no tenga fiebre si sale pus, hay mal olor, se abre la herida o aumentan el dolor, el calor, el enrojecimiento o la hinchazón.",
          "Si tiene fiebre o escalofríos, avise de inmediato. No espere al próximo control.",
        ],
      },
      {
        titulo: "Vaya a emergencias ahora",
        alarma: true,
        items: [
          "El dolor es intenso y no cede, la zona roja se extiende rápido o aparecen líneas rojas que suben por la mano o el brazo.",
          "Un dedo se pone frío, pálido o azul, pierde sensibilidad o de pronto no puede moverlo.",
          "Hay sangrado abundante, confusión, desmayo o dificultad para respirar.",
        ],
      },
    ],
    comparar: [
      { figura: "herida-alcohol-mal", bien: false, texto: "No use alcohol, agua oxigenada ni remedios caseros." },
      { figura: "herida-tapada-bien", bien: true, texto: "Mantenga el vendaje limpio y seco. Si se moja o ensucia, avise para cambiarlo." },
      { figura: "herida-costra-mal", bien: false, texto: "No apriete para sacar pus ni quite puntos, costras o férulas." },
      { figura: "mano-elevada-bien", bien: true, texto: "Apoye la mano por encima del corazón. Evite cargar peso o mojarla." },
    ],
    practica: "Cura en casa · solo si el equipo le enseñó y autorizó el cambio",
    ejercicios: [
      { figura: "lavar-manos", titulo: "Prepare el material", pasos: ["Limpie la mesa. Prepare gasas y el apósito indicado. Lávese las manos con agua y jabón."], dosis: ["20 segundos"] },
      { figura: "limpiar-herida", titulo: "Limpie con suavidad", pasos: ["Retire la gasa sin tirar. Si está pegada, consulte. Lávese las manos y use solo la solución indicada. No frote ni sumerja la herida."], dosis: ["Según su plan de curas"] },
      { figura: "herida-tapada-bien", titulo: "Cubra sin apretar", pasos: ["No toque la cara del apósito que va sobre la herida. Fíjelo, deseche el material usado en una bolsa y lávese las manos."], dosis: ["En cada cambio"] },
    ],
    nota: "Las curas por sí solas pueden ser insuficientes. El médico decidirá si necesita drenaje o antibióticos. Tome solo lo recetado, en la dosis y el horario indicados, durante el tiempo indicado. Confirme su próxima cura y control.",
    fuente: "MedlinePlus, Infecciones de heridas quirúrgicas (007645) y Cuidado de heridas quirúrgicas cerradas (000738). Leeds Teaching Hospitals NHS Trust, Post-operative advice following hand surgery.",
  },
  {
    clave: "quemaduras",
    boton: "Quemaduras leves",
    titulo: "Quemaduras leves: primeros cuidados",
    porque: [
      "El calor sigue dañando la piel unos minutos después de retirarse. Por eso el agua fresca por 20 minutos es lo que más ayuda: baja el daño, el dolor y la cicatriz.",
      "Una quemadura leve (roja, dolorosa, a veces con ampollas pequeñas) sana sola en 1 a 3 semanas si se mantiene limpia. La ampolla es un apósito natural: protege la piel de abajo.",
      "El hielo, la pasta dental, el aceite o el café no enfrían: encierran el calor, dañan más la piel y la pueden infectar.",
    ],
    grupos: [
      {
        titulo: "Primeros cuidados",
        items: [
          "Enfriar de inmediato con agua corriente fresca (no helada) por 20 minutos.",
          "Quitar anillos, reloj o ropa cerca de la quemadura antes de que se hinche, si no está pegada a la piel.",
          "No poner hielo, pasta dental, aceite, mantequilla, café ni clara de huevo.",
          "No reventar las ampollas; cubrir con una gasa limpia, suelta, sin apretar.",
          "Para el dolor, el analgésico que le indique su médico.",
        ],
      },
      {
        titulo: "Acuda a emergencia de inmediato si…",
        alarma: true,
        items: [
          "La quemadura es más grande que la palma de la mano.",
          "Es en cara, manos, pies, genitales o articulaciones.",
          "Es por electricidad o por químicos.",
          "La piel se ve blanca, negra o como cuero.",
          "Respiró humo o tiene la voz ronca.",
        ],
      },
    ],
    comparar: [
      { figura: "quemadura-hielo-mal", bien: false, texto: "Hielo, pasta dental, aceite, mantequilla, café o clara de huevo." },
      { figura: "quemadura-agua-bien", bien: true, texto: "Agua corriente fresca, no helada, por 20 minutos." },
      { figura: "ampolla-mal", bien: false, texto: "Reventar las ampollas." },
      { figura: "quemadura-gasa-bien", bien: true, texto: "Gasa limpia o plástico de cocina, suelto, sin apretar." },
    ],
    practica: "Qué hacer en el momento",
    ejercicios: [
      { figura: "enfriar-20", titulo: "Enfríe con agua", pasos: ["Agua corriente fresca sobre la quemadura, cuanto antes.", "Sirve aún en las primeras 3 horas."], dosis: ["20 minutos", "De inmediato"] },
      { figura: "quitar-anillos", titulo: "Quite anillos y reloj", pasos: ["Y la ropa cerca de la quemadura, antes de que se hinche.", "Si algo está pegado a la piel, no lo arranque."], dosis: ["Al principio"] },
      { figura: "medir-palma", titulo: "Mídala con su palma", pasos: ["Su palma con los dedos es cerca del 1 % de su piel.", "Más grande que una palma: a emergencia."], dosis: ["Para decidir"] },
      { figura: "quimico-lavar", titulo: "Si es por un químico", pasos: ["Quítese la ropa manchada y lave con mucha agua.", "Lleve a emergencia la hoja de seguridad del producto."], dosis: ["20 minutos o más", "Y a emergencia"] },
      { figura: "electricidad-cortar", titulo: "Si es por electricidad", pasos: ["Primero corte la corriente; no toque a la persona antes.", "Siempre a emergencia, aunque se vea pequeña."], dosis: ["Siempre"] },
      { figura: "i:pastilla", titulo: "Para el dolor", pasos: ["El analgésico que le indique su médico.", "No se ponga cremas ni remedios sin indicación."], dosis: ["Si duele"] },
    ],
    nota: "En el trabajo: guantes, careta y ropa de protección según la tarea. Sepa dónde está la ducha o el lavaojos de emergencia, y avise al servicio médico de toda quemadura.",
    fuente: "OMS, Quemaduras: nota descriptiva (2023). Cruz Roja / IFRC, Guías internacionales de primeros auxilios (2020). Directrices europeas de primeros auxilios ERC 2021. ISBI, Practice Guidelines for Burn Care (2016).",
  },
  {
    clave: "ansiedad",
    boton: "Ansiedad",
    titulo: "Cuando la ansiedad aprieta",
    porque: [
      "La ansiedad es la alarma del cuerpo ante un peligro. Cuando se dispara sin peligro real o no se apaga, aparecen palpitaciones, falta de aire, temblor, nudo en el estómago y pensamientos que no paran.",
      "No es debilidad ni locura: es frecuente y tiene tratamiento eficaz. Respirar lento y volver al presente le dicen al cuerpo que está a salvo.",
      "El café, las bebidas energéticas, el alcohol y dormir poco la aumentan.",
    ],
    grupos: [
      {
        titulo: "Lo que ayuda",
        items: [
          "Sentir miedo o preocupación es humano; cuando se vuelve muy fuerte o constante, también tiene tratamiento.",
          "Respiración lenta: inhalar en 4 segundos y botar el aire en 6, por 3 a 5 minutos.",
          "Volver al presente: nombrar 5 cosas que ve, 4 que toca, 3 que oye, 2 que huele y 1 que saborea.",
          "Escribir lo que le preocupa y, al lado, un pequeño paso posible para cada cosa.",
          "Moverse a diario: caminar 30 minutos baja la tensión del cuerpo.",
          "Bajar el café, las bebidas energéticas y el alcohol; dormir en horario fijo.",
          "Hablarlo con alguien de confianza: no tiene que cargarlo a solas.",
        ],
      },
      {
        titulo: "Busque ayuda",
        alarma: true,
        items: [
          "Si piensa en hacerse daño, busque ayuda hoy mismo: acuda a emergencia o llame a su médico.",
          "Si tiene dolor en el pecho, falta de aire o palpitaciones fuertes, acuda a emergencia para descartar otras causas.",
          "Si la ansiedad no le deja trabajar, dormir o estar con los suyos por más de 2 semanas, consulte: hay tratamiento eficaz.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "respiracion-46", titulo: "Respiración lenta", pasos: ["Inhale contando hasta 4 y bote el aire contando hasta 6.", "Ponga una mano en el abdomen y sienta cómo sube y baja."], dosis: ["3 a 5 minutos", "Cuando aparezca"] },
      { figura: "cinco-sentidos", titulo: "5-4-3-2-1", pasos: ["Nombre 5 cosas que ve, 4 que puede tocar, 3 que oye, 2 que huele y 1 que saborea.", "Lo trae al presente cuando la mente se acelera."], dosis: ["2 minutos"] },
      { figura: "escribir-preocupacion", titulo: "Escribir la preocupación", pasos: ["En una hoja: lo que le preocupa a la izquierda.", "A la derecha, un paso pequeño y posible para cada cosa."], dosis: ["10 minutos", "1 vez al día"] },
      { figura: "caminar", titulo: "Caminar a diario", pasos: ["Camine a paso cómodo, mejor al aire libre.", "Descarga la tensión del cuerpo."], dosis: ["30 minutos"] },
      { figura: "sin-cafe", titulo: "Menos café, más agua", pasos: ["Baje el café y evite las bebidas energéticas y el alcohol.", "Tome agua durante la jornada."], dosis: ["Desde hoy"] },
      { figura: "hablar", titulo: "No cargarlo a solas", pasos: ["Hable con alguien de confianza o con el servicio médico.", "Contar lo que siente baja la intensidad."], dosis: ["Cuando lo necesite"] },
    ],
    nota: "Estas herramientas ayudan, pero no reemplazan el tratamiento: si la ansiedad le impide trabajar o dormir, consulte.",
    fuente: "OMS, En tiempos de estrés, haz lo que importa (2020). OMS, Guía mhGAP de intervenciones para trastornos mentales (2.ª ed., 2016; actualización 2023). NICE CG113, Generalised anxiety disorder and panic disorder (2019).",
  },
  {
    clave: "animo",
    boton: "Ánimo bajo y depresión",
    titulo: "Cuando el ánimo está bajo",
    porque: [
      "La depresión es más que tristeza: es un ánimo bajo o la pérdida del gusto por las cosas que duran más de 2 semanas, con cansancio, cambios del sueño y del apetito, culpa o dificultad para concentrarse.",
      "Es frecuente y tratable. No es flojera ni falta de voluntad: la química del cerebro y las circunstancias de la vida influyen.",
      "Hacer pequeñas cosas aunque no tenga ganas ayuda a que las ganas vuelvan: primero la acción, después el ánimo.",
    ],
    grupos: [
      {
        titulo: "Pasos que ayudan",
        items: [
          "Lo que siente es real y tiene tratamiento; pedir ayuda es un paso de fuerza, no de debilidad.",
          "Mantener una rutina sencilla: levantarse, asearse y comer a horas fijas, aunque cueste.",
          "Planear cada día una actividad pequeña que antes le gustaba y hacerla, aunque no tenga ganas.",
          "Salir a la luz del sol y caminar un rato cada día.",
          "Estar en contacto con alguien de confianza; contar cómo se siente.",
          "Evitar el alcohol y otras drogas: empeoran el ánimo.",
          "Si le indicaron tratamiento, tomarlo como se lo indicaron y no dejarlo sin hablar con su médico.",
        ],
      },
      {
        titulo: "Busque ayuda",
        alarma: true,
        items: [
          "Si piensa que no vale la pena vivir o en hacerse daño, busque ayuda hoy mismo: acuda a emergencia, llame a su médico o a alguien de confianza que lo acompañe.",
          "Si la tristeza, el desgano o el no disfrutar las cosas duran más de 2 semanas, consulte al servicio médico.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Rutina sencilla", pasos: ["Levántese, aséese y coma a horas fijas.", "Aunque cueste."], dosis: ["Cada día"] },
      { figura: "calendario-checks", titulo: "Una actividad pequeña", pasos: ["Planee algo que antes le gustaba y hágalo, aunque no tenga ganas.", "Márquelo al cumplirlo."], dosis: ["1 al día"] },
      { figura: "luz-manana", titulo: "Sol y caminata", pasos: ["Salga a la luz del día y camine un rato.", "Mejora el ánimo y el sueño."], dosis: ["15 a 30 minutos"] },
      { figura: "hablar", titulo: "Estar en contacto", pasos: ["Hable con alguien de confianza.", "Cuente cómo se siente."], dosis: ["Cada día"] },
      { figura: "sin-cafe", titulo: "Sin alcohol", pasos: ["Evite el alcohol y otras drogas: empeoran el ánimo.", "Tome agua."], dosis: ["Siempre"] },
      { figura: "pastillero", titulo: "Seguir el tratamiento", pasos: ["Si le indicaron medicinas, tómelas como se las indicaron.", "No las deje sin hablar con su médico."], dosis: ["Cada día"] },
    ],
    nota: "Si piensa en hacerse daño, busque ayuda hoy mismo: acuda a emergencia o llame a su médico.",
    fuente: "OMS, Guía mhGAP de intervenciones para trastornos mentales (2.ª ed., 2016; actualización 2023). NICE NG222, Depression in adults (2022). OMS y OIT, Directrices sobre salud mental en el trabajo (2022).",
  },
  {
    clave: "sueno",
    boton: "Higiene del sueño",
    titulo: "Higiene del sueño",
    porque: [
      "Dormir lo suficiente favorece la atención y los reflejos. Reserve tiempo suficiente para dormir. La mayoría de los adultos necesita al menos 7 horas.",
      "La luz y los horarios ayudan a regular el reloj interno. Si trabaja por turnos, adapte la rutina a la hora en que realmente duerme.",
    ],
    grupos: [
      {
        items: [
          "Mantenga una hora de levantarse lo más regular posible, incluso en los días libres cuando su turno lo permita.",
          "Si duerme de día, use cortinas oscuras o un antifaz, silencie el teléfono y acuerde con su familia un horario sin interrupciones.",
          "Baje la luz y deje las pantallas que le activan al menos 30 minutos antes de acostarse.",
          "Mantenga el cuarto oscuro, fresco y silencioso. Reserve la cama para dormir y la intimidad.",
          "Evite el café, el mate, el té negro y las bebidas energéticas durante al menos las 5 horas previas a dormir. Si es sensible a la cafeína, deje pasar más tiempo.",
          "Evite usar alcohol como ayuda para dormir y evite comidas abundantes cerca de acostarse.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Horario regular", pasos: ["Mantenga una hora de levantarse regular cuando el turno lo permita."], dosis: ["Cada día"] },
      { figura: "cuarto-oscuro", titulo: "Cuarto para dormir", pasos: ["Reduzca la luz y el ruido, incluso si duerme de día."], dosis: ["Antes de dormir"] },
      { figura: "cafe-hora", titulo: "Cafeína con horario", pasos: ["Cuente desde su hora de acostarse, aunque duerma de día."], dosis: ["Evítela 5 horas antes o más"] },
    ],
    nota: "Si cabecea de día, evite conducir u operar equipos. Consulte si tiene somnolencia marcada, ronca fuerte o le observan pausas respiratorias.",
    fuente: "Asociación Brasileña del Sueño, guía de insomnio en adultos (2023). VA/DoD, guía de insomnio crónico y apnea obstructiva del sueño (2025). CDC/NIOSH, recomendaciones para el trabajo por turnos.",
  },
  {
    clave: "insomnio",
    boton: "Qué hacer ante el insomnio",
    titulo: "Qué hacer ante el insomnio",
    porque: [
      "Si le cuesta dormir, se despierta mucho o despierta antes de lo previsto y eso afecta su día, converse con su médico.",
      "La terapia cognitivo-conductual para el insomnio (TCC-I) es el tratamiento inicial recomendado para el insomnio crónico. La higiene del sueño puede acompañarla y por sí sola suele ser insuficiente.",
    ],
    grupos: [
      { titulo: "Qué puede hacer", items: [
        "Vaya a la cama cuando sienta sueño. Si sigue despierto y se frustra, salga de la cama si puede hacerlo con seguridad, haga algo tranquilo con luz tenue y regrese cuando vuelva el sueño. Evite vigilar el reloj.",
        "Lleve un diario de sueño durante una o dos semanas. Anote turnos, horas aproximadas de sueño, despertares, siestas y cómo se sintió al día siguiente.",
        "En la consulta, pregunte por la TCC-I. Ajuste el tiempo en cama solo con orientación profesional, especialmente si conduce, opera equipos o trabaja en altura.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Pida valoración si las dificultades persisten o afectan su trabajo o su vida diaria. Tres o más noches por semana durante tres meses es un criterio de insomnio crónico, junto con la afectación diurna.",
        "Consulte pronto si se queda dormido sin querer, alguien nota pausas al respirar o se despierta ahogándose. Si tiene sueño, evite conducir, operar maquinaria o trabajar en altura.",
      ] },
    ],
    fuente: "American Academy of Sleep Medicine (2021, 2026). World Sleep Society, aval de la guía conductual (2023). Asociación Brasileña del Sueño (2023). VA/DoD (2025). IMSS, guía IMSS-385-22, México.",
  },
  {
    clave: "vida-sana",
    boton: "Estilo de vida saludable",
    titulo: "Estilo de vida saludable",
    porque: [
      "La mayoría de los infartos, los derrames, la diabetes tipo 2 y varios cánceres se pueden prevenir con lo que hacemos cada día: movernos, comer bien, no fumar y dormir.",
      "No hace falta cambiar todo de una vez. Un hábito pequeño que se mantiene vale más que un gran cambio que dura una semana.",
    ],
    grupos: [
      {
        titulo: "Cada día",
        items: [
          "Moverse 150 minutos a la semana (30 minutos, 5 días): caminar rápido cuenta.",
          "Medio plato de vegetales y frutas, un cuarto de proteína y un cuarto de granos o tubérculos.",
          "Tomar agua; bajar los refrescos, jugos azucarados y la comida frita o empaquetada.",
          "Menos sal: no agregarla en la mesa y evitar embutidos y cubitos.",
          "Dormir 7 a 8 horas y cuidar los ratos con la familia y los amigos.",
        ],
      },
      {
        titulo: "Para prevenir",
        items: [
          "No fumar; si fuma, el servicio médico le ayuda a dejarlo.",
          "Si toma alcohol, poco y no todos los días; nunca antes de manejar o trabajar.",
          "Medirse la tensión, el azúcar, el colesterol y la cintura al menos una vez al año.",
          "Vacunas al día (tétanos, hepatitis B, influenza, según su edad y trabajo).",
          "Protegerse del sol con gorra, manga larga y protector solar.",
        ],
      },
    ],
    practica: "Sus hábitos de cada día",
    ejercicios: [
      { figura: "caminar", titulo: "Muévase", pasos: ["Caminar rápido, bailar o subir escaleras: todo cuenta."], dosis: ["30 minutos", "5 días a la semana"] },
      { figura: "plato-sano", titulo: "Arme su plato", pasos: ["Mitad vegetales y frutas, un cuarto proteína, un cuarto granos o tubérculos."], dosis: ["Cada comida"] },
      { figura: "i:agua", titulo: "Agua, no refresco", pasos: ["Lleve su botella de agua; deje los refrescos y jugos azucarados."], dosis: ["Todo el día"] },
      { figura: "i:cama", titulo: "Duerma bien", pasos: ["Horario fijo para acostarse y levantarse."], dosis: ["7 a 8 horas"] },
      { figura: "i:cigarro!", titulo: "Sin cigarro", pasos: ["Si fuma, el servicio médico le ayuda a dejarlo."], dosis: ["Desde hoy"] },
      { figura: "control-anual", titulo: "Chequeo anual", pasos: ["Tensión, azúcar, colesterol y cintura."], dosis: ["1 vez al año"] },
    ],
    fuente: "OMS, Directrices sobre actividad física y comportamientos sedentarios (2020). OMS, Alimentación sana: nota descriptiva (2020). OMS, HEARTS: paquete técnico para las enfermedades cardiovasculares (2018).",
  },
  // Vértigo, mareos y equilibrio (12-nov-2026, auditados por el Dr. Zamora)
  {
    clave: "vppb",
    boton: "Vértigo posicional",
    titulo: "Vértigo posicional paroxístico benigno: cuando todo gira al moverse",
    grupos: [
      {
        titulo: "Qué le pasa y cuidados",
        items: [
          "Es un vértigo corto (menos de 1 minuto) al acostarse, voltearse en la cama, mirar arriba o agacharse. No es grave y se corrige con una maniobra en el consultorio.",
          "La maniobra que le hicieron funciona en la mayoría de los casos; si el vértigo sigue o vuelve, avise: se puede repetir.",
          "Después de la maniobra puede dormir y moverse con normalidad; no hace falta dormir sentado ni usar collar.",
          "Las pastillas para el mareo no curan este vértigo: úselas solo si se las indicaron y por pocos días.",
          "Al levantarse de la cama: primero sentarse en el borde, esperar 30 segundos y luego pararse.",
          "Puede volver con los años (1 de cada 2 personas en 5 años): si se repite, consulte para repetir la maniobra.",
          "Si le indicaron vitamina D o calcio, tómelos: bajan las recaídas cuando la vitamina D está baja.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Mientras tenga vértigo: no subir a escaleras, techos ni andamios, y no manejar.",
          "Evitar tareas mirando hacia arriba por mucho tiempo o agachándose de golpe; hacerlo despacio.",
          "Si da vueltas en el trabajo: sentarse o agarrarse de algo firme, quedarse quieto y avisar.",
        ],
      },
      {
        titulo: "Consulte de inmediato si",
        alarma: true,
        items: [
          "El vértigo dura horas sin moverse, o viene con dolor de cabeza fuerte, visión doble, dificultad para hablar, debilidad o adormecimiento de un lado, o no puede caminar.",
        ],
      },
    ],
    fuente: "Bhattacharyya N y cols., Guía AAO-HNSF de vértigo posicional paroxístico benigno (actualización), Otolaryngol Head Neck Surg 2017;156(3 Supl):S1. Jeong SH y cols., Vitamina D y recurrencia del VPPB, Neurology 2020;95:e1117.",
  },
  {
    clave: "meniere",
    boton: "Ménière",
    titulo: "Enfermedad de Ménière: menos crisis, más control",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "El oído interno acumula más líquido del normal. Eso causa crisis de vértigo de 20 minutos a varias horas, con zumbido, oído tapado y baja de la audición.",
          "No es contagiosa ni pone en peligro la vida; con el tratamiento y estos cuidados, la mayoría de las personas controla sus crisis.",
        ],
      },
      {
        titulo: "Cuidados diarios",
        items: [
          "Comer con poca sal: menos de 1 cucharadita al día en total (5 g). Evitar embutidos, enlatados, cubitos, salsas y comida rápida.",
          "Repartir la sal y el agua a lo largo del día; no hacer comidas muy saladas de golpe.",
          "Limitar el café, el té negro, los refrescos de cola y el alcohol; no fumar.",
          "Dormir 7 a 8 horas y manejar el estrés: el cansancio y la tensión suelen desatar crisis.",
          "Anotar cada crisis (fecha, duración, qué comió o hizo antes) y traer la nota al control.",
          "Tomar el tratamiento como se lo indicaron, sin suspenderlo por su cuenta, y hacerse la audiometría de control.",
          "Proteger los oídos del ruido: protectores auditivos en zonas ruidosas, también fuera del trabajo.",
        ],
      },
      {
        titulo: "Si viene una crisis",
        items: [
          "Al sentir zumbido, oído tapado o el inicio del giro: sentarse o acostarse enseguida en un lugar seguro.",
          "Quedarse quieto con los ojos fijos en un punto; tomar el medicamento de rescate si se lo indicaron.",
          "No manejar ni volver a la tarea hasta que pase por completo el mareo y el cansancio que deja.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Mientras las crisis no estén controladas: no trabajar en altura, cerca de bordes, agua profunda o máquinas en movimiento, ni manejar vehículos de la empresa.",
          "Avisar al supervisor que puede tener crisis y acordar dónde sentarse y a quién llamar.",
          "Tener agua a mano y respetar los horarios de comida.",
        ],
      },
      {
        titulo: "Consulte de inmediato si",
        alarma: true,
        items: [
          "Pierde la audición de golpe, el vértigo dura más de 24 horas, se cae sin aviso o aparecen síntomas nuevos (visión doble, debilidad, dificultad para hablar).",
        ],
      },
    ],
    fuente: "Basura GJ y cols., Guía AAO-HNSF de enfermedad de Ménière, Otolaryngol Head Neck Surg 2020;162(2 Supl):S1. OMS, Reducción del consumo de sal (2023). NIOSH, Occupational noise exposure (1998).",
  },
  {
    clave: "neuritis",
    boton: "Neuritis vestibular",
    titulo: "Neuritis vestibular: recuperar el equilibrio con ejercicios",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Se inflama el nervio del equilibrio de un oído, casi siempre después de un virus. El cerebro recibe señales distintas de cada oído y por eso todo gira.",
          "No es un derrame cerebral. Con movimiento y ejercicios, el cerebro aprende a compensar y el equilibrio vuelve.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "El vértigo fuerte mejora en días; el equilibrio se recupera en semanas si el cerebro practica. Moverse temprano acelera la mejoría.",
          "Las pastillas para el mareo solo los primeros 2 a 3 días: usarlas más tiempo retrasa la recuperación.",
          "Levantarse y caminar en casa desde que pueda, con apoyo al principio; no quedarse en cama.",
          "Hacer a diario los ejercicios de equilibrio (hoja «Ejercicios de equilibrio»): 3 veces al día, 5 a 10 minutos.",
          "Hidratarse bien y tomar completo el tratamiento indicado.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Volver por etapas: primero tareas en el piso, sentado o sin riesgo de caída.",
          "No trabajar en altura, manejar ni operar máquinas hasta que el médico confirme que el equilibrio se recuperó.",
          "Evitar al principio pantallas con mucho movimiento, pasillos con poca luz y pisos irregulares o mojados.",
        ],
      },
      {
        titulo: "Acuda a emergencia si",
        alarma: true,
        items: [
          "Dolor de cabeza o de cuello intenso, visión doble, dificultad para hablar o tragar, debilidad o adormecimiento de un lado, no puede pararse ni caminar, o pierde la audición de golpe.",
        ],
      },
    ],
    fuente: "Hall CD y cols., Guía APTA de rehabilitación vestibular, J Neurol Phys Ther 2022;46:118. Strupp M y cols., Vestibulopatía unilateral aguda: criterios Bárány, J Vestib Res 2022;32:389. Edlow JA y cols., GRACE-3, Acad Emerg Med 2023;30:442.",
  },
  {
    clave: "desmayo",
    boton: "Mareo y desmayo",
    titulo: "Mareo al levantarse o sensación de desmayo: cómo prevenirlo",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Al pararse, la sangre baja a las piernas. Si la tensión no se ajusta a tiempo, llega menos sangre al cerebro: aparece mareo, vista nublada o desmayo.",
          "El calor, la falta de agua o de comida, estar de pie mucho rato y algunos medicamentos lo favorecen.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "Levantarse en dos tiempos: sentarse 30 segundos, luego pararse y esperar unos segundos antes de caminar.",
          "Tomar 2 a 3 litros de agua al día, más si hace calor o suda mucho (salvo que el médico indique otra cosa).",
          "No pasar muchas horas sin comer; desayunar antes de la jornada.",
          "Evitar el alcohol y las comidas muy abundantes, sobre todo al mediodía.",
          "Al sentir que se va a desmayar: sentarse o acostarse con las piernas elevadas; si no puede, cruzar las piernas apretando los muslos y apretar los puños.",
          "Si toma pastillas para la tensión, la próstata o para dormir, comentarlo en el control: pueden causar mareo.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "De pie mucho tiempo: mover las piernas, subir en puntas de pie y no trabar las rodillas.",
          "Con calor: un vaso de agua (250 ml) cada 15 a 20 minutos aunque no tenga sed, pausas a la sombra y ropa clara y ligera.",
          "Los primeros días en un puesto caluroso, empezar con menos carga y aumentar poco a poco.",
          "Si se marea en la tarea: suspenderla, sentarse y avisar; no seguir en altura ni manejar.",
        ],
      },
      {
        titulo: "Acuda a emergencia si",
        alarma: true,
        items: [
          "Se desmaya haciendo esfuerzo o acostado, tiene dolor en el pecho, palpitaciones fuertes o falta de aire, se golpea al caer, o se desmaya por segunda vez.",
          "Con calor: confusión, piel muy caliente, deja de sudar o vómitos.",
        ],
      },
    ],
    fuente: "Brignole M y cols., Guía ESC 2018 de síncope, Eur Heart J 2018;39:1883. NIOSH, Occupational exposure to heat and hot environments (2016).",
  },
  {
    clave: "mppp",
    boton: "Mareo persistente",
    titulo: "Mareo de todos los días: el equilibrio se puede reentrenar",
    grupos: [
      {
        titulo: "Cuidados",
        items: [
          "Es un mareo o inestabilidad casi diaria por más de 3 meses, que empeora de pie, al caminar o con mucho movimiento alrededor (supermercados, pantallas, tráfico). Es real y tiene tratamiento.",
          "Evitar lo que marea empeora el problema: exponerse poco a poco, unos minutos más cada día.",
          "Hacer los ejercicios de equilibrio indicados todos los días, aunque al principio molesten un poco.",
          "Caminar 20 a 30 minutos diarios mirando al frente y no al piso.",
          "Cuidar el sueño y el estrés; la ansiedad y el mareo se alimentan entre sí. La terapia psicológica ayuda.",
          "Si le indicaron un medicamento, tomarlo el tiempo completo: hace efecto después de varias semanas.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Con pantallas: brillo moderado, letra grande, evitar desplazamientos rápidos y aplicar la regla 20-20-20.",
          "Pedir un puesto con buena luz y menos movimiento visual alrededor mientras mejora.",
          "Seguir trabajando suele ayudar; la altura y el manejo dependen de la evaluación médica.",
        ],
      },
      {
        titulo: "Consulte pronto si",
        alarma: true,
        items: [
          "Aparecen crisis de vértigo nuevas, pérdida de audición, caídas, o tristeza y angustia que no le dejan funcionar.",
        ],
      },
    ],
    fuente: "Staab JP y cols., Criterios del mareo postural perceptual persistente, Sociedad Bárány, J Vestib Res 2017;27:191. Popkirov S, Staab JP, Stone J, Pract Neurol 2018;18:5.",
  },
  {
    clave: "cinetosis",
    boton: "Mareo en viajes",
    titulo: "Mareo en vehículos, lanchas y gabarras (cinetosis)",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Los ojos y el oído interno le dan al cerebro información distinta sobre el movimiento. Ese choque produce náuseas, sudor frío y mareo.",
          "No es una enfermedad: le pasa a casi todo el mundo en algún momento y mejora con la costumbre.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "Sentarse donde menos se mueve: adelante en el carro o autobús, en el centro y abajo en la embarcación.",
          "Mirar el horizonte o un punto fijo lejano; no leer ni usar el teléfono en el trayecto.",
          "Aire fresco en la cara; evitar olores fuertes y humo.",
          "Comida ligera antes de viajar; nada de alcohol ni comidas grasosas.",
          "El cuerpo se acostumbra con la exposición repetida: los primeros viajes son los peores.",
          "Si le indicaron pastillas para el mareo, tomarlas 30 a 60 minutos antes de salir.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Las pastillas para el mareo dan sueño: con ellas no manejar, no operar máquinas ni trabajar en altura ese día.",
          "Quien maneja casi nunca se marea: si es posible, rotar para que la persona que se marea maneje.",
          "En traslados largos por agua o tierra, pausas para salir del vehículo y tomar agua.",
        ],
      },
      {
        titulo: "Consulte si",
        alarma: true,
        items: [
          "El mareo sigue días después de bajar del vehículo o de la embarcación, o se acompaña de dolor de cabeza fuerte.",
        ],
      },
    ],
    fuente: "Golding JF, Motion sickness, Handb Clin Neurol 2016;137:371. CDC, Yellow Book: Motion sickness (2024).",
  },
  {
    clave: "vertigo-trabajo",
    boton: "Vértigo y trabajo seguro",
    titulo: "Si tiene vértigo o mareos: cómo trabajar seguro",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Un mareo de pocos segundos basta para una caída desde una escalera o para perder el control de un vehículo o una máquina.",
          "Por eso, mientras haya vértigo o mareo, primero va la seguridad: la tarea se adapta hasta que el médico confirme que se recuperó.",
        ],
      },
      {
        titulo: "Altura, manejo y máquinas",
        items: [
          "No subir a escaleras, andamios, techos, torres ni plataformas mientras tenga vértigo o mareo, ni hasta que el médico lo autorice por escrito.",
          "Tampoco trabajar cerca de fosas, tanques, bordes sin baranda ni en espacios confinados. Al volver a la altura: arnés con línea de vida y nunca solo.",
          "Con crisis de vértigo que llegan de golpe y sin aviso: no manejar hasta que estén controladas.",
          "Conductores de autobús, gandola o carga pesada: si la causa puede repetirse, se pide un año completo sin crisis antes de volver a manejar.",
          "Si siente que empieza el mareo manejando: luces de emergencia, orillarse y detenerse.",
          "No operar montacargas, grúas, sierras, prensas ni máquinas con partes en movimiento durante las crisis o con pastillas que den sueño.",
        ],
      },
      {
        titulo: "Qué hacer y a quién avisar",
        items: [
          "Preferir tareas sentado, en el piso y con apoyo firme cerca; pisos secos, ordenados y con buena luz.",
          "Avisar al supervisor y al servicio médico de su condición; usted tiene derecho a negarse a una tarea que ponga en peligro su vida (LOPCYMAT).",
          "Si aparece el vértigo en la tarea: detenerse, sentarse o sujetarse de algo firme, avisar y no reanudar hasta que pase y lo evalúen.",
          "La empresa debe adaptar temporalmente el puesto mientras se recupera (LOPCYMAT).",
        ],
      },
      {
        titulo: "Acuda a emergencia si",
        alarma: true,
        items: [
          "Se cae y se golpea la cabeza, o el vértigo viene con dolor de cabeza fuerte, visión doble, dificultad para hablar, debilidad de un lado o no puede caminar.",
        ],
      },
    ],
    fuente: "DVLA (Reino Unido), Assessing fitness to drive: neurological disorders, «Dizziness» (2025). LOPCYMAT (2005), arts. 53 y 56. Colombia, Resolución 4272 de 2021 sobre trabajo en alturas (referencia). Guías AAO-HNSF 2017 y 2020.",
  },
  ...TEMAS_OSTEOMUSCULARES,
  {
    clave: "evaluacion-preempleo",
    boton: "Preempleo · preparación para el puesto",
    titulo: "Preempleo: preparación para el puesto",
    grupos: [{ items: [
      "Explique las tareas que hará, los turnos y si el puesto incluye esfuerzo físico, ruido, calor, conducción u otras exposiciones. Informe al servicio médico si hay alguna tarea que le cueste realizar.",
      "Lleve la lista de medicamentos habituales, lentes o audífonos si los usa y los informes relacionados que le hayan pedido.",
      "Antes de iniciar las tareas, confirme la inducción de seguridad, el equipo de protección y a quién reportar un incidente o síntoma.",
    ] }],
    fuente: "OIT, Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores, serie 72.",
  },
  {
    clave: "evaluacion-periodica",
    boton: "Evaluación periódica · seguimiento de exposiciones",
    titulo: "Evaluación periódica: seguimiento de la salud en el puesto",
    grupos: [{ items: [
      "Informe cambios en turnos, productos, equipos o tareas desde el último control. Describa los síntomas que aparecen durante el turno y si mejoran en los días libres.",
      "Revise con el servicio médico qué resultados se compararán con los controles anteriores y cuándo debe repetir los exámenes de su puesto.",
      "Avise si el equipo de protección ya no ajusta bien o si un cambio en el proceso dificulta usarlo. Solicite revisión antes de volver a exponerse sin protección adecuada.",
    ] }],
    fuente: "OIT, Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores, serie 72.",
  },
  {
    clave: "evaluacion-prevacacional",
    boton: "Prevacacional · plan durante el descanso",
    titulo: "Antes de vacaciones: plan durante el descanso",
    grupos: [{ items: [
      "Organice con anticipación el tratamiento habitual y las citas que coincidan con el descanso. Si viaja, lleve sus medicamentos identificados y en cantidad suficiente.",
      "Anote los resultados, controles o referencias pendientes y confirme en qué fecha debe revisarlos o con quién comunicarse.",
      "Si está en recuperación, acuerde qué actividades puede hacer durante las vacaciones y en qué situaciones debe consultar antes del retorno.",
    ] }],
    fuente: "ZamorApp Ocupacional · orientación para el seguimiento individual.",
  },
  {
    clave: "evaluacion-postvacacional",
    boton: "Postvacacional · retorno después de vacaciones",
    titulo: "Después de vacaciones: retorno al puesto",
    grupos: [{ items: [
      "Cuente al servicio médico si durante el descanso tuvo una lesión, enfermedad o cambio de tratamiento que pueda influir en sus tareas. Lleve el informe correspondiente si lo tiene.",
      "Al volver, revise con la supervisión si cambiaron la maquinaria, el procedimiento, los turnos o el equipo de protección mientras estuvo de vacaciones.",
      "Si vuelve con síntomas o limitaciones nuevas, confirme con salud ocupacional cómo retomar las tareas que exigen fuerza, equilibrio, conducción o atención sostenida.",
    ] }],
    fuente: "ZamorApp Ocupacional · orientación para el retorno después de vacaciones.",
  },
  {
    clave: "evaluacion-egreso",
    boton: "Egreso · continuidad de los controles",
    titulo: "Egreso: continuidad de los controles de salud",
    grupos: [{ items: [
      "Solicite al servicio médico los resultados y documentos que le corresponde conservar. Verifique cómo recibirá los estudios que aún estén pendientes.",
      "Confirme si alguna exposición previa requiere seguimiento y cuál es el siguiente control. Anote los contactos para continuar la atención fuera de la empresa.",
      "Si consulta más adelante por un problema que podría relacionarse con una exposición anterior, lleve los resultados, el cargo que desempeñó y las fechas aproximadas.",
    ] }],
    fuente: "OIT, Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores, serie 72.",
  },
  {
    clave: "evaluacion-reintegro",
    boton: "Reintegro después de reposo · retorno gradual",
    titulo: "Reintegro después de reposo médico",
    grupos: [{ items: [
      "Lleve el informe del profesional tratante y explique qué movimientos, esfuerzos o tiempos de trabajo todavía le producen molestias.",
      "Acuerde con salud ocupacional qué tareas retomará primero y cuándo se reevaluará la carga, el turno o la necesidad de pausas adicionales.",
      "Si reaparecen síntomas durante una tarea, deténgase de manera segura y comuníquelo. Mantenga los controles de rehabilitación indicados.",
    ] }],
    fuente: "OIT, Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores, serie 72.",
  },
  {
    clave: "evaluacion-cambio-puesto",
    boton: "Cambio de puesto o reubicación · adaptación a tareas nuevas",
    titulo: "Cambio de puesto o reubicación: adaptación a tareas nuevas",
    grupos: [{ items: [
      "Pida la descripción de las tareas nuevas e identifique qué exigencias cambiaron, como las posturas, la duración del turno o la manipulación de peso.",
      "Verifique al iniciar que las adaptaciones acordadas estén disponibles, incluidos equipos de ayuda, mobiliario o procedimientos de apoyo.",
      "En la primera revisión, explique qué tareas pudo hacer y cuáles requieren ajustes. Aclare con el servicio médico cuándo se evaluará de nuevo el plan.",
    ] }],
    fuente: "OIT, Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores, serie 72.",
  },
];

// Temas elegidos en la URL (?tema=pausas,estres). Sin parámetro, la hoja sale con las pausas activas
export const temasBienestar = (texto: string | undefined) => {
  if (texto === undefined || texto === "") return ["pausas"];
  const validas = ["pausas", "equilibrio", ...TEMAS.map((t) => t.clave)];
  const lista = texto.split(",").filter((c) => validas.includes(c));
  return lista.length ? lista : ["pausas"];
};

export const BOTONES_BIENESTAR = [{ clave: "pausas", boton: "Pausas activas" }, { clave: "equilibrio", boton: "Ejercicios de equilibrio" }, ...TEMAS.map(({ clave, boton }) => ({ clave, boton }))];
