import type { TemaBienestar } from "./bienestar";

export const TEMAS_OSTEOMUSCULARES: TemaBienestar[] = [
  {
    clave: "lumbalgia-traumatica",
    boton: "Lumbalgia traumática · después de un golpe o caída",
    titulo: "Dolor de espalda después de un golpe, caída o accidente",
    porque: [
      "Si aún no le han evaluado tras un accidente importante, pida ayuda de emergencia. Las recomendaciones de actividad se aplican después de la valoración.",
    ],
    grupos: [
      { titulo: "Tras la valoración", items: [
        "Confirme si puede caminar, agacharse y levantar peso. Respete las restricciones y evite que le manipulen la espalda.",
        "Si le autorizaron caminar, pruebe trayectos cortos y cambie de postura según lo tolere. Consulte si el dolor aumenta.",
      ] },
      { titulo: "En el trabajo", items: [
        "Describa cómo ocurrió la lesión y qué movimiento le duele. Acuerde con salud ocupacional cuándo podrá retomar cargas, conducción o uso de equipos con vibración.",
      ] },
      { titulo: "Cuándo pedir ayuda de emergencia", alarma: true, items: [
        "Si sospecha una lesión de columna, evite moverse o intentar levantarse mientras llega la ayuda, salvo peligro inmediato.",
        "Llame a emergencias si pierde fuerza o sensibilidad en las piernas, se adormece la zona genital o le cuesta orinar o controlar la orina o las heces.",
      ] },
    ],
    fuente: "MedlinePlus, Lesión de columna y Retornar a trabajar con el dolor de espalda. NHS, Back pain.",
  },
  {
    clave: "manguito-rotador",
    boton: "Lesión del manguito rotador · cuidados y rehabilitación",
    titulo: "Lesión del manguito rotador y vuelta al trabajo",
    palabras: ["tendinitis hombro", "tendinopatía hombro", "desgarro supraespinoso"],
    porque: [
      "Estos tendones ayudan a girar y levantar el brazo. La movilidad permitida cambia si hay una sobrecarga, un desgarro o una reparación quirúrgica.",
    ],
    grupos: [
      { titulo: "Cómo adaptar el esfuerzo", items: [
        "Acerque materiales y herramientas al cuerpo. Reduzca temporalmente los alcances altos, los empujes y las cargas con el brazo extendido.",
        "Acuerde con fisioterapia cuándo aumentar el movimiento y la fuerza. Tras cirugía, respete el uso del cabestrillo y los límites de carga indicados por su cirujano.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Tras una caída o un tirón, busque atención urgente si pierde fuerza de golpe o no puede levantar el brazo. Suspenda los ejercicios.",
        "Acuda a emergencia si el hombro cambia de forma o la mano se enfría o pierde sensibilidad. Consulte de urgencia si aparece fiebre con hinchazón.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "rotacion-externa", titulo: "Girar el brazo hacia afuera", pasos: ["Solo si se lo autorizaron, mantenga el codo doblado y pegado al costado.", "Lleve la mano hacia afuera hasta el límite indicado y regrese lentamente."], dosis: ["Use la resistencia indicada"] },
    ],
    nota: "Tras una operación, espere a que le autoricen este movimiento. Deténgase si aumenta el dolor o pierde fuerza.",
    fuente: "AAOS, Rotator Cuff Tears y Rotator Cuff and Shoulder Conditioning Program. NHS, Shoulder pain.",
  },
  {
    clave: "esguince-muneca",
    boton: "Esguince de muñeca",
    titulo: "Esguince de muñeca y uso gradual de la mano",
    porque: [
      "Una fractura pequeña cerca del pulgar puede parecer un esguince. Si el dolor persiste después de caer sobre la mano, solicite una nueva valoración.",
    ],
    grupos: [
      { titulo: "Cómo proteger la muñeca", items: [
        "Si le indicaron una férula, úsela como le enseñaron. Al descansar, eleve la mano si está hinchada.",
        "Evite apoyar el peso del cuerpo en esa mano, retorcer herramientas o apretar con fuerza. Retome las tareas permitidas con la muñeca alineada y el antebrazo apoyado.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Si le duele la base del pulgar tras una caída o no puede agarrar objetos, busque valoración hoy. No pruebe la fuerza de la mano con peso.",
        "Acuda a emergencia si la muñeca cambia de forma, pierde sensibilidad o los dedos se ponen fríos o azulados.",
      ] },
    ],
    comparar: [
      { figura: "muneca-mal", bien: false, texto: "Sostener una carga con la muñeca doblada." },
      { figura: "muneca-bien", bien: true, texto: "Mantener la muñeca alineada en tareas autorizadas." },
    ],
    fuente: "AAOS, Wrist Sprains. NHS, Sprains and strains y Wrist pain.",
  },
  {
    clave: "esguince-rodilla",
    boton: "Esguince de rodilla",
    titulo: "Esguince de rodilla y recuperación de la estabilidad",
    porque: [
      "El apoyo que puede hacer depende del ligamento lesionado y de la estabilidad de la rodilla. Confirme cuánto peso puede poner sobre la pierna antes de caminar.",
    ],
    grupos: [
      { titulo: "Cuidados y trabajo", items: [
        "Use muletas o rodillera si se las indicaron. Mientras haya inestabilidad, evite girar sobre el pie apoyado, arrodillarse y trabajar en alturas.",
        "Retome primero las tareas autorizadas en piso regular, con recorridos cortos y cambios de postura. Antes de volver a subir escaleras con carga, pida una revisión.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Busque atención urgente si la rodilla se traba, se hincha rápido, falla al caminar o no puede apoyar. También si está roja y caliente y tiene fiebre.",
        "Acuda a emergencia si la pierna se deforma o el pie se pone frío, azulado o pierde sensibilidad.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "cuadriceps-isometrico", titulo: "Activar el muslo con apoyo", pasos: ["Solo si se lo indicaron, apoye la pierna con una toalla bajo la rodilla.", "Contraiga suavemente el muslo hacia la toalla y relaje."], dosis: ["Según su rehabilitación"] },
    ],
    nota: "Si aumenta el dolor o la hinchazón, suspenda el ejercicio y consulte antes de avanzar.",
    fuente: "AAOS, Collateral Ligament Injuries. NHS, Knee pain y Sprains and strains.",
  },
  {
    clave: "tendinitis-codo-medial",
    boton: "Tendinitis interna del codo · epitrocleitis",
    titulo: "Dolor en la cara interna del codo al agarrar o girar",
    palabras: ["epicondilitis medial", "codo de golfista"],
    porque: [
      "En esta zona se unen tendones que ayudan a doblar la muñeca. Puede doler al apretar un mango o girar una herramienta contra resistencia.",
    ],
    grupos: [
      { titulo: "En el trabajo y en casa", items: [
        "Alterne las tareas que requieren agarre fuerte, gire con menos esfuerzo y mantenga la muñeca alineada. Use ambas manos cuando sea seguro.",
        "La rehabilitación puede incluir fortalecimiento del antebrazo. Acuerde con fisioterapia qué resistencia usar y qué cambios hacer si los síntomas aumentan.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Consulte pronto si nota debilidad o un hormigueo que llega al anular o al meñique.",
        "Busque atención urgente si pierde sensibilidad, tiene dificultad marcada para mover el codo o aparece hinchazón caliente con fiebre.",
      ] },
    ],
    fuente: "Johns Hopkins Medicine, Medial Epicondylitis. Mayo Clinic, Golfer’s elbow. NHS, Elbow and arm pain.",
  },
  {
    clave: "tendinitis-muneca-pulgar",
    boton: "Tendinitis de muñeca y pulgar · De Quervain",
    titulo: "De Quervain y dolor del lado del pulgar",
    porque: [
      "Los tendones que mueven el pulgar pasan por un canal en la muñeca. Agarrar, retorcer o levantar objetos con el pulgar muy separado puede aumentar el dolor.",
    ],
    grupos: [
      { titulo: "Cómo adaptar las tareas", items: [
        "Reduzca los movimientos repetidos de lado a lado de la muñeca. Evite sujetar peso solo entre el pulgar y el índice. Pruebe sostener objetos con las dos manos.",
        "Si le indicaron férula de muñeca y pulgar, respete el horario acordado. Revise qué herramientas puede manejar con seguridad mientras la usa.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Si el dolor persiste o empezó tras una caída, pida una valoración antes de continuar los ejercicios.",
        "Busque atención urgente si no puede mover la muñeca o agarrar objetos, pierde sensibilidad o nota una hinchazón roja y caliente con fiebre.",
      ] },
    ],
    fuente: "MedlinePlus, Tendinitis de De Quervain. AAOS, De Quervain’s Tenosynovitis. NHS, Wrist pain.",
  },
  {
    clave: "tendinitis-rotuliana",
    boton: "Tendinitis rotuliana · tendón debajo de la rótula",
    titulo: "Dolor del tendón debajo de la rótula al hacer esfuerzo",
    palabras: ["tendinitis rodilla", "tendinitis patelar"],
    porque: [
      "El tendón rotuliano ayuda a estirar la rodilla. Un aumento brusco de saltos, escaleras o trabajo en cuclillas puede desencadenar dolor justo debajo de la rótula.",
    ],
    grupos: [
      { titulo: "Cómo ajustar la carga", items: [
        "Reduzca las actividades que aumentan el dolor, como saltos, cuclillas profundas y escaleras con peso. Acuerde una alternativa temporal en su puesto.",
        "Siga el fortalecimiento gradual indicado. Anote cómo se siente al terminar el turno y al día siguiente. Si empeora, reduzca la carga y consulte antes de aumentarla.",
      ] },
      { titulo: "Cuándo buscar ayuda", alarma: true, items: [
        "Si tras un salto o golpe siente un dolor brusco o un chasquido y no puede estirar la rodilla, suspenda la actividad y acuda a emergencia.",
        "Busque atención urgente si no puede apoyar, la rodilla cede o se hincha rápidamente.",
      ] },
    ],
    fuente: "Royal United Hospitals Bath, Patellar tendinopathy. AAOS, Patellar Tendon Tear. NHS, Knee pain.",
  },
  {
    clave: "tendinitis-aquiles",
    boton: "Tendinitis de Aquiles · dolor detrás del talón",
    titulo: "Dolor del tendón de Aquiles detrás del talón",
    porque: [
      "El tendón de Aquiles conecta la pantorrilla con el talón y ayuda a impulsarse al caminar. La ubicación del dolor importa al elegir ejercicios.",
    ],
    grupos: [
      { titulo: "Cuidados y trabajo", items: [
        "Reduzca temporalmente las pendientes, escaleras o caminatas largas que aumenten el dolor. Prefiera recorridos en piso regular y calzado de seguridad que no roce el tendón.",
        "Si le duele donde el tendón se une al talón, evite dejar caer el talón desde el borde de un escalón. Revise la carga con fisioterapia.",
      ] },
      { titulo: "Cuándo buscar atención urgente", alarma: true, items: [
        "Si sintió un chasquido o un golpe repentino detrás del tobillo, suspenda la actividad y busque valoración urgente, especialmente si le cuesta caminar o impulsarse.",
        "Evite estirar el tendón o ponerse en puntas para probar la fuerza tras esa lesión.",
      ] },
    ],
    practica: "Ejercicios según indicación",
    ejercicios: [
      { figura: "puntas-pie", titulo: "Elevar los talones con apoyo", pasos: ["Si se lo autorizaron, use ambos pies en piso plano y sujétese a un apoyo firme.", "Suba lentamente los talones y vuelva al piso sin rebotes."], dosis: ["Sin usar escalón"] },
    ],
    nota: "Si el dolor aumenta durante o después del ejercicio, suspenda la progresión y consulte.",
    fuente: "MedlinePlus, Tendinitis de Aquiles. AAOS, Achilles Tendinitis. NHS, Heel pain.",
  },
];
