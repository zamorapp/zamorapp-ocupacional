import type { TemaBienestar } from "./bienestar";

export const TEMAS_OSTEOMUSCULARES: TemaBienestar[] = [
  {
    clave: "lumbalgia-traumatica",
    boton: "Lumbalgia traumática · después de un golpe o caída",
    titulo: "Lumbalgia después de un golpe, una caída o un accidente",
    grupos: [
      { titulo: "Después de la valoración", items: [
        "Siga el plan de movimiento y control que le indicaron. Antes de hacer estiramientos, manipular la espalda o levantar peso, confirme qué puede hacer con seguridad.",
        "Si le autorizaron caminar, empiece con trayectos cortos a un paso cómodo. Cambie de postura según lo tolere.",
      ] },
      { titulo: "En el trabajo", items: [
        "Informe cómo ocurrió el golpe y qué movimientos provocan dolor. Acuerde la reincorporación a cargas, vibración o conducción según su evaluación.",
      ] },
      { titulo: "Acuda a emergencia", alarma: true, items: [
        "Si el dolor empezó después de un accidente importante y aún no lo han evaluado, acuda a emergencia.",
        "Busque atención inmediata si pierde fuerza en las piernas, siente adormecimiento entre las piernas o presenta dificultad nueva para orinar o controlar la orina o las heces.",
      ] },
    ],
    fuente: "NHS, Back pain. NICE NG59, Low back pain and sciatica in over 16s.",
  },
  {
    clave: "manguito-rotador",
    boton: "Lesión del manguito rotador · cuidados y rehabilitación",
    titulo: "Lesión del manguito rotador: cuidados del hombro y vuelta al trabajo",
    palabras: ["tendinitis hombro", "tendinopatía hombro", "desgarro supraespinoso"],
    porque: ["El manguito rotador ayuda a elevar y girar el brazo. Su plan depende de si hay sobrecarga del tendón, desgarro o una reparación quirúrgica."],
    grupos: [
      { titulo: "Adapte las tareas", items: [
        "Acerque herramientas y materiales al cuerpo. Acuerde una reducción temporal de alcances por encima del hombro, cargas con el brazo extendido y empujes o tirones fuertes.",
        "Siga la rehabilitación indicada, con progresión de movilidad y fuerza según el diagnóstico. Si le operaron, respete los límites de movimiento y carga del equipo tratante.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Si después de una caída o tirón perdió de golpe la fuerza o no puede levantar el brazo, busque una valoración pronta antes de iniciar ejercicios.",
        "Acuda a emergencia si el hombro se deforma o la mano se pone fría, pálida o adormecida después del golpe.",
      ] },
    ],
    practica: "Adaptación y ejercicio según indicación",
    ejercicios: [
      { figura: "rotacion-externa", titulo: "Recupere la rotación de forma gradual", pasos: ["Si se lo indicaron, mantenga el codo junto al cuerpo durante el ejercicio. Use únicamente la resistencia autorizada."], dosis: ["Progrese con fisioterapia"] },
    ],
    fuente: "Guía APTA/JOSPT 2025 sobre tendinopatía del manguito rotador, doi:10.2519/jospt.2025.13182. AAOS OrthoInfo, Rotator Cuff Tears.",
  },
  {
    clave: "esguince-muneca",
    boton: "Esguince de muñeca",
    titulo: "Esguince de muñeca: protección y uso gradual de la mano",
    grupos: [
      { titulo: "Durante la recuperación", items: [
        "Use la férula si se la indicaron. Evite apoyar el peso del cuerpo en la mano lesionada, retorcer herramientas o apretar con fuerza hasta que le autoricen esas tareas.",
        "Al retomar el trabajo, mantenga la muñeca alineada con el antebrazo. Use apoyos o herramientas que reduzcan el esfuerzo de agarre.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Si el dolor se concentra cerca de la base del pulgar tras caer sobre la mano, o si la molestia persiste, pida una reevaluación. Puede haber una fractura que inicialmente se parezca a un esguince.",
        "Acuda a emergencia si hay deformidad, pérdida de sensibilidad o dedos fríos o azulados.",
      ] },
    ],
    comparar: [
      { figura: "muneca-mal", bien: false, texto: "Trabajar con la muñeca doblada y cargar peso durante la recuperación." },
      { figura: "muneca-bien", bien: true, texto: "Mantener la muñeca alineada al retomar tareas permitidas." },
    ],
    fuente: "AAOS OrthoInfo, Wrist Sprains. NHS, Sprains and strains.",
  },
  {
    clave: "esguince-rodilla",
    boton: "Esguince de rodilla",
    titulo: "Esguince de rodilla: estabilidad y retorno gradual",
    grupos: [
      { titulo: "Cuidados y trabajo", items: [
        "Respete la carga autorizada y use muletas o rodillera si se las indicaron. Evite pivotes, giros, arrodillarse y subir o bajar escaleras con carga mientras la rodilla esté inestable.",
        "Acuerde una vuelta gradual. Empiece por tareas que permitan alternar posturas, con trayectos cortos y piso regular. Su equipo tratante debe decidir cuándo aumentar la exigencia.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Busque valoración pronta si la rodilla se bloquea, cede al caminar, se hincha rápido tras la lesión o no puede apoyar.",
        "Acuda a emergencia si la pierna se deforma o el pie se pone frío, pálido o adormecido.",
      ] },
    ],
    practica: "Ejercicio según indicación",
    ejercicios: [
      { figura: "cuadriceps-isometrico", titulo: "Active el muslo con apoyo", pasos: ["Si fue autorizado, coloque una toalla bajo la rodilla y contraiga suavemente el muslo con la pierna apoyada."], dosis: ["Según el plan de rehabilitación"] },
    ],
    fuente: "AAOS OrthoInfo, Collateral Ligament Injuries. Guía APTA/JOSPT, Knee Ligament Sprain Revision 2017.",
  },
  {
    clave: "tendinitis-codo-medial",
    boton: "Tendinitis interna del codo · epitrocleitis",
    titulo: "Tendinitis en la cara interna del codo: agarre y esfuerzo",
    palabras: ["epicondilitis medial", "codo de golfista"],
    grupos: [
      { titulo: "En el trabajo y en casa", items: [
        "Cambie temporalmente las tareas que exigen apretar con fuerza, flexionar la muñeca repetidamente o girar herramientas contra resistencia. Reparta el esfuerzo y mantenga la muñeca alineada.",
        "La rehabilitación puede incluir carga gradual de la musculatura que flexiona la muñeca. Acuerde los ejercicios y la intensidad antes de añadir pesas o bandas.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Consulte si el dolor se acompaña de hormigueo persistente hacia el meñique o el anular, o si pierde fuerza en la mano.",
      ] },
    ],
    fuente: "AAOS OrthoInfo, Golfer's Elbow (Medial Epicondylitis).",
  },
  {
    clave: "tendinitis-muneca-pulgar",
    boton: "Tendinitis de muñeca y pulgar · De Quervain",
    titulo: "De Quervain: cuidado de los tendones del pulgar y la muñeca",
    grupos: [
      { titulo: "En las tareas repetitivas", items: [
        "Reduzca la pinza fuerte con el pulgar y los movimientos repetidos de desviación de la muñeca. Use las dos manos para sostener objetos y adapte el tamaño del mango cuando sea posible.",
        "Si le indicaron una férula para muñeca y pulgar, úsela según el horario acordado. Revise con el servicio médico qué tareas puede hacer mientras la usa.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Pida revisión si el dolor sigue limitando el agarre pese a los ajustes. Si comenzó tras una caída sobre la mano, requiere valoración de la lesión antes de tratarlo como tendinitis.",
      ] },
    ],
    fuente: "AAOS OrthoInfo, De Quervain's Tendinosis.",
  },
  {
    clave: "tendinitis-rotuliana",
    boton: "Tendinitis rotuliana · tendón debajo de la rótula",
    titulo: "Tendinopatía rotuliana: dolor debajo de la rótula con esfuerzo",
    palabras: ["tendinitis rodilla", "tendinitis patelar"],
    grupos: [
      { titulo: "Ajuste la carga de la rodilla", items: [
        "Reduzca temporalmente los saltos, escaleras repetidas, cuclillas profundas y levantamientos que aumenten el dolor anterior de rodilla. Acuerde una forma alternativa de hacer esas tareas.",
        "Aumente la fuerza del muslo y la carga del tendón según su plan de rehabilitación. Comunique si el dolor empeora después del turno o al día siguiente.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Si tuvo un dolor brusco tras un salto o golpe y ahora no puede estirar la rodilla o levantar la pierna recta, busque valoración urgente.",
      ] },
    ],
    fuente: "Breda y cols., ejercicio de carga progresiva en tendinopatía rotuliana, BJSM, doi:10.1136/bjsports-2020-103403. AAOS OrthoInfo, Patellar Tendon Tear.",
  },
  {
    clave: "tendinitis-aquiles",
    boton: "Tendinitis de Aquiles · dolor detrás del talón",
    titulo: "Tendinopatía de Aquiles: dosificar el esfuerzo al caminar",
    grupos: [
      { titulo: "Cuidados y trabajo", items: [
        "Reduzca temporalmente escaleras, pendientes y trayectos largos que agraven el dolor detrás del talón. Acuerde tareas en piso regular y use calzado de protección que no roce el tendón.",
        "Siga la progresión de carga indicada. Si el dolor está justo donde el tendón se une al talón, consulte antes de bajar el talón por debajo de un escalón.",
      ] },
      { titulo: "Cuándo consultar", alarma: true, items: [
        "Si sintió un chasquido o un golpe repentino detrás del tobillo y ahora no puede impulsarse o ponerse en puntas, suspenda el ejercicio y busque valoración urgente.",
      ] },
    ],
    practica: "Ejercicio según indicación",
    ejercicios: [
      { figura: "puntas-pie", titulo: "Eleve los talones con apoyo", pasos: ["Si fue autorizado, empiece sobre piso plano con ambos pies y apoyo firme. Progrese según la valoración clínica."], dosis: ["Carga progresiva"] },
    ],
    fuente: "Guía APTA/JOSPT 2024 sobre tendinopatía de la porción media de Aquiles, doi:10.2519/jospt.2024.0302. AAOS OrthoInfo, Achilles Tendon Rupture.",
  },
];
