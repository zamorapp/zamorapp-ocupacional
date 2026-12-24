import { TALLER } from "./bienestar-taller";
// Contenido de la hoja de recomendaciones de bienestar que el médico entrega al trabajador: pausas activas (rutina
// por zona del cuerpo y frecuencia), cuidados ocupacionales (lumbalgia, cuello, várices, hernias) y salud mental
// (higiene mental, estrés, sobrecarga, acoso, inteligencia emocional, meditación, gerentes). Cada tema lleva su fuente. Antes de imprimir, el médico puede tocar cualquier texto y cambiarlo.
import { TEMAS_OSTEOMUSCULARES } from "./bienestar-osteomuscular";
import { POSTURAS } from "./bienestar-postural";
import { FICHAS_PREVENCION } from "./prevencion-salud";

export type EjercicioPausa = { figura: string; hacer: string; dosis: string };
export type ZonaPausa = { zona: string; ejercicios: EjercicioPausa[] };

export const PAUSAS = {
  intro: "Interrumpa las posturas sostenidas con cambios breves de actividad. Elija movimientos cómodos y acuerde las pausas según su tarea.",
  frecuencia: [
    { cifra: "En pantalla", texto: "por ejemplo, cambie de actividad de 5 a 10 min por hora" },
    { cifra: "Entre tareas", texto: "cambie el apoyo o camine en una zona segura" },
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
    "Las pausas permiten variar el esfuerzo. También hay que ajustar la altura, los alcances y la carga del puesto.",
    "Si trabaja sentado, alterne con tareas de pie o caminatas breves cuando sea posible.",
    "Fijar la vista en una pantalla reduce el parpadeo y seca los ojos: mirar lejos y parpadear los descansa.",
  ],
  reglas: [
    "Las repeticiones son orientativas. Muévase despacio, sin rebotes ni dolor y respire con normalidad.",
    "Si un ejercicio duele, no lo haga y avise al servicio médico. Con lesión, hernia o cirugía reciente, solo los que indique el médico.",
  ],
  fuente:
    "CCOHS, Stretching at the Workstation. HSE, Work routine and breaks. National Eye Institute, Keep Your Eyes Healthy.",
};

// Días de la semana para marcar cada pausa hecha (4 por jornada)
export const REGISTRO_PAUSAS = { dias: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"], pausas: 4 };

// Ejercicios de equilibrio (rehabilitación vestibular) con figura: «equilibrio» tiene su propio diseño, como las pausas.
// Cada ejercicio nombra su dibujo (imprimir/figuras.tsx). Las claves de ?c= empiezan con «equilibrio-».
export type EjercicioEquilibrio = { figura: string; titulo: string; pasos: string[]; dosis: string[]; nivel: "Fácil" | "Medio" };
export const EQUILIBRIO = {
  intro: "Practique solo lo que le enseñó su terapeuta. Acuerden la duración y las repeticiones. Si aparece dolor o pierde estabilidad, pare y pida ayuda.",
  frecuencia: [
    { cifra: "Antes", texto: "Despeje el piso y encienda la luz." },
    { cifra: "Durante", texto: "Use apoyo firme y tenga compañía." },
    { cifra: "Después", texto: "Anote el mareo y cuánto tardó en ceder." },
  ],
  ejercicios: [
    { figura: "cabeza-no", titulo: "Mirada fija y giro suave", pasos: ["Sentado, mire una letra a la altura de los ojos.", "Gire la cabeza un poco a cada lado sin perder la nitidez."], dosis: ["Sentado", "Sin forzar el cuello"], nivel: "Fácil" },
    { figura: "cabeza-si", titulo: "Mirada fija y gesto de «sí»", pasos: ["Sentado, mantenga la vista en la letra.", "Asienta suavemente. Si ve borroso, pare y descanse."], dosis: ["Gesto corto", "A su ritmo"], nivel: "Fácil" },
    { figura: "ojos-ab", titulo: "Mirar de un punto a otro", pasos: ["Sentado, elija dos letras a la altura de los ojos.", "Oriente la mirada y la cabeza hacia una letra y luego hacia la otra."], dosis: ["Como le enseñaron"], nivel: "Fácil" },
    { figura: "pies-juntos", titulo: "De pie con apoyo", pasos: ["Sujétese a una superficie fija, con alguien a su lado.", "Acerque los pies solo si está estable. Mantenga los ojos abiertos."], dosis: ["Con apoyo", "Sin soltar las manos"], nivel: "Medio" },
    { figura: "caminar-girando", titulo: "Caminar con supervisión", pasos: ["Solo con su terapeuta, en un pasillo libre y bien iluminado.", "Camine con apoyo. Gire la cabeza solo si se lo indican."], dosis: ["Con el terapeuta"], nivel: "Medio" },
    { figura: "sentarse-pararse", titulo: "Levantarse de la silla", pasos: ["Use una silla firme con brazos, contra la pared. Apoye ambos pies.", "Apóyese en los brazos de la silla al levantarse y al sentarse."], dosis: ["Con ayuda"], nivel: "Medio" },
  ] as EjercicioEquilibrio[],
  levantarse: [
    "Gire de lado despacio antes de incorporarse.",
    "Siéntese con los pies en el piso. Espere a sentirse estable.",
    "Póngase de pie con apoyo. Si se marea, vuelva a sentarse.",
  ],
  desmayo: "Acuéstese y eleve las piernas si puede. Si no, siéntese de inmediato. Avise y pida ayuda.",
  trabajo: [
    "Evite escaleras, andamios y bordes sin protección.",
    "No conduzca ni use máquinas hasta la valoración médica.",
    "Elija tareas a nivel del suelo con buena luz.",
    "Si vuelve el mareo, pare, siéntese y avise.",
  ],
  alarma: [
    "Dolor de cabeza súbito e intenso.",
    "Visión doble o dificultad para hablar o tragar.",
    "Debilidad o adormecimiento de un lado.",
    "Pierde el equilibrio de repente o no puede caminar.",
    "Pierde la audición de golpe.",
    "Pierde el conocimiento o se golpea la cabeza.",
  ],
  fuente:
    "APTA, rehabilitación vestibular (2022). NHS, vértigo y desmayo.",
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
  ...POSTURAS,
  ...TALLER.map(t => t.ficha),
  ...FICHAS_PREVENCION,
  {
    clave: "lumbalgia",
    boton: "Lumbalgia no traumática",
    titulo: "Cómo cuidar la espalda baja si le duele sin un golpe reciente",
    porque: [
      "El dolor lumbar puede dificultar sentarse, agacharse o levantar objetos. Muchas veces mejora al retomar poco a poco las actividades habituales.",
    ],
    grupos: [
      { titulo: "Actividad y trabajo", items: [
        "Camine a un ritmo cómodo y cambie de postura durante el día. Evite pasar largos períodos en cama.",
        "Antes de mover una carga, despeje el trayecto. Si cuesta levantarla, pida ayuda o use un equipo de transporte.",
        "Si puede levantarla con seguridad, acérquela al cuerpo. Mueva los pies para girar en lugar de torcer la espalda con el peso.",
        "Si trabaja sentado, apoye los pies y la espalda. Para descansar durante un viaje, deténgase en un lugar seguro.",
        "Si el dolor limita su trabajo, acuerde qué tareas puede alternar y cuándo revisarán la carga.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Busque atención hoy si el dolor aumenta rápido o se acompaña de fiebre o escalofríos.",
        "Acuda a emergencia si pierde fuerza en las piernas, se le adormece la zona genital o aparece dificultad para orinar o controlar la orina o las heces.",
      ] },
    ],
    comparar: [
      { figura: "levantar-mal", bien: false, texto: "Levantar el objeto lejos del cuerpo con las piernas rígidas." },
      { figura: "levantar-bien", bien: true, texto: "Flexionar un poco las rodillas y acercar el objeto al cuerpo." },
      { figura: "sentado-mal", bien: false, texto: "Mantener mucho tiempo la espalda sin apoyo." },
      { figura: "sentado-bien", bien: true, texto: "Apoyar la espalda y los pies, con la pantalla al frente." },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "basculacion", titulo: "Movimiento de pelvis", pasos: ["Boca arriba, doble las rodillas y apoye los pies.", "Acerque la cintura al suelo suavemente y relaje."], dosis: ["Respire con normalidad"] },
      { figura: "rodillas-pecho", titulo: "Rodilla al pecho", pasos: ["Boca arriba, acerque una rodilla al pecho sin tirar de ella.", "Vuelva a apoyarla y cambie de lado."], dosis: ["Una pierna a la vez"] },
      { figura: "gato-camello", titulo: "Gato y camello", pasos: ["Apoye las manos y las rodillas en una superficie firme.", "Redondee la espalda suavemente y vuelva al centro."], dosis: ["Sin forzar el cuello"] },
      { figura: "puente", titulo: "Puente", pasos: ["Boca arriba con las rodillas dobladas, apoye los pies.", "Apriete los glúteos y eleve la cadera un poco. Baje despacio."], dosis: ["Sin arquear la cintura"] },
      { figura: "brazo-pierna", titulo: "Brazo y pierna opuestos", pasos: ["Sobre manos y rodillas, mantenga el tronco estable.", "Si conserva el equilibrio, extienda un brazo y la pierna contraria."], dosis: ["Alterne los lados"] },
      { figura: "extension-pie", titulo: "Extensión de pie", pasos: ["Con los pies algo separados, apoye las manos en la cintura.", "Si se lo indicaron, inclínese un poco hacia atrás y regrese."], dosis: ["Recorrido corto"] },
    ],
    nota: "Haga solo los movimientos elegidos para usted. Si aumenta el dolor o empieza a bajar por la pierna, deténgase y consulte.",
    fuente: "MedlinePlus, dolor de espalda y trabajo. NHS, Back pain. AAOS, Spine Conditioning Program.",
  },
  {
    clave: "cuello",
    boton: "Cervicalgia",
    titulo: "Dolor de cuello y molestias en el brazo",
    porque: [
      "El dolor puede aumentar al mantener la cabeza en la misma posición. Si una molestia se extiende al brazo, indique hasta dónde llega y si afecta el uso de la mano.",
    ],
    grupos: [
      { titulo: "En el puesto de trabajo", items: [
        "Centre la pantalla, con el borde superior a la altura de los ojos o algo más bajo. Acerque el teclado y el ratón.",
        "Relaje los hombros y apoye los antebrazos. Use audífonos si necesita las manos durante una llamada.",
        "Alterne tareas y cambie de postura antes de que aparezca rigidez. Acerque el material para evitar trabajar con los brazos elevados.",
        "Si no puede girar la cabeza para ver a ambos lados, evite conducir y manejar equipos.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Consulte de inmediato si aparece hormigueo o debilidad en el brazo, se le caen objetos o le cuesta caminar o mantener el equilibrio.",
        "Acuda a emergencia si tiene rigidez intensa de cuello con fiebre y dolor de cabeza, o si le cuesta respirar o tragar.",
      ] },
    ],
    comparar: [
      { figura: "pantalla-mal", bien: false, texto: "Pantalla tan baja que obliga a inclinar el cuello." },
      { figura: "sentado-bien", bien: true, texto: "Pantalla al frente, con el borde superior a la altura de los ojos o algo más bajo." },
      { figura: "celular-mal", bien: false, texto: "Mirar el teléfono a la altura de la cintura durante mucho tiempo." },
      { figura: "celular-bien", bien: true, texto: "Acercar el teléfono a la vista y apoyar los brazos cuando pueda." },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "retraer-menton", titulo: "Mentón atrás", pasos: ["Sentado, mire al frente.", "Deslice el mentón hacia atrás sin bajar la mirada. Relaje."], dosis: ["Movimiento corto"] },
      { figura: "estirar-lado", titulo: "Inclinación lateral", pasos: ["Acerque la oreja al hombro sin levantarlo.", "Regrese al centro y cambie de lado."], dosis: ["Sin tirar con la mano"] },
      { figura: "girar-cabeza", titulo: "Giro de cabeza", pasos: ["Con los hombros relajados, mire despacio hacia un lado.", "Vuelva al frente antes de cambiar de lado."], dosis: ["Sin forzar el giro"] },
      { figura: "omoplatos", titulo: "Juntar los omóplatos", pasos: ["Deje los codos cerca del cuerpo.", "Acerque suavemente los omóplatos y relaje."], dosis: ["Sin subir los hombros"] },
      { figura: "isometrico", titulo: "Presión suave", pasos: ["Si se lo indicaron, apoye la palma en la frente.", "Haga una presión leve sin mover la cabeza y relaje."], dosis: ["Siga respirando"] },
      { figura: "hombros-atras", titulo: "Círculos de hombros", pasos: ["Deje los brazos sueltos.", "Dibuje círculos pequeños hacia atrás con los hombros."], dosis: ["A ritmo cómodo"] },
    ],
    nota: "Suspenda el ejercicio si aparece mareo, aumenta el dolor o el hormigueo se extiende. Informe qué movimiento provocó el cambio.",
    fuente: "MedlinePlus, Dolor cervical. Newcastle Hospitals, Neck pain. OSHA, Computer Workstations.",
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
          "Si sangra una várice, eleve la pierna y presione con un paño limpio. Si es abundante o no cede, acuda a emergencia. Aunque se detenga, solicite atención urgente.",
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
        "Antes de volver a esas tareas, revise con el profesional si puede hacerlas con seguridad. Si el tobillo falla, aumenta el dolor o vuelve a hincharse, deténgase y consulte.",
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
    titulo: "Cómo aplicar frío tras un golpe o esguince",
    porque: [
      "Una compresa fría puede aliviar el dolor tras una lesión leve. El alivio no indica que ya pueda volver al esfuerzo.",
    ],
    grupos: [
      { titulo: "Antes de empezar", items: [
        "Use frío solo en piel intacta con sensibilidad y circulación normales. Evítelo sobre heridas o si el frío le provoca ronchas. Si tiene dudas, consulte primero.",
      ] },
      { titulo: "Cuándo parar y pedir ayuda", alarma: true, items: [
        "Retire la compresa si la piel palidece, se vuelve azul o se mancha, o si nota ardor, dolor, hormigueo o adormecimiento.",
        "Acuda a emergencias si hay deformidad o la extremidad se enfría, cambia de color o pierde sensibilidad. Si el dolor aumenta o no puede apoyar, busque atención urgente.",
      ] },
    ],
    practica: "Aplicación paso a paso",
    ejercicios: [
      { figura: "frio-envolver", titulo: "Envuelva la compresa", pasos: ["Envuelva la bolsa fría en una toalla fina humedecida. Evite el contacto directo del hielo con la piel."], dosis: ["Con barrera de tela"] },
      { figura: "frio-aplicar", titulo: "Aplique y revise la piel", pasos: ["Apoye la compresa sin apretar. Ponga una alarma y revise el color y la sensibilidad cada 5 minutos. Retírela antes si causa molestias."], dosis: ["Hasta 10 a 15 minutos según la zona"] },
      { figura: "frio-retirar", titulo: "Retire y descanse", pasos: ["Espere hasta recuperar el color, la temperatura y la sensibilidad habituales. Si no se normalizan, consulte de inmediato."], dosis: ["Repita solo según indicación"] },
    ],
    nota: "Manténgase despierto durante la aplicación. Espere a recobrar la sensibilidad y el movimiento antes de usar herramientas o realizar tareas que exijan equilibrio.",
    fuente: "Gloucestershire Hospitals NHS, aplicación de frío y calor. NHS, esguinces y distensiones.",
  },
  {
    clave: "hernias",
    boton: "Hernia umbilical o inguinal",
    titulo: "Hernia umbilical o inguinal: cuidados en el trabajo",
    porque: [
      "Una hernia es la salida de grasa o intestino por un punto débil de la pared del abdomen: el ombligo o la ingle.",
      "Todo lo que sube la presión dentro del abdomen la empuja hacia afuera: levantar peso aguantando el aire, pujar, toser mucho o el sobrepeso.",
      "En adultos, la hernia suele persistir. La valoración médica orienta si necesita seguimiento o tratamiento quirúrgico.",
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
          "Acuerde con salud ocupacional qué tareas puede realizar mientras espera la valoración.",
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
    nota: "Acuda a emergencia si el bulto se vuelve duro, muy doloroso, cambia de color o deja de desaparecer al acostarse, o si hay vómitos o dificultad para expulsar gases. No lo fuerce hacia dentro.",
    fuente: "MedlinePlus y NHS, Hernia. HSE, Good handling technique.",
  },
  {
    clave: "viral-respiratorio",
    boton: "Cuadro viral respiratorio",
    titulo: "Cuadro viral respiratorio: cuidados y prevención",
    porque: ["La tos, la congestión y el dolor de garganta pueden deberse a distintos virus respiratorios. Con los síntomas por sí solos puede ser difícil saber cuál es."],
    grupos: [{ items: [
      "Descanse y tome líquidos. Evite automedicarse con antibióticos. Si tiene mayor riesgo de complicaciones, consulte pronto por la posibilidad de influenza o COVID-19.",
      "Permanezca en casa y reduzca el contacto con otras personas. En general, vuelva cuando los síntomas lleven al menos 24 horas mejorando y durante ese tiempo no haya tenido fiebre ni usado medicamentos para bajarla. Siga las indicaciones específicas de su servicio médico.",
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
      "Para el lavado nasal use agua estéril, destilada o hervida y enfriada. El agua del grifo sin tratar no es apta para este uso.",
      "Consulte si los síntomas interfieren con el sueño o el trabajo, o si hay tos persistente o silbidos. Si tras un lavado aparece fiebre, dolor de cabeza, confusión o vómitos, busque atención inmediata.",
    ] }],
    nota: "Si tiene dificultad marcada para respirar o hinchazón de labios o lengua, acuda a emergencia.",
    fuente: "NHS, Allergic rhinitis. CDC, How to Safely Rinse Sinuses.",
  },
  {
    clave: "polvo-quimicos",
    boton: "Síntomas por polvo o químicos",
    titulo: "Polvo y químicos en el trabajo: alergia e irritación",
    porque: ["Los polvos, vapores y aerosoles pueden irritar la nariz, los ojos y las vías respiratorias. Algunos productos también pueden causar sensibilización o agravar el asma."],
    grupos: [{ items: [
      "Avise a su supervisor y al servicio médico si los síntomas aparecen con una tarea o mejoran en los días libres. Anote el producto, la tarea y el horario. Lleve la ficha de datos de seguridad si está disponible.",
      "Pida que revisen cómo eliminar el agente, sustituirlo o extraerlo donde se genera. Use la protección adecuada para la tarea. Puede presentar síntomas incluso con protección.",
      "Si aparece tos, silbidos o presión en el pecho al trabajar, solicite evaluación médica temprana. Ante una exposición aguda, aléjese a una zona segura y siga el procedimiento de emergencia del lugar.",
    ] }],
    nota: "Si presenta dificultad importante para respirar, desmayo o hinchazón de la cara, acuda a emergencia.",
    fuente: "CDC/NIOSH, Work-related Asthma y Preventing Work-related Asthma.",
  },
  {
    clave: "higiene",
    boton: "Higiene mental",
    titulo: "Cómo cuidar su salud mental cada día",
    porque: [
      "Dormir, comer con regularidad y compartir tiempo con otras personas pueden ayudarle a sobrellevar días difíciles.",
      "Un buen punto de partida es identificar qué momento del turno le cuesta más y qué apoyo necesita.",
      "El cuidado diario también incluye pedir cambios cuando la jornada interfiere con su salud.",
    ],
    grupos: [
      {
        items: [
          "Adapte los horarios de comida, sueño y descanso a su turno.",
          "Reserve tiempo para una actividad que disfrute, como oír música o cuidar sus plantas.",
          "Si las noticias le inquietan, limite cuándo las revisa y silencie los avisos al descansar.",
          "Muévase a su ritmo. Una caminata breve en un lugar seguro cuenta.",
          "Si le resulta útil, anote algo que agradezca del día.",
          "Si recibe otra tarea urgente, pregunte qué puede dejar para después.",
          "Cuando algo salga mal, describa qué ocurrió y piense qué le ayudaría la próxima vez.",
          "Fije una meta pequeña y elija cuándo comenzar.",
          "Acuerde con alguien de confianza un momento para conversar sin interrupciones.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Rutina de turno", pasos: ["Anote a qué hora termina y cuándo podrá dormir.", "Reserve ese intervalo para descansar."], dosis: ["Al planificar la semana"] },
      { figura: "musica", titulo: "Tiempo propio", pasos: ["Elija algo que le guste.", "Reserve unos minutos en su agenda."], dosis: ["Un rato breve", "Cuando pueda"] },
      { figura: "gratitud", titulo: "Momentos agradables", pasos: ["Anote algo que le haya hecho sentir bien.", "Puede ser el apoyo de un compañero."], dosis: ["Si le resulta útil", "Al cerrar el día"] },
      { figura: "luz-manana", titulo: "Movimiento", pasos: ["Si puede, salga a caminar con luz de día.", "Busque sombra y un ritmo cómodo."], dosis: ["Según su capacidad", "Poco a poco"] },
      { figura: "limites-no", titulo: "Poner límites", pasos: ["«Si hago esto ahora, el otro pedido quedará pendiente».", "Pregunte qué tarea tiene prioridad."], dosis: ["Cuando lo necesite"] },
      { figura: "metas-escalera", titulo: "Metas pequeñas", pasos: ["Divida el objetivo en acciones concretas.", "Elija la primera y revise cómo le fue."], dosis: ["Un paso a la vez"] },
    ],
    nota: "Consulte si pierde interés en lo que disfruta o si el malestar interfiere con su descanso o sus actividades.",
    fuente: "NIMH, El cuidado de su salud mental. OMS, La salud mental en el trabajo.",
  },
  {
    clave: "meditacion",
    boton: "Meditación",
    titulo: "Meditación y atención plena",
    porque: [
      "En la atención plena, usted elige una sensación, un sonido o un objeto y vuelve a prestarle atención cada vez que se distrae.",
      "A algunas personas les ayuda a manejar la tensión. En otras puede aumentar la angustia.",
      "Pruebe en un lugar seguro durante una pausa, lejos de vehículos y equipos en movimiento.",
    ],
    grupos: [
      {
        items: [
          "Elija una pausa tranquila. Nunca practique mientras conduce, opera maquinaria o vigila un proceso.",
          "Siéntese con los pies apoyados y la espalda cómoda. Puede mantener los ojos abiertos.",
          "Observe cómo entra y sale el aire a su ritmo, sin forzar ni aguantar la respiración.",
          "Si se distrae, reconozca el pensamiento y vuelva al ejercicio sin reproches.",
          "Si concentrarse en el cuerpo le incomoda, elija un sonido o un objeto cercano.",
          "Pruebe prestar atención a la textura y el sabor de un alimento durante una comida.",
          "Empiece con un momento breve. Repita solo si le resulta cómodo.",
          "Si aparecen recuerdos dolorosos, angustia o sensación de desconexión, deténgase y pida apoyo.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "postura-meditar", titulo: "Postura cómoda", pasos: ["Apoye los pies y descanse las manos sobre los muslos.", "Dirija la mirada a un punto fijo."], dosis: ["Una pausa breve", "En un sitio seguro"] },
      { figura: "contar-10", titulo: "Contar sin forzar", pasos: ["Cuente cada respiración natural hasta diez.", "Si pierde la cuenta, vuelva a empezar."], dosis: ["A su ritmo"] },
      { figura: "volver-respiracion", titulo: "Recuperar la atención", pasos: ["Observe cuándo se distrae.", "Vuelva al aire que entra y sale o a un sonido."], dosis: ["Cuando se distraiga"] },
      { figura: "recorrido-cuerpo", titulo: "Recorrido del cuerpo", pasos: ["Note el contacto de los pies con el piso.", "Si está cómodo, dirija la atención a las manos."], dosis: ["Sin forzar", "Puede detenerse"] },
      { figura: "comer-atento", titulo: "Comer con atención", pasos: ["Observe el color y la textura de la comida.", "Deje el teléfono a un lado."], dosis: ["En una comida"] },
      { figura: "calendario-checks", titulo: "Encontrar su ritmo", pasos: ["Anote cómo se siente después de practicar.", "Así podrá decidir si desea repetirlo."], dosis: ["Al terminar"] },
    ],
    nota: "Si el malestar persiste, consulte. Mantenga la atención y el tratamiento que haya acordado con su profesional.",
    fuente: "NCCIH, Meditación y atención plena. OMS, En tiempos de estrés, haz lo que importa.",
  },
  {
    clave: "estres",
    boton: "Manejo del estrés",
    titulo: "Manejo del estrés",
    porque: [
      "El estrés es una respuesta a una exigencia. Puede notar tensión muscular, irritabilidad o dificultad para concentrarse.",
      "Si se prolonga, puede alterar el sueño y el apetito o causar molestias físicas.",
      "Una carga excesiva o instrucciones contradictorias requieren revisar cómo está organizado el trabajo.",
    ],
    grupos: [
      {
        items: [
          "Cuando pueda hacer una pausa segura, apoye los pies y respire a un ritmo cómodo.",
          "Anote qué ocurrió justo antes de sentir tensión. Observe si se repite en ciertos turnos o tareas.",
          "Elija las prioridades del día y confirme con su supervisor qué puede esperar.",
          "Proteja su horario de sueño y deje las pantallas antes de acostarse.",
          "Si le es posible, dedique unos minutos a caminar o a otra actividad que disfrute.",
          "Evite usar alcohol, tabaco o bebidas energéticas para sobrellevar la jornada.",
          "Comparta sus preocupaciones con alguien de confianza y pida una ayuda concreta.",
          "Acuerde cómo atender urgencias fuera del turno y cuándo puede desconectarse.",
          "Pida orientación si la tensión persiste o le cuesta descansar o concentrarse.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "respiracion-46", titulo: "Respiración suave", pasos: ["Si le resulta cómodo, tome aire contando hasta cuatro y suéltelo contando hasta seis.", "Si se marea, vuelva a respirar normalmente."], dosis: ["A su ritmo", "En un sitio seguro"] },
      { figura: "tres-prioridades", titulo: "Tres prioridades", pasos: ["Anote las tres tareas más importantes.", "Confirme el orden con quien coordina el turno."], dosis: ["Al comenzar"] },
      { figura: "cambiar-o-no", titulo: "Lo que puede cambiar", pasos: ["Separe lo que puede resolver de lo que requiere apoyo.", "Anote a quién se lo planteará."], dosis: ["Cuando haga falta"] },
      { figura: "caminar", titulo: "Movimiento", pasos: ["Elija un recorrido seguro y camine a un ritmo cómodo.", "Ajuste el tiempo según cómo se sienta."], dosis: ["Pausas breves", "Cuando sea posible"] },
      { figura: "hablar", titulo: "Pedir ayuda", pasos: ["Explique qué parte del trabajo le preocupa.", "Pida apoyo para una tarea concreta."], dosis: ["Cuando lo necesite"] },
      { figura: "desconectar", titulo: "Desconectarse", pasos: ["Acuerde un canal para urgencias.", "Silencie el resto de las notificaciones al descansar."], dosis: ["Fuera del turno"] },
    ],
    nota: "Si la tensión le impide realizar una tarea con seguridad, deténgase en cuanto sea seguro y solicite apoyo.",
    fuente: "OMS, Estrés, La salud mental en el trabajo y En tiempos de estrés, haz lo que importa.",
  },
  {
    clave: "sobrecarga",
    boton: "Sobrecarga de trabajo",
    titulo: "Si se siente agobiado por el trabajo",
    porque: [
      "Puede haber sobrecarga cuando las tareas superan el tiempo, el personal o los recursos disponibles.",
      "El estrés laboral prolongado puede acompañarse de agotamiento, distanciamiento del trabajo y sensación de rendir menos.",
      "Estos síntomas también tienen otras causas. Conviene consultar y revisar a la vez cómo se organiza el trabajo.",
    ],
    grupos: [
      {
        items: [
          "Anote las tareas pendientes, sus plazos y el tiempo que requiere hacerlas de forma segura.",
          "Lleve la lista a su supervisor. Acuerden qué se atiende primero y qué tarea se puede reasignar.",
          "Divida una tarea compleja en pasos e identifique qué equipo o ayuda falta para realizarla.",
          "Si las horas extra le impiden recuperarse, solicite revisar el horario y los relevos.",
          "Coordine las pausas con su equipo para mantener cubiertas las tareas de vigilancia o atención continua.",
          "Al terminar el turno, deje constancia de pendientes y riesgos para el relevo.",
          "Consulte si nota cansancio persistente, irritabilidad o dificultad para concentrarse.",
          "Fije una fecha para revisar con el equipo si los ajustes funcionaron.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "matriz", titulo: "Ordenar lo pendiente", pasos: ["Marque lo urgente y lo que puede esperar.", "Señale las tareas que requieren apoyo."], dosis: ["Al iniciar el turno"] },
      { figura: "hablar", titulo: "Acordar prioridades", pasos: ["«Para terminar ambas tareas necesito un relevo».", "Pregunte qué recurso está disponible."], dosis: ["Si se acumulan tareas"] },
      { figura: "metas-escalera", titulo: "Pasos pequeños", pasos: ["Divida el trabajo en pasos concretos.", "Confirme que cuenta con lo necesario."], dosis: ["Antes de comenzar"] },
      { figura: "pausa-reloj", titulo: "Respetar las pausas", pasos: ["Coordine con quien cubrirá su puesto.", "Aproveche la pausa para comer y descansar."], dosis: ["En cada jornada"] },
      { figura: "cerrar-jornada", titulo: "Entregar el turno", pasos: ["Anote lo pendiente y los riesgos detectados.", "Confirme que el relevo recibió la información."], dosis: ["En la entrega", "Antes de salir"] },
      { figura: "bateria", titulo: "Señales de agotamiento", pasos: ["Observe si sigue exhausto o le cuesta atender tareas conocidas.", "Consulte al servicio médico si le ocurre."], dosis: ["Pida apoyo a tiempo"] },
    ],
    nota: "Si la fatiga compromete su seguridad, interrumpa la tarea de forma segura, avise y solicite relevo.",
    fuente: "OMS, La salud mental en el trabajo y Desgaste profesional en la CIE-11. NIMH, El cuidado de su salud mental.",
  },
  {
    clave: "acoso",
    boton: "Acoso laboral",
    titulo: "Acoso laboral y opciones para pedir apoyo",
    porque: [
      "Una amenaza, humillación o conducta sexual no deseada merece atención aunque haya ocurrido una sola vez.",
      "Estas situaciones pueden afectar el sueño, el ánimo y la seguridad durante la jornada.",
      "Puede pedir orientación sin tener que decidir primero cómo se clasifica legalmente lo ocurrido.",
    ],
    grupos: [
      {
        titulo: "Cómo reconocerlo",
        items: [
          "Insultos, amenazas, burlas o humillaciones en persona o en mensajes de trabajo.",
          "Aislamiento deliberado, ocultamiento de información necesaria o tareas imposibles usadas para intimidar.",
          "Comentarios sexuales no deseados, presión para aceptar encuentros o contacto físico sin consentimiento.",
          "Represalias contra quien comunica lo sucedido o apoya a la persona afectada.",
        ],
      },
      {
        titulo: "Qué hacer",
        items: [
          "Si hay peligro inmediato, aléjese si puede hacerlo con seguridad y pida ayuda de emergencia.",
          "Cuando sea seguro, anote fecha, lugar, qué ocurrió y quién estaba presente. Guarde los mensajes de forma privada.",
          "Consulte el canal de denuncia de su empresa, Recursos Humanos o el Comité de Seguridad y Salud Laboral.",
          "Si el responsable del canal está implicado, busque otra vía de apoyo, como un delegado de prevención.",
          "Pida información sobre protección frente a represalias y atención médica o psicológica.",
          "Si fue testigo, escuche sin juzgar y evite difundir detalles o mensajes privados.",
        ],
      },
    ],
    practica: "Qué hacer, paso a paso",
    ejercicios: [
      { figura: "anotar-hechos", titulo: "Registrar los hechos", pasos: ["Anote lo que vio u oyó y cuándo ocurrió.", "Guarde los mensajes sin reenviarlos a grupos."], dosis: ["Si es seguro"] },
      { figura: "denunciar", titulo: "Elegir un canal seguro", pasos: ["Pregunte cómo comunicar lo ocurrido en privado.", "Solicite constancia del reporte y sepa con quién dar seguimiento."], dosis: ["Cuando esté a salvo"] },
      { figura: "hablar", titulo: "Buscar apoyo", pasos: ["Pida a alguien de confianza que lo acompañe.", "Consulte si el malestar afecta su salud."], dosis: ["Cuando lo necesite"] },
    ],
    nota: "Su seguridad va primero. No se exponga para reunir pruebas ni confronte a la persona si teme una agresión.",
    fuente: "OIT, Convenio 190, arts. 1, 3 y 10, como referencia internacional. Acas, orientación ante el acoso laboral.",
  },
  {
    clave: "emocional",
    boton: "Inteligencia emocional",
    titulo: "Inteligencia emocional",
    porque: [
      "Reconocer una emoción puede darle tiempo para decidir cómo responder.",
      "Ante una discusión, fíjese en las señales que nota primero, como tensar la mandíbula o subir el tono de voz.",
      "Cuando sea seguro conversar, escuchar y pedir un cambio concreto puede facilitar un acuerdo.",
    ],
    grupos: [
      {
        items: [
          "Ponga nombre a lo que siente, por ejemplo, rabia, temor o frustración.",
          "Antes de contestar un mensaje difícil, haga una pausa y vuelva a leerlo.",
          "Si necesita tiempo, proponga cuándo retomar la conversación en un lugar apropiado.",
          "Deje que la otra persona termine. Resuma lo que entendió y pregunte si es correcto.",
          "Pregunte qué necesita en lugar de suponer lo que está pensando.",
          "Describa un hecho y una petición. «Cuando cambie el turno, necesito que me avise con tiempo».",
          "Si le sirve, anote la situación, su respuesta y qué probaría la próxima vez.",
          "Reconozca una acción concreta de un compañero y explique en qué le ayudó.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "nombrar-emocion", titulo: "Ponerle nombre", pasos: ["Observe qué nota en su cuerpo.", "Elija una palabra para describir lo que siente."], dosis: ["Cuando lo note"] },
      { figura: "contar-10", titulo: "Hacer una pausa", pasos: ["Respire a su ritmo y cuente hasta diez si le ayuda.", "Si necesita más tiempo, acuerde cuándo volver a hablar."], dosis: ["Antes de responder"] },
      { figura: "escuchar", titulo: "Escuchar", pasos: ["Permita que la otra persona termine.", "«Entendí que le preocupa el horario. ¿Es así?»."], dosis: ["Al conversar"] },
      { figura: "yo-mensaje", titulo: "Pedir un cambio", pasos: ["«Cuando ocurre esto, me siento…».", "«Para la próxima, necesito…»."], dosis: ["En los desacuerdos"] },
      { figura: "gratitud", titulo: "Diario de emociones", pasos: ["Anote qué ocurrió, cómo se sintió y qué le ayudó."], dosis: ["Unos minutos", "Si le resulta útil"] },
      { figura: "estrella", titulo: "Reconocer el apoyo", pasos: ["Agradezca una acción concreta.", "«Gracias por avisarme del cambio de turno»."], dosis: ["Al recibir ayuda"] },
    ],
    nota: "Si hay amenazas, priorice ponerse a salvo y pedir ayuda. Si el malestar afecta su vida diaria, consulte.",
    fuente: "OMS, En tiempos de estrés, haz lo que importa y La salud mental en el trabajo.",
  },
  {
    clave: "gerentes",
    boton: "Para gerentes",
    titulo: "Cómo apoyar al equipo durante la jornada",
    porque: [
      "Las decisiones sobre personal, plazos y turnos influyen en la salud del equipo.",
      "Un cambio en el rendimiento puede tener muchas causas. Converse en privado y pregunte por los obstáculos del trabajo.",
      "Como supervisor, puede ajustar las tareas y facilitar apoyo profesional. La evaluación clínica corresponde al personal de salud.",
    ],
    grupos: [
      {
        titulo: "Su salud",
        items: [
          "Acuerde con su médico qué controles necesita según sus antecedentes y exposiciones.",
          "Planifique relevos que también le permitan descansar.",
          "Reserve una pausa para comer y moverse cuando sea posible.",
          "Al delegar, indique qué se necesita, para cuándo y con qué recursos cuenta la persona.",
          "Defina el objetivo y la duración de las reuniones. Reserve tiempo para trabajo sin interrupciones.",
        ],
      },
      {
        titulo: "Su equipo",
        items: [
          "Revise la carga y los recursos antes de asignar más tareas.",
          "Reconozca logros concretos y converse en privado sobre lo que debe corregirse.",
          "Pregunte qué dificulta el trabajo. Escuche la respuesta sin pedir diagnósticos ni informes clínicos.",
          "Aclare cómo gestionar urgencias y qué comunicaciones pueden esperar al siguiente turno.",
          "Ofrezca contactar a salud ocupacional si la persona refiere malestar o dificultades para trabajar.",
          "Acuerden un ajuste concreto, quién lo realizará y cuándo comprobarán si ha funcionado.",
          "Ante un reporte de maltrato, siga el procedimiento de protección y cuide la privacidad de las personas implicadas.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "control-anual", titulo: "Su control de salud", pasos: ["Revise sus riesgos con el servicio médico.", "Anote el próximo control acordado."], dosis: ["Según su evaluación"] },
      { figura: "delegar", titulo: "Delegar con claridad", pasos: ["Aclare tarea, plazo y recursos.", "Confirme que la persona puede cumplirlos de forma segura."], dosis: ["Al asignar una tarea"] },
      { figura: "reunion-corta", titulo: "Reuniones breves", pasos: ["Defina el objetivo y la hora de cierre.", "Anote acuerdos y responsables."], dosis: ["En cada reunión"] },
      { figura: "hablar", titulo: "Conversar en privado", pasos: ["«¿Qué parte del turno le cuesta más?».", "Escuche y acuerden una acción concreta."], dosis: ["Con regularidad"] },
      { figura: "estrella", titulo: "Reconocer el trabajo", pasos: ["Describa en qué ayudó una acción.", "Haga las correcciones en privado y con respeto."], dosis: ["En el momento oportuno"] },
      { figura: "desconectar", titulo: "Proteger el descanso", pasos: ["Deje los mensajes de rutina para el siguiente turno.", "Organice la atención de urgencias."], dosis: ["En cada relevo"] },
    ],
    nota: "Si una tarea supone peligro inmediato, interrúmpala de forma segura y active el procedimiento de emergencia.",
    fuente: "OMS, La salud mental en el trabajo. OIT, Convenio 190, art. 10, como referencia internacional.",
  },
  // ===== Biblioteca 06-nov (Cesar): más afecciones musculoesqueléticas, heridas y piel, salud mental y estilo de vida
  {
    clave: "escoliosis",
    boton: "Escoliosis",
    titulo: "Escoliosis en adultos y actividad diaria",
    porque: [
      "La escoliosis es una curvatura lateral de la columna. El ejercicio puede ayudarle a moverse con menos dolor, aunque la curva se mantenga.",
    ],
    grupos: [
      { titulo: "Cómo adaptar sus actividades", items: [
        "Elija una actividad que tolere, como caminar. Acuerde con fisioterapia qué ejercicios se adaptan a su curva y sus síntomas.",
        "En tareas sentadas, apoye los pies y la espalda. Coloque los materiales al frente y cambie de postura con frecuencia.",
        "Al transportar objetos, reduzca el peso, manténgalo cerca del cuerpo y use ayudas si las necesita.",
        "Pida una revisión si cambia la forma de su espalda o si el dolor se extiende a la pierna o limita sus actividades.",
      ] },
      { titulo: "Cuándo acudir a emergencia", alarma: true, items: [
        "Busque atención inmediata si nota debilidad nueva en ambas piernas, pérdida de sensibilidad entre las piernas o cambios al orinar o controlar las heces.",
      ] },
    ],
    comparar: [
      { figura: "morral-mal", bien: false, texto: "Cargar todo el peso sobre un solo hombro." },
      { figura: "morral-bien", bien: true, texto: "Ajustar las dos correas y llevar solo lo necesario." },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "gato-camello", titulo: "Gato y camello", pasos: ["Apoye las manos y las rodillas.", "Redondee suavemente la espalda y regrese al centro."], dosis: ["Movimiento cómodo"] },
      { figura: "puente", titulo: "Puente", pasos: ["Boca arriba, doble las rodillas y apoye los pies.", "Eleve un poco la cadera y descienda con control."], dosis: ["Sin arquear la espalda"] },
      { figura: "brazo-pierna", titulo: "Brazo y pierna opuestos", pasos: ["Con las manos y rodillas apoyadas, estabilice el tronco.", "Extienda el brazo y la pierna contraria solo si mantiene el equilibrio."], dosis: ["Según su plan"] },
    ],
    nota: "Estos son ejemplos. Su fisioterapeuta le indicará qué movimientos practicar y de qué lado. Pare si el dolor aumenta.",
    fuente: "NHS, Scoliosis · Treatment in adults y Back pain. HSE, Manual handling at work.",
  },
  {
    clave: "rodilla",
    boton: "Dolor de rodilla",
    titulo: "Dolor de rodilla al caminar, agacharse o subir escaleras",
    porque: [
      "La rodilla puede doler por distintas causas. Para elegir el ejercicio importa saber si puede apoyarla, si se hincha y en qué movimiento falla.",
    ],
    grupos: [
      { titulo: "Cuidados", items: [
        "Si puede apoyar con seguridad, empiece con trayectos cortos en terreno plano. Ajuste el recorrido si después aumenta la hinchazón.",
        "Para fortalecer el muslo, siga los ejercicios indicados para su lesión. Use calzado firme que se ajuste bien.",
      ] },
      { titulo: "En el trabajo", items: [
        "Alterne tareas de pie y sentado. Adapte la altura de los materiales para reducir el tiempo de rodillas o en cuclillas.",
        "Use el pasamanos. Si la rodilla falla, evite escaleras, alturas y traslados de peso hasta que le evalúen.",
      ] },
      { titulo: "Cuándo buscar atención urgente", alarma: true, items: [
        "Busque ayuda hoy si la rodilla se traba, cede, se hincha mucho o no puede apoyar.",
        "Acuda a emergencia si se deforma, el pie se enfría o pierde sensibilidad, o si la rodilla está roja y caliente con fiebre.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "cuadriceps-isometrico", titulo: "Activar el muslo", pasos: ["Apoye la pierna sobre una toalla enrollada bajo la rodilla.", "Contraiga el muslo presionando suavemente la toalla. Relaje."], dosis: ["Sin forzar la rodilla"] },
      { figura: "elevar-pierna", titulo: "Elevar la pierna", pasos: ["Boca arriba, doble una rodilla y apoye el pie.", "Si puede mantener recta la otra pierna, elévela un poco y baje despacio."], dosis: ["Sin peso adicional"] },
      { figura: "extension-sentado", titulo: "Extensión sentado", pasos: ["Siéntese en una silla estable.", "Enderece la rodilla hasta donde le resulte cómodo. Baje lentamente."], dosis: ["Sin bloquearla"] },
      { figura: "sentarse-pararse", titulo: "Sentarse y levantarse", pasos: ["Coloque una silla firme contra la pared.", "Levántese y vuelva a sentarse con control. Use los brazos si hace falta."], dosis: ["Con apoyo seguro"] },
      { figura: "escalon", titulo: "Subir un escalón", pasos: ["Practique solo si ya le autorizaron y la rodilla está estable.", "Use un escalón bajo y el pasamanos. Siga la secuencia que le enseñaron."], dosis: ["Con supervisión inicial"] },
      { figura: "bicicleta-fija", titulo: "Bicicleta fija", pasos: ["Si le autorizaron a pedalear, ajuste el asiento y empiece con poca resistencia.", "Aumente el tiempo solo si lo tolera."], dosis: ["Progreso gradual"] },
    ],
    nota: "Si la rodilla se hincha más, se traba o se siente inestable, deténgase. Revise su plan antes de retomar esos movimientos.",
    fuente: "MedlinePlus, Dolor de rodilla. NHS, Knee pain. AAOS, Knee Conditioning Program.",
  },
  {
    clave: "hombro",
    boton: "Omalgia · dolor de hombro sin golpe reciente",
    titulo: "Dolor de hombro sin golpe reciente",
    porque: [
      "Anote si la molestia aparece al vestirse, alcanzar una herramienta o dormir sobre ese lado. Esa información ayuda a elegir qué movimientos adaptar.",
    ],
    grupos: [
      { titulo: "En el trabajo y en casa", items: [
        "Si le autorizaron mover el hombro, úselo suavemente en las actividades que tolere. Respete cualquier indicación de inmovilización.",
        "Acerque los materiales y ajuste la altura de trabajo. Al levantar un objeto permitido, mantenga los codos cerca del cuerpo.",
        "Si un alcance o un empuje provoca dolor, reduzca el esfuerzo o cambie de tarea. Apoye el antebrazo en una almohada al descansar.",
        "Pida revisión si el dolor sigue interrumpiendo el sueño o impide las actividades habituales.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Llame a emergencias ante dolor repentino de hombro con presión en el pecho, sudor frío o falta de aire.",
        "Busque atención urgente si no puede mover el brazo, pierde sensibilidad o tiene fiebre con hinchazón y enrojecimiento.",
      ] },
    ],
    comparar: [
      { figura: "brazos-arriba-mal", bien: false, texto: "Mantener los brazos elevados para alcanzar el material." },
      { figura: "plataforma-bien", bien: true, texto: "Ajustar la altura con equipos autorizados y trabajar cerca del cuerpo." },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "pendulo", titulo: "Péndulo", pasos: ["Apoye la mano sana en una mesa firme.", "Inclínese un poco y deje colgar el otro brazo. Trace círculos pequeños."], dosis: ["Sin peso"] },
      { figura: "pared-dedos", titulo: "Dedos en la pared", pasos: ["De frente a la pared, apoye los dedos.", "Deslícelos hacia arriba hasta una altura cómoda y vuelva despacio."], dosis: ["Sin elevar el hombro"] },
      { figura: "rotacion-externa", titulo: "Rotación hacia afuera", pasos: ["Doble el codo y manténgalo junto al cuerpo.", "Gire el antebrazo hacia afuera y vuelva con control."], dosis: ["Sin resistencia adicional"] },
      { figura: "omoplatos", titulo: "Juntar los omóplatos", pasos: ["Relaje los hombros y acerque los codos al cuerpo.", "Acerque suavemente los omóplatos y suelte."], dosis: ["Movimiento corto"] },
      { figura: "brazo-cruzado-g", titulo: "Brazo cruzado", pasos: ["Si se lo indicaron, acerque el brazo al pecho.", "Sostenga el brazo con la otra mano sin empujar el codo."], dosis: ["Sin rebotes"] },
      { figura: "baston", titulo: "Elevación con ayuda", pasos: ["Tome un bastón ligero con las dos manos.", "Use el brazo sano como ayuda hasta la altura permitida. Baje despacio."], dosis: ["Solo si le autorizaron"] },
    ],
    nota: "Siga la selección de ejercicios y la carga indicadas. Si le operaron, use el plan de su cirujano. Deténgase si aumenta el dolor o pierde fuerza.",
    fuente: "MedlinePlus, Dolor de hombro. NHS, Shoulder pain. AAOS, Rotator Cuff and Shoulder Conditioning Program.",
  },
  {
    clave: "muneca",
    boton: "Muñeca y túnel carpiano",
    titulo: "Síndrome del túnel carpiano y cuidado de la mano",
    porque: [
      "La presión sobre el nervio mediano en la muñeca puede causar hormigueo en el pulgar, el índice, el dedo medio y parte del anular. Los síntomas pueden despertarle por la noche.",
    ],
    grupos: [
      { titulo: "Cómo reducir el esfuerzo", items: [
        "Mantenga la muñeca alineada con el antebrazo y acerque el ratón. Evite apoyar la muñeca en el borde de la mesa.",
        "Alterne las tareas que exigen apretar fuerte o flexionar la muñeca repetidamente. Pida revisar las herramientas que vibran.",
        "Si le indicaron una férula nocturna, úsela con la muñeca recta. Consulte si aprieta, deja marcas o aumenta el adormecimiento.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Pida revisión pronto si el adormecimiento persiste, pierde fuerza en el pulgar o se le caen objetos.",
        "Busque atención urgente si pierde de repente la sensibilidad de la mano o no logra sostener un objeto.",
      ] },
    ],
    comparar: [
      { figura: "muneca-mal", bien: false, texto: "Doblar la muñeca hacia arriba para teclear o sujetar objetos." },
      { figura: "muneca-bien", bien: true, texto: "Mantener la mano alineada con el antebrazo." },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "mano-abrir", titulo: "Abrir y cerrar", pasos: ["Apoye el antebrazo y relaje la muñeca.", "Cierre la mano sin apretar y vuelva a abrir los dedos."], dosis: ["Suavemente"] },
      { figura: "estirar-flexores", titulo: "Movilizar la palma", pasos: ["Si se lo indicaron, oriente la palma hacia adelante.", "Eleve suavemente los dedos sin tirar de ellos."], dosis: ["Sin hormigueo"] },
      { figura: "estirar-extensores", titulo: "Movilizar el dorso", pasos: ["Con la palma hacia abajo, relaje los dedos.", "Baje un poco la mano y regrese a la posición recta."], dosis: ["Sin forzar"] },
    ],
    nota: "Estos movimientos son opcionales y pueden no aliviar los síntomas. Si provocan hormigueo o dolor, suspenda el ejercicio y consulte.",
    fuente: "MedlinePlus, Síndrome del túnel carpiano. NHS, Carpal tunnel syndrome y Wrist pain.",
  },
  {
    clave: "codo",
    boton: "Tendinitis externa del codo · epicondilitis",
    titulo: "Dolor en la parte externa del codo o codo de tenista",
    porque: [
      "Los tendones que ayudan a levantar la muñeca se unen a la parte externa del codo. Girar una herramienta, cargar una bolsa o agarrar con fuerza puede reproducir el dolor.",
    ],
    grupos: [
      { titulo: "Ajustes en sus tareas", items: [
        "Disminuya el esfuerzo que provoca dolor y mantenga los movimientos que tolere. Pruebe a levantar objetos ligeros con ambas manos.",
        "Acerque los materiales al cuerpo y alterne el agarre repetido con otra actividad. Revise el tamaño y el peso de las herramientas.",
        "Si le indicaron una codera, pida que le enseñen a ajustarla. Retírela y consulte si le adormece la mano.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Consulte si la mano pierde fuerza. Busque atención urgente si aparece adormecimiento, le cuesta mover el codo o hay hinchazón con fiebre.",
        "Llame a emergencias si el dolor repentino de brazo se acompaña de presión en el pecho.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "estirar-extensores", titulo: "Estirar el antebrazo", pasos: ["Extienda el brazo con la palma hacia abajo.", "Flexione suavemente la muñeca hasta sentir una tensión leve."], dosis: ["Sin tirar de los dedos"] },
      { figura: "peso-muneca", titulo: "Fortalecer la muñeca", pasos: ["Apoye el antebrazo, con la palma hacia abajo y la mano fuera del borde.", "Eleve y baje la muñeca despacio. Use solo el peso que le indicaron."], dosis: ["Carga gradual"] },
      { figura: "apretar-pelota", titulo: "Practicar el agarre", pasos: ["Si se lo indicaron, sostenga una pelota blanda.", "Apriete ligeramente y suelte, sin doblar la muñeca."], dosis: ["Sin apretar con fuerza"] },
    ],
    nota: "Si el dolor aumenta al hacer el ejercicio o después, pare y revise la carga con fisioterapia antes de repetirlo.",
    fuente: "MedlinePlus, Codo de tenista. AAOS, Tennis Elbow. NHS, Elbow and arm pain.",
  },
  {
    clave: "pie",
    boton: "Dolor de talón (fascitis)",
    titulo: "Fascitis plantar y dolor bajo el talón",
    porque: [
      "La fascia es una banda que sostiene el arco del pie. Cuando se irrita, los primeros pasos después de dormir o descansar pueden doler bajo el talón.",
    ],
    grupos: [
      { titulo: "Qué puede hacer", items: [
        "Use calzado que sostenga el arco y amortigüe el talón. Evite caminar descalzo sobre piso duro si le aumenta el dolor.",
        "En el trabajo, alterne los períodos de pie con tareas sentadas. Reduzca temporalmente los recorridos largos que le hacen cojear.",
        "Si usa plantillas, verifique que caben en su calzado de seguridad sin apretar. Si le roza, solicite un ajuste.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Consulte pronto si tiene diabetes y dolor de pie, hormigueo, pérdida de sensibilidad o dolor que limita sus actividades.",
        "Tras una lesión, busque atención urgente si oyó un chasquido, nota un cambio de forma o no puede caminar. Evite estirar el pie.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "estirar-pantorrilla", titulo: "Estirar la pantorrilla", pasos: ["Apoye ambas manos en la pared y lleve una pierna hacia atrás.", "Con el talón atrás en el piso, doble la rodilla delantera suavemente."], dosis: ["Sin rebotes"] },
      { figura: "estirar-fascia", titulo: "Estirar la planta", pasos: ["Sentado, pase una toalla por la parte delantera del pie.", "Acerque suavemente la punta del pie hacia usted y suelte."], dosis: ["Tensión leve"] },
      { figura: "rodar-botella", titulo: "Rodar una botella", pasos: ["Si se lo indicaron, use una botella lisa a temperatura ambiente.", "Sentado, deslícela bajo el arco sin presionar el talón."], dosis: ["Con presión ligera"] },
    ],
    nota: "Evite masajear o estirar si hay una herida, hinchazón reciente o pérdida de sensibilidad. Suspenda el ejercicio si aumenta el dolor.",
    fuente: "MedlinePlus, Fascitis plantar. NHS, Plantar fasciitis y Heel pain.",
  },
  {
    clave: "heridas",
    boton: "Cuidado de heridas",
    titulo: "Primeros cuidados de cortes y raspaduras",
    porque: [
      "Estas indicaciones sirven para lesiones pequeñas y superficiales. Primero controle el sangrado.",
      "Si sangra, presione con una gasa o tela limpia. Si se empapa, añada otra encima sin retirar la primera.",
      "Si hay un objeto clavado, déjelo en su sitio, presione a los lados y pida ayuda de emergencia.",
    ],
    grupos: [
      {
        titulo: "Cuando deje de sangrar",
        items: [
          "Lávese las manos con agua y jabón antes y después de cada cura.",
          "Enjuague el corte con agua potable. Limpie con jabón suave la piel del contorno y seque a toques.",
          "Evite el alcohol, los polvos y los remedios caseros dentro de la herida.",
          "Cubra con un apósito limpio. Cámbielo si se moja o ensucia y según el plan de curas.",
          "Deje las costras y los puntos en su sitio. Si le pusieron puntos, confirme cuándo revisarlos.",
          "Observe los bordes y la piel cercana durante cada cambio.",
          "Una vez que la piel cierre, proteja la cicatriz del sol.",
        ],
      },
      {
        titulo: "Pida ayuda de emergencia",
        alarma: true,
        items: [
          "Si la sangre sale a chorros o no se detiene al presionar, el corte es profundo, hay algo clavado o pierde sensibilidad o movimiento, pida ayuda de inmediato.",
        ],
      },
      {
        titulo: "Consulte hoy si nota alguno de estos problemas",
        alarma: true,
        items: [
          "Aumentan el dolor, el enrojecimiento, el calor o la hinchazón.",
          "Sale pus, aparece mal olor o tiene fiebre.",
          "Los bordes se separan o queda suciedad después del lavado.",
          "Es una mordedura o punción. Lleve su registro de vacunas si lo tiene.",
          "Tiene diabetes, poca sensibilidad o mala circulación en la zona lesionada.",
        ],
      },
    ],
    comparar: [
      { figura: "herida-alcohol-mal", bien: false, texto: "Aplicar alcohol, polvos o remedios caseros." },
      { figura: "herida-agua-bien", bien: true, texto: "Enjuagar con agua potable y secar a toques." },
      { figura: "herida-costra-mal", bien: false, texto: "Arrancar la costra o los puntos." },
      { figura: "herida-tapada-bien", bien: true, texto: "Gasa o apósito limpio que cubra los bordes." },
    ],
    practica: "Cómo proteger una herida superficial",
    ejercicios: [
      { figura: "lavar-manos", titulo: "Lávese las manos", pasos: ["Use agua y jabón antes y después de la cura."], dosis: ["20 segundos", "En cada cura"] },
      { figura: "limpiar-herida", titulo: "Limpie y seque", pasos: ["Deje correr agua potable sobre el corte.", "Seque alrededor sin frotar."], dosis: ["Con manos limpias"] },
      { figura: "cambiar-aposito", titulo: "Cubra la herida", pasos: ["Use un apósito que cubra los bordes.", "Cámbielo si se moja o ensucia."], dosis: ["Sin apretar"] },
      { figura: "revisar-herida", titulo: "Revise la piel", pasos: ["Compruebe si aumenta el dolor o el calor.", "Si sale pus, consulte hoy."], dosis: ["En cada cura"] },
      { figura: "vacuna-tetanos", titulo: "Revise sus vacunas", pasos: ["La prevención del tétanos depende de la herida y de las vacunas recibidas.", "Si desconoce su historial, consulte hoy."], dosis: ["Lleve su tarjeta"] },
      { figura: "sol-cicatriz", titulo: "Proteja la cicatriz", pasos: ["Cuando cierre la piel, cúbrala del sol.", "Puede usar protector solar sobre la piel ya sana."], dosis: ["Tras el cierre"] },
    ],
    nota: "Si se lesiona en el trabajo, avise al servicio médico. Antes de retomar la tarea, revise si puede proteger la herida de la suciedad y del roce.",
    fuente: "NHS, cortes y raspaduras. CDC, prevención del tétanos en heridas. Academia Americana de Dermatología, cuidado de cicatrices.",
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
          "Llame al equipo de cirugía ante los siguientes cambios. Si no obtiene atención hoy, acuda a urgencias.",
          "Aunque no tenga fiebre, consulte si hay pus, mal olor, separación de bordes o aumento del dolor, el calor, el enrojecimiento o la hinchazón.",
          "Si presenta fiebre o escalofríos, avise enseguida, sin esperar al próximo control.",
        ],
      },
      {
        titulo: "Vaya a emergencias ahora",
        alarma: true,
        items: [
          "El dolor es intenso y no cede, el enrojecimiento se extiende rápidamente o aparecen líneas rojas desde la herida.",
          "Tras cirugía de mano, el vendaje aprieta mucho, un dedo se enfría, palidece o se pone azul, pierde sensibilidad o deja de moverse.",
          "La herida se abre profundamente o hay sangrado abundante, confusión, desmayo o dificultad para respirar.",
        ],
      },
    ],
    comparar: [
      { figura: "herida-alcohol-mal", bien: false, texto: "No use alcohol, agua oxigenada ni remedios caseros." },
      { figura: "herida-tapada-bien", bien: true, texto: "Conserve el vendaje limpio y seco. Avise si se moja, se ensucia o se empapa de sangre." },
      { figura: "herida-costra-mal", bien: false, texto: "No apriete para sacar pus ni quite puntos, costras o férulas." },
      { figura: "mano-elevada-bien", bien: true, texto: "Tras cirugía de mano, elévela si así se lo indicaron. Respete los límites para cargar peso." },
    ],
    practica: "Cura en casa solo si el equipo le enseñó y autorizó el cambio",
    ejercicios: [
      { figura: "lavar-manos", titulo: "Prepare el material", pasos: ["Lávese las manos. Limpie la mesa y reúna el apósito indicado y las gasas. Vuelva a lavarse antes de tocar el vendaje."], dosis: ["Con agua y jabón"] },
      { figura: "limpiar-herida", titulo: "Limpie con suavidad", pasos: ["Retire el apósito sin tirar. Si está pegado, pida instrucciones. Lávese las manos y use solo la solución indicada. Evite frotar o sumergir la herida."], dosis: ["Según el plan de curas"] },
      { figura: "herida-tapada-bien", titulo: "Cubra sin apretar", pasos: ["Sujete el apósito sin tocar su cara interna. Coloque el material usado en una bolsa, ciérrela y lávese las manos."], dosis: ["En cada cambio"] },
    ],
    nota: "Siga las instrucciones de alta. Antes de irse, confirme la fecha del control, a quién llamar, cuándo puede mojar la zona y qué tareas debe evitar. Si sospecha una infección, consulte en vez de tratarla por su cuenta.",
    fuente: "MedlinePlus, heridas quirúrgicas cerradas e infección de la herida. Leeds Teaching Hospitals, cuidados tras cirugía de mano.",
  },
  {
    clave: "quemaduras",
    boton: "Quemaduras leves",
    titulo: "Quemaduras y primeros auxilios",
    porque: [
      "Aléjese de la fuente de calor sin ponerse en peligro. Si hay humo, electricidad o químicos, pida ayuda de emergencia.",
      "Una quemadura profunda puede doler poco. Tenga en cuenta la causa, la zona afectada y el aspecto de la piel.",
      "En una quemadura por calor, el agua corriente fresca ayuda a reducir el daño. Mantenga abrigado el resto del cuerpo.",
    ],
    grupos: [
      {
        titulo: "Primeros cuidados si fue por calor",
        items: [
          "Enfríe cuanto antes la zona bajo agua corriente fresca durante al menos 20 minutos. Si necesita una ambulancia, pídala sin esperar a terminar.",
          "Retire anillos, reloj y ropa suelta antes de que aparezca hinchazón. Deje en su sitio lo adherido a la piel.",
          "Evite el hielo, las cremas, los aceites y la pasta dental.",
          "Conserve las ampollas intactas. Tras enfriar, cubra con un apósito limpio que no se adhiera y sin apretar.",
          "Pida valoración si aparecen ampollas, aumenta el dolor, sale pus o tiene fiebre.",
        ],
      },
      {
        titulo: "Busque atención de emergencia",
        alarma: true,
        items: [
          "La quemadura es extensa o rodea una extremidad o el pecho.",
          "Afecta la cara, el cuello, las manos, los pies, los genitales o una articulación importante.",
          "Hubo contacto con electricidad o sustancias químicas, aunque la marca sea pequeña.",
          "La piel se ve blanca, oscura o acartonada, o perdió sensibilidad.",
          "Inhaló humo, tiene ronquera o le cuesta respirar. Pida una ambulancia de inmediato.",
        ],
      },
    ],
    comparar: [
      { figura: "quemadura-hielo-mal", bien: false, texto: "Aplicar hielo, aceites o pasta dental." },
      { figura: "quemadura-agua-bien", bien: true, texto: "Ante calor, enfriar con agua fresca al menos 20 minutos." },
      { figura: "ampolla-mal", bien: false, texto: "Reventar las ampollas." },
      { figura: "quemadura-gasa-bien", bien: true, texto: "Usar un apósito limpio y suelto tras enfriar." },
    ],
    practica: "Cómo actuar según la causa",
    ejercicios: [
      { figura: "enfriar-20", titulo: "Enfríe la zona", pasos: ["En quemaduras por calor, use agua corriente fresca.", "Abrigue el resto del cuerpo."], dosis: ["Al menos 20 minutos", "Cuanto antes"] },
      { figura: "quitar-anillos", titulo: "Retire objetos sueltos", pasos: ["Quite anillos, reloj y ropa suelta.", "No desprenda lo que esté pegado."], dosis: ["Sin forzar"] },
      { figura: "medir-palma", titulo: "Estime el tamaño", pasos: ["Compare a distancia con su mano para describir la extensión.", "El tamaño por sí solo no indica la gravedad."], dosis: ["Sin tocar la lesión"] },
      { figura: "quimico-lavar", titulo: "Si fue por un químico", pasos: ["Protéjase. Retire ropa contaminada y quite con cuidado el polvo seco de la piel.", "Enjuague con abundante agua y siga la ficha de seguridad del producto."], dosis: ["Sin neutralizar", "Pida ayuda urgente"] },
      { figura: "electricidad-cortar", titulo: "Si fue por electricidad", pasos: ["Mantenga distancia. Nunca toque a la persona si puede haber corriente.", "Llame a emergencias y pida que aíslen la fuente."], dosis: ["Sin exponerse"] },
      { figura: "i:pastilla", titulo: "Si hay dolor", pasos: ["Consulte qué puede usar en su caso.", "Evite aplicar medicamentos sobre la quemadura por su cuenta."], dosis: ["Según valoración"] },
    ],
    nota: "En el trabajo, ubique la ducha y el lavaojos de emergencia. Ante exposición química, pida que identifiquen el producto y faciliten su ficha de seguridad sin retrasar la atención.",
    fuente: "ANZCOR, guía 9.1.3 sobre quemaduras. NHS, quemaduras químicas. Healthdirect Australia, primeros auxilios y señales de alarma.",
  },
  {
    clave: "ansiedad",
    boton: "Ansiedad",
    titulo: "Qué hacer cuando aumenta la ansiedad",
    porque: [
      "La preocupación intensa puede acompañarse de palpitaciones, tensión muscular o temblor.",
      "Algunas enfermedades también causan estas molestias. Un síntoma nuevo o intenso necesita valoración.",
      "Si la preocupación se repite o empieza a limitar su vida, un profesional puede ayudarle a elegir el tratamiento.",
    ],
    grupos: [
      {
        titulo: "Lo que ayuda",
        items: [
          "Si conduce o realiza una tarea peligrosa, deténgase de forma segura y pida ayuda antes de probar los ejercicios.",
          "Apoye los pies, relaje los hombros y respire suavemente, sin aguantar el aire.",
          "Observe el lugar y nombre lo que ve, oye y siente. Use solo los sentidos que le resulten cómodos.",
          "Anote qué le preocupa y una acción pequeña que pueda hacer hoy.",
          "Si se siente bien, pruebe caminar a paso cómodo.",
          "Mantenga horarios regulares para dormir. Observe si el café o las bebidas energéticas aumentan sus síntomas.",
          "Cuéntele a alguien de confianza qué está sintiendo y qué ayuda necesita.",
        ],
      },
      {
        titulo: "Busque ayuda",
        alarma: true,
        items: [
          "Si piensa en hacerse daño, pida compañía y ayuda profesional inmediata. Si hay peligro, llame a emergencias ahora.",
          "Ante dolor de pecho nuevo, dificultad para respirar o desmayo, llame a emergencias. No lo atribuya a la ansiedad.",
          "Pida consulta si la ansiedad se repite, altera su sueño o le impide trabajar, aunque lleve pocos días.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "respiracion-46", titulo: "Respiración cómoda", pasos: ["Tome aire con suavidad y suéltelo sin forzar.", "Si se marea, deje el ejercicio y respire normalmente."], dosis: ["A su ritmo", "En un lugar seguro"] },
      { figura: "cinco-sentidos", titulo: "Usar los sentidos", pasos: ["Pruebe identificar cinco cosas que ve, cuatro sonidos, tres texturas, dos olores y un sabor.", "Puede saltarse cualquier paso."], dosis: ["Una pausa breve"] },
      { figura: "escribir-preocupacion", titulo: "Ponerlo por escrito", pasos: ["Anote una preocupación.", "Al lado, escriba el primer paso o a quién puede pedir ayuda."], dosis: ["Unos minutos", "Cuando le ayude"] },
      { figura: "caminar", titulo: "Movimiento", pasos: ["Si está en condiciones, camine a un paso agradable.", "Elija una zona segura."], dosis: ["Según su capacidad"] },
      { figura: "sin-cafe", titulo: "Revisar la cafeína", pasos: ["Observe qué ocurre al reducir el café y las bebidas energéticas.", "Elija agua cuando tenga sed."], dosis: ["Durante el día"] },
      { figura: "hablar", titulo: "Pedir compañía", pasos: ["«Me siento muy inquieto. ¿Puede quedarse conmigo?».", "Pida que le acompañen a consultar si lo necesita."], dosis: ["Cuando lo necesite"] },
    ],
    nota: "Si hay dolor de pecho nuevo, dificultad para respirar, desmayo o riesgo inmediato de hacerse daño, llame a emergencias. No conduzca.",
    fuente: "OMS, Trastornos de ansiedad. NHS Kent, Ataques de pánico. MedlinePlus, Reconocimiento de emergencias médicas.",
  },
  {
    clave: "animo",
    boton: "Ánimo bajo y depresión",
    titulo: "Cuando el ánimo está bajo",
    porque: [
      "El ánimo bajo, el cansancio o perder interés en lo que antes disfrutaba pueden afectar el sueño, el apetito y la concentración.",
      "Cuando ocurre casi a diario durante dos semanas o más, puede tratarse de depresión. La valoración profesional permite identificar la causa.",
      "Puede pedir ayuda desde que note malestar. Hay tratamientos que se adaptan a cada persona.",
    ],
    grupos: [
      {
        titulo: "Pasos que ayudan",
        items: [
          "Cuente a un profesional cómo se siente y qué actividades le cuesta hacer.",
          "Elija una rutina sencilla para levantarse, asearse y comer. Adáptela a su turno.",
          "Pruebe una actividad pequeña que antes disfrutaba, sin exigirse terminarla.",
          "Si le resulta posible, salga a caminar un rato en un lugar seguro.",
          "Mantenga el contacto con alguien de confianza. Puede empezar enviando un mensaje.",
          "Evite recurrir al alcohol u otras drogas para aliviar el malestar.",
          "Siga el tratamiento acordado. Consulte antes de cambiarlo o suspenderlo.",
        ],
      },
      {
        titulo: "Busque ayuda",
        alarma: true,
        items: [
          "Si piensa en morir o hacerse daño, pida compañía y ayuda profesional ahora. Si ya se hizo daño o corre peligro, llame a emergencias de inmediato.",
          "Si le cuesta cuidarse, trabajar o disfrutar de sus actividades, solicite valoración sin esperar a que pasen dos semanas.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Rutina sencilla", pasos: ["Elija una tarea básica para empezar el día.", "Pida ayuda si le cuesta realizarla."], dosis: ["Al levantarse"] },
      { figura: "calendario-checks", titulo: "Un paso posible", pasos: ["Elija algo que antes disfrutaba.", "Pruebe unos minutos y vea cómo se siente."], dosis: ["A su ritmo"] },
      { figura: "luz-manana", titulo: "Caminata breve", pasos: ["Elija un recorrido seguro.", "Invite a alguien a acompañarle si lo prefiere."], dosis: ["Según su energía"] },
      { figura: "hablar", titulo: "Estar en contacto", pasos: ["Envíe un mensaje a alguien de confianza.", "«Me cuesta empezar el día. ¿Podemos hablar?»."], dosis: ["Cuando lo necesite"] },
      { figura: "sin-cafe", titulo: "Evitar el alcohol", pasos: ["El alcohol puede empeorar el ánimo.", "Si le cuesta controlar su consumo, consulte."], dosis: ["Pida orientación"] },
      { figura: "pastillero", titulo: "Seguir el tratamiento", pasos: ["Anote las dudas o molestias que aparezcan.", "Consulte antes de cambiar la medicación."], dosis: ["Según su indicación"] },
    ],
    nota: "Si piensa en hacerse daño, busque compañía y ayuda profesional inmediata. Si ya se hizo daño o corre peligro, llame a emergencias ahora.",
    fuente: "OMS, Trastorno depresivo y Suicidio. Preguntas y respuestas.",
  },
  {
    clave: "sueno",
    boton: "Higiene del sueño",
    titulo: "Higiene del sueño",
    porque: [
      "La mayoría de los adultos necesita al menos siete horas de sueño. Dormir bien ayuda a mantener la atención durante el turno.",
      "Si trabaja de noche, planifique cuándo podrá dormir al regresar y cómo evitar interrupciones.",
    ],
    grupos: [
      {
        items: [
          "Procure levantarse a una hora parecida dentro de cada ciclo de turnos.",
          "Si duerme de día, oscurezca el cuarto y acuerde con su familia un horario sin interrupciones.",
          "Baje la luz y apague las pantallas al menos media hora antes de acostarse.",
          "Mantenga la habitación fresca y silenciosa. Deje para otro espacio las tareas de trabajo.",
          "Reserve el café, el té con cafeína y las bebidas energéticas para el inicio de su jornada y evítelos en las horas previas al sueño.",
          "Evite las comidas abundantes cerca de acostarse y el alcohol como ayuda para dormir.",
        ],
      },
    ],
    practica: "Herramientas para el día a día",
    ejercicios: [
      { figura: "reloj-fijo", titulo: "Plan para el turno", pasos: ["Reserve un período de descanso que incluya tiempo suficiente para dormir."], dosis: ["Antes de cada turno"] },
      { figura: "cuarto-oscuro", titulo: "Menos luz y ruido", pasos: ["Si duerme de día, oscurezca el cuarto y avise a su familia cuándo descansará."], dosis: ["Antes de acostarse"] },
      { figura: "cafe-hora", titulo: "Cafeína con horario", pasos: ["Si trabaja de noche, deje el café para el inicio del turno."], dosis: ["Evítela cerca del descanso"] },
    ],
    nota: "Si cabecea, deténgase en un sitio seguro y pida relevo. No conduzca ni opere equipos con sueño. Consulte por ronquidos fuertes o pausas al respirar.",
    fuente: "CDC, El sueño y sus hábitos. NIOSH, Fatiga al conducir. NHLBI, Síntomas de la apnea del sueño.",
  },
  {
    clave: "insomnio",
    boton: "Qué hacer ante el insomnio",
    titulo: "Qué hacer ante el insomnio",
    porque: [
      "Si le cuesta dormirse, se despierta varias veces o demasiado temprano, observe cómo se siente al trabajar y descansar.",
      "La terapia cognitivo-conductual para el insomnio (TCC-I) suele ser la primera opción para el insomnio crónico. Incluye cambios guiados en los hábitos y las preocupaciones sobre el sueño.",
    ],
    grupos: [
      { titulo: "Qué puede hacer", items: [
        "Acuéstese cuando sienta sueño. Si sigue despierto y se frustra, levántese si es seguro, haga algo tranquilo con poca luz y vuelva a la cama cuando sienta sueño.",
        "Durante una o dos semanas anote sus turnos, a qué hora se acuesta y se levanta, despertares, siestas y somnolencia de día. Lleve ese registro a consulta.",
        "Pregunte por la TCC-I. Evite reducir por su cuenta el tiempo en cama o usar medicamentos para dormir sin orientación profesional.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Consulte si el problema afecta su día. Una frecuencia de tres o más noches por semana durante al menos tres meses puede indicar insomnio crónico. Puede pedir ayuda antes.",
        "Consulte pronto si se duerme sin querer, le observan pausas al respirar o se despierta con ahogo. Evite conducir, operar equipos o trabajar en altura con sueño.",
      ] },
    ],
    fuente: "NHLBI, Diagnóstico y tratamiento del insomnio y Síntomas de la apnea del sueño.",
  },
  {
    clave: "vida-sana",
    boton: "Estilo de vida saludable",
    titulo: "Estilo de vida saludable",
    porque: [
      "Moverse más, comer alimentos variados y evitar el tabaco pueden reducir el riesgo de enfermedades cardiovasculares y diabetes tipo 2.",
      "Elija un hábito que pueda mantener incluso en un día de trabajo. Empiece por un cambio pequeño y revíselo después de varios turnos.",
    ],
    grupos: [
      {
        titulo: "Cada día",
        items: [
          "Si es adulto, avance gradualmente hacia al menos 150 minutos semanales de actividad moderada, según su capacidad.",
          "Combine verduras y frutas con alimentos como caraotas, lentejas, avena, huevos o pescado.",
          "Lleve agua al trabajo y reduzca los refrescos y otras bebidas azucaradas.",
          "Pruebe sazonar con hierbas o limón y reduzca los cubitos de caldo, embutidos y sal añadida.",
          "Organice su descanso de acuerdo con los turnos y reserve tiempo para las personas que le importan.",
        ],
      },
      {
        titulo: "Para prevenir",
        items: [
          "Si fuma y quiere dejarlo, pida apoyo para preparar un plan.",
          "Evite beber alcohol antes de conducir, trabajar u operar maquinaria.",
          "Pregunte en su consulta qué controles necesita según su edad, sus antecedentes y los riesgos del puesto.",
          "Revise las vacunas pendientes con el servicio de salud.",
          "Si trabaja al aire libre, acuerde pausas a la sombra y utilice la protección indicada para su tarea.",
        ],
      },
    ],
    practica: "Sus hábitos de cada día",
    ejercicios: [
      { figura: "caminar", titulo: "Movimiento", pasos: ["Si su salud lo permite, pruebe caminar a paso ligero. Puede repartir el tiempo en varios tramos."], dosis: ["Por ejemplo, 30 minutos", "Cinco días por semana"] },
      { figura: "plato-sano", titulo: "Un plato variado", pasos: ["Pruebe combinar arroz, caraotas, ensalada y una fruta."], dosis: ["En la comida"] },
      { figura: "i:agua", titulo: "Agua a mano", pasos: ["Lleve una botella de agua y rellénela en un punto seguro."], dosis: ["Durante el turno"] },
      { figura: "i:cama", titulo: "Proteger el descanso", pasos: ["Acuerde en casa cuándo podrá dormir sin interrupciones."], dosis: ["En cada turno"] },
      { figura: "i:cigarro!", titulo: "Dejar de fumar", pasos: ["Pida orientación para elegir una ayuda que se adapte a usted."], dosis: ["En la consulta"] },
      { figura: "control-anual", titulo: "Controles de salud", pasos: ["Anote qué controles necesita y cuándo le corresponden."], dosis: ["Según su evaluación"] },
    ],
    fuente: "OMS, Actividad física y Alimentación saludable. MedlinePlus, Vida saludable.",
  },
  // Vértigo, mareos y equilibrio (12-nov-2026, auditados por el Dr. Zamora)
  {
    clave: "vppb",
    boton: "Vértigo posicional",
    titulo: "Vértigo posicional benigno al mover la cabeza",
    grupos: [
      {
        titulo: "Cómo reconocerlo y qué hacer",
        items: [
          "Al girarse en la cama, agacharse o mirar arriba puede sentir que todo da vueltas por unos segundos.",
          "Un profesional puede confirmar qué oído y qué parte del oído causan el giro y elegir la maniobra adecuada.",
          "Si le enseñaron una maniobra para casa, confirme el lado y los pasos antes de hacerla. Pida compañía.",
          "Consulte antes de hacerla si tiene problemas en el cuello, la espalda, la circulación o la retina.",
          "Al levantarse, siéntese en el borde de la cama. Póngase de pie con apoyo cuando se sienta estable.",
          "Si el giro continúa, vuelve o cambia, pida otra valoración. Anote qué movimiento lo provocó y cuánto duró.",
          "Use medicamentos solo si se los indicaron. Pueden causar sueño y no sustituyen la maniobra.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Con vértigo o inestabilidad, evite conducir, usar maquinaria y trabajar en altura.",
          "Pida ayuda para alcanzar objetos altos. Evite movimientos bruscos y despeje los pasillos.",
          "Si empieza el giro, pare, siéntese en un sitio seguro y avise a un compañero.",
        ],
      },
      {
        titulo: "Pida ayuda de emergencia",
        alarma: true,
        items: [
          "Si de repente no puede caminar, ve doble, oye menos, habla con dificultad o siente debilidad de un lado, pida una ambulancia aunque mejore. No conduzca.",
        ],
      },
    ],
    fuente: "AAO-HNSF, guía de vértigo posicional (2017). Johns Hopkins Medicine, maniobra de Epley en casa. NHS, vértigo.",
  },
  {
    clave: "meniere",
    boton: "Ménière",
    titulo: "Enfermedad de Ménière y seguridad durante las crisis",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Este trastorno del oído interno puede causar sensación de giro, zumbido, oído tapado y cambios en la audición.",
          "Las crisis pueden llegar sin aviso. Su frecuencia varía y la audición puede cambiar entre episodios.",
        ],
      },
      {
        titulo: "Cuidados diarios",
        items: [
          "Pregunte si le conviene reducir la sal. Si se lo indican, revise las etiquetas de embutidos, cubitos y sopas preparadas.",
          "Acuerde con su médico cuánta agua y sal necesita, sobre todo si trabaja con calor.",
          "Observe si el café o el alcohol coinciden con las crisis y coméntelo en el control.",
          "Reserve tiempo para dormir y organice pausas si el cansancio le dificulta la jornada.",
          "Anote cuándo comenzó cada crisis, cuánto duró, si se cayó y qué cambios notó en el oído.",
          "Cumpla los controles de audición. Antes de cambiar o suspender un medicamento, consulte.",
          "Si le cuesta oír alarmas o instrucciones, acuerde una señal visual con su equipo.",
        ],
      },
      {
        titulo: "Si viene una crisis",
        items: [
          "Si nota que empieza el giro, siéntese o acuéstese lejos de escaleras y bordes. Avise a alguien.",
          "Permanezca quieto mientras pasa el episodio. Siga únicamente el plan que le dieron para las crisis.",
          "Pida ayuda para levantarse. Espere a recuperar la estabilidad antes de caminar.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Si hay crisis imprevisibles, evite conducir, trabajar en altura, junto al agua o con maquinaria.",
          "Acuerde con su supervisor dónde ponerse a salvo y a quién llamar si aparece una crisis.",
          "Antes de retomar tareas de riesgo, solicite una evaluación de salud ocupacional.",
        ],
      },
      {
        titulo: "Pida ayuda de emergencia",
        alarma: true,
        items: [
          "Una pérdida brusca de audición requiere atención inmediata. Si además o por separado aparece dificultad para hablar, visión doble, debilidad de un lado o pérdida súbita del equilibrio, pida una ambulancia.",
        ],
      },
    ],
    fuente: "NIDCD, enfermedad de Ménière y sordera súbita. NHS, cuidados y seguridad en la enfermedad de Ménière.",
  },
  {
    clave: "neuritis",
    boton: "Neuritis vestibular",
    titulo: "Neuritis vestibular y recuperación del equilibrio",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "La inflamación del nervio que transmite señales de equilibrio puede producir vértigo, náuseas e inestabilidad. La audición suele conservarse.",
          "Un vértigo nuevo y repentino también puede tener otras causas. Si no puede caminar o nota otras señales de alarma, pida ayuda de emergencia.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "Si el giro es intenso, descanse en un lugar seguro. Consulte si empeora o si los vómitos le impiden beber.",
          "Use el medicamento para el mareo solo como se lo indicaron. Consulte antes de prolongarlo.",
          "Cuando pueda hacerlo con seguridad, empiece con caminatas cortas en casa y con ayuda.",
          "El especialista puede indicarle rehabilitación vestibular. Practique solo los movimientos que le enseñó y con el apoyo acordado.",
          "Si siente náuseas, pruebe sorbos pequeños de agua y respete cualquier límite de líquidos indicado.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Acuerde una vuelta gradual. Empiece con tareas sentado o a nivel del suelo, sin riesgo de caída.",
          "Evite alturas, conducción y maquinaria hasta que el servicio médico evalúe su equilibrio y las exigencias del puesto.",
          "Use rutas bien iluminadas y sin obstáculos. Haga una pausa si las pantallas aumentan el mareo.",
        ],
      },
      {
        titulo: "Pida ayuda de emergencia",
        alarma: true,
        items: [
          "Si de repente no puede caminar, ve doble, pierde audición, tiene dolor de cabeza intenso, le cuesta hablar o siente debilidad de un lado, pida una ambulancia. No conduzca.",
        ],
      },
    ],
    fuente: "NHS, laberintitis y neuritis vestibular. CDC, signos de accidente cerebrovascular. NIDCD, sordera súbita.",
  },
  {
    clave: "desmayo",
    boton: "Mareo y desmayo",
    titulo: "Mareo al levantarse y sensación de desmayo",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Si la presión baja al ponerse de pie, puede ver borroso o sentir que se va a desmayar. Un desmayo también puede deberse a otras causas.",
          "El calor, estar de pie mucho tiempo o algunos medicamentos pueden favorecer el mareo.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "Siéntese primero y luego levántese con apoyo. Espere a sentirse estable antes de caminar.",
          "Beba agua con regularidad. Si tiene un límite de líquidos, acuerde con su médico cómo hidratarse en el trabajo.",
          "Coma con regularidad. Si se marea después de comer, pregunte si le conviene repartir las comidas.",
          "Si siente que se va a desmayar, acuéstese con las piernas elevadas o siéntese enseguida. Avise a alguien.",
          "Si perdió el conocimiento, pida una evaluación médica aunque ya se sienta bien.",
          "Lleve la lista de medicamentos al control. No los suspenda ni ajuste la dosis por su cuenta.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Si pasa mucho tiempo de pie, alterne la postura y acuerde pausas para sentarse.",
          "Con calor, descanse en un sitio fresco. Si se marea, suspenda la tarea y pida compañía.",
          "Si vuelve a trabajar con calor tras una ausencia, acuerde una adaptación gradual.",
          "Evite conducir, usar máquinas y trabajar en altura hasta que le evalúen si ha tenido un desmayo.",
        ],
      },
      {
        titulo: "Llame a emergencias",
        alarma: true,
        items: [
          "Si no respira normalmente, no despierta o no se recupera bien, pida ayuda de inmediato. También si se desmaya durante un esfuerzo o acostado, se lesiona, convulsiona o tiene dolor de pecho o palpitaciones.",
          "Si hay confusión o desmayo con calor intenso, llame y empiece a enfriar a la persona en un lugar fresco, aunque siga sudando. No le dé bebidas si no está alerta.",
        ],
      },
    ],
    fuente: "NHS, presión arterial baja y desmayo. CDC/NIOSH, enfermedades por calor en el trabajo.",
  },
  {
    clave: "mppp",
    boton: "Mareo persistente",
    titulo: "Mareo postural perceptual persistente y actividades diarias",
    grupos: [
      {
        titulo: "Cuidados",
        items: [
          "Puede sentir inestabilidad la mayoría de los días, sobre todo al caminar, estar de pie o mirar escenas con mucho movimiento. Es importante que un especialista confirme la causa.",
          "Identifique una actividad que le cuesta, como recorrer un pasillo. Con su terapeuta, divídala en pasos que pueda tolerar.",
          "Practique los ejercicios acordados. Si el malestar aumenta o pierde estabilidad, pare y consulte cómo ajustarlos.",
          "Para volver a caminar, elija recorridos cortos, despejados y con compañía si necesita apoyo.",
          "Si el miedo a marearse le limita, coméntelo. El apoyo psicológico puede ayudarle a recuperar confianza.",
          "Registre lo que pudo hacer y qué síntomas aparecieron. Lleve ese registro al control.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Si le marea el movimiento en pantalla, reduzca la velocidad al desplazarse y haga pausas.",
          "Pruebe un puesto con buena iluminación y menos movimiento a su alrededor.",
          "Acuerde un regreso gradual a las tareas. Si está inestable, evite alturas, vehículos y máquinas.",
        ],
      },
      {
        titulo: "Cuándo pedir ayuda",
        alarma: true,
        items: [
          "Consulte si empeora, se cae o la angustia le limita. Si de pronto no puede caminar, pierde audición, ve doble, habla con dificultad o pierde fuerza de un lado, pida ayuda de emergencia.",
        ],
      },
    ],
    fuente: "University Hospitals Birmingham, mareo postural perceptual persistente. NHS, mareo y vértigo.",
  },
  {
    clave: "cinetosis",
    boton: "Mareo en viajes",
    titulo: "Mareo en vehículos, lanchas y gabarras (cinetosis)",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Cuando la vista y el oído interno envían señales distintas de movimiento, puede sentir náuseas, sudor frío o mareo.",
          "Algunas personas mejoran al acostumbrarse al viaje. Si también le ocurre en reposo, consulte para revisar la causa.",
        ],
      },
      {
        titulo: "Cuidados",
        items: [
          "Como pasajero, elija un asiento con vista al frente. En una embarcación, busque una zona segura cerca del centro.",
          "Mire el horizonte o un punto lejano. Evite leer y mirar el teléfono durante el trayecto.",
          "Si es seguro, ventile el espacio y respire despacio. Evite el humo y los olores fuertes.",
          "Antes y durante el viaje, prefiera comidas ligeras y evite el alcohol.",
          "En trayectos largos por carretera, acuerde paradas en lugares seguros para descansar y beber agua.",
          "Si necesita medicación, consulte antes del viaje cuándo usarla y si puede producir sueño.",
        ],
      },
      {
        titulo: "En el trabajo",
        items: [
          "Si siente mareo, sueño o menor atención, evite manejar, usar maquinaria o trabajar en altura.",
          "Pida que conduzca otra persona en condiciones de hacerlo. Si ya conduce, deténgase en un sitio seguro y solicite relevo.",
          "En una gabarra o lancha, permanezca en una zona protegida y pida ayuda para desplazarse.",
        ],
      },
      {
        titulo: "Cuándo pedir ayuda",
        alarma: true,
        items: [
          "Consulte si sigue mareado al terminar el viaje o vomita sin poder beber. Si de repente no puede caminar, pierde fuerza de un lado o le cuesta hablar, llame a emergencias.",
        ],
      },
    ],
    fuente: "CDC, Yellow Book sobre mareo por movimiento. NHS, mareo en viajes. CDC, signos de accidente cerebrovascular.",
  },
  {
    clave: "vertigo-trabajo",
    boton: "Vértigo y trabajo seguro",
    titulo: "Cómo trabajar con seguridad si tiene mareos o vértigo",
    grupos: [
      {
        titulo: "Qué le pasa y por qué",
        items: [
          "Un giro breve o una pérdida de equilibrio pueden provocar una caída o hacerle perder el control de un vehículo.",
          "Identifique con el servicio médico las tareas que requieren equilibrio, atención continua o una reacción rápida.",
        ],
      },
      {
        titulo: "Altura, manejo y máquinas",
        items: [
          "Mientras tenga mareo o inestabilidad, evite escaleras, andamios, techos, torres y plataformas.",
          "Manténgase lejos de fosas, tanques, bordes sin protección y zonas donde una caída pueda llevarlo al agua.",
          "Si las crisis llegan sin aviso, no conduzca hasta que le evalúen, aunque en ese momento se sienta bien.",
          "Para el transporte de personas o carga, solicite una valoración según el riesgo de su puesto y el tipo de vehículo.",
          "Si se marea al conducir, señalice y deténgase en un lugar seguro tan pronto como pueda. Solicite relevo.",
          "Evite montacargas, grúas, prensas y herramientas peligrosas si está mareado o si un medicamento le da sueño.",
        ],
      },
      {
        titulo: "Qué hacer y a quién avisar",
        items: [
          "Acuerde tareas a nivel del suelo, con apoyo firme, buena luz y pasillos despejados.",
          "Avise al supervisor qué tarea necesita interrumpir y acuerden a quién llamar si se repite.",
          "Si aparece el giro, detenga la actividad de forma segura, siéntese y pida ayuda. Si está en altura, pida asistencia para bajar.",
          "Antes de volver a una tarea de riesgo, revise con salud ocupacional los síntomas, el tratamiento y las condiciones del puesto.",
        ],
      },
      {
        titulo: "Pida ayuda de emergencia",
        alarma: true,
        items: [
          "Si se golpea la cabeza al caer o de pronto no puede caminar, ve doble, pierde audición, habla con dificultad o siente debilidad de un lado, pida ayuda de emergencia. No conduzca.",
        ],
      },
    ],
    fuente: "NHS, mareo y vértigo. CDC, signos de accidente cerebrovascular.",
  },
  ...TEMAS_OSTEOMUSCULARES,
  {
    clave: "evaluacion-preempleo",
    boton: "Preempleo · preparación para el puesto",
    titulo: "Preparación para la evaluación de preempleo",
    grupos: [{ items: [
      "Describa un turno habitual del puesto que va a ocupar. Explique si tendrá que conducir, levantar cargas o trabajar con ruido, calor o productos químicos.",
      "Lleve al servicio médico sus lentes o audífonos si los usa, una lista de medicamentos y los informes pertinentes que le hayan solicitado. Pregunte para qué sirve cada examen.",
      "Antes de iniciar la tarea, confirme qué capacitación y protección necesita y a quién avisar si aparece una dificultad o un riesgo.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-periodica",
    boton: "Evaluación periódica · seguimiento de exposiciones",
    titulo: "Evaluación periódica y seguimiento de exposiciones",
    grupos: [{ items: [
      "Anote qué cambió en los turnos, tareas, sustancias o equipos desde la última evaluación. Si tiene síntomas, indique cuándo aparecen y si mejoran en los días libres.",
      "Pregunte qué muestran los resultados al compararlos con los controles anteriores y cuándo le corresponde volver según sus exposiciones.",
      "Si la protección ya no ajusta bien o dificulta su tarea, informe el problema y solicite revisión antes de exponerse otra vez.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-prevacacional",
    boton: "Prevacacional · plan durante el descanso",
    titulo: "Evaluación prevacacional y continuidad del tratamiento",
    grupos: [{ items: [
      "Revise qué citas, tratamientos o resultados pendientes coinciden con sus vacaciones. Acuerde con el servicio médico cómo atenderlos y anote las fechas.",
      "Si viaja, calcule medicación suficiente para el viaje y posibles retrasos. Llévela en sus envases originales identificados y consulte si debe ajustar los horarios.",
      "Si está en recuperación, pregunte qué actividades puede realizar, qué señales requieren atención y dónde consultar si se presentan durante el descanso.",
    ] }],
    fuente: "CDC, Viajeros con enfermedades crónicas. OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-postvacacional",
    boton: "Postvacacional · retorno después de vacaciones",
    titulo: "Evaluación postvacacional y regreso al puesto",
    grupos: [{ items: [
      "Comente en privado con el servicio médico si tuvo una lesión, enfermedad o cambio de tratamiento que pueda afectar su trabajo. Lleve el informe relacionado si dispone de él.",
      "Antes de empezar, pregunte si cambiaron las tareas, los procedimientos o el equipo de protección. Solicite indicaciones sobre los cambios.",
      "Si vuelve con mareos, somnolencia o limitaciones nuevas, pida valoración antes de conducir, trabajar en altura o manejar equipos.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-egreso",
    boton: "Egreso · continuidad de los controles",
    titulo: "Evaluación de egreso y próximos controles",
    grupos: [{ items: [
      "Anote los cargos que desempeñó, los períodos aproximados y las exposiciones que tuvo, como ruido, polvo o productos químicos.",
      "Pida al servicio médico sus resultados y pregunte por qué canal y en qué fecha recibirá los que faltan. Guárdelos en un lugar privado.",
      "Algunas exposiciones pueden causar efectos tardíos. Pregunte si necesita otro control, cuándo hacerlo y a qué servicio acudir. Lleve este registro a futuras consultas.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-reintegro",
    boton: "Reintegro después de reposo · retorno gradual",
    titulo: "Reintegro laboral después de un reposo médico",
    grupos: [{ items: [
      "Lleve al servicio médico las indicaciones del profesional tratante. Explique qué tareas puede realizar y qué esfuerzos, movimientos u horarios todavía le causan dificultad.",
      "Acuerde si conviene un retorno gradual, ajustes de carga o pausas. Anote qué tareas retomará primero y cuándo revisarán el plan.",
      "Si reaparecen síntomas, interrumpa la tarea de forma segura y avise. Pida orientación antes de retomarla y mantenga los controles de rehabilitación indicados.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. OMS, Salud mental en el trabajo. Orientación general. Consulte por separado los requisitos legales aplicables.",
  },
  {
    clave: "evaluacion-cambio-puesto",
    boton: "Cambio de puesto o reubicación · adaptación a tareas nuevas",
    titulo: "Adaptación a un cambio de puesto o reubicación",
    grupos: [{ items: [
      "Compare las tareas anteriores y las nuevas. Señale cambios en posturas, cargas, turnos, herramientas o sustancias que utilizará.",
      "Antes de empezar, confirme que recibió las instrucciones y que dispone de los equipos de ayuda o adaptaciones acordados. Avise si falta alguno.",
      "Anote las tareas que pudo realizar y dónde encontró dificultades. Acuerde con salud ocupacional cuándo revisar las adaptaciones y a quién acudir antes si aparece un problema.",
    ] }],
    fuente: "OIT, Vigilancia de la salud de los trabajadores. Orientación general. Consulte por separado los requisitos legales aplicables.",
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
