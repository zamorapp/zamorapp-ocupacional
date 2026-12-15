// Referencias de consulta. Las propuestas de organización de turnos y citas son ejemplos prácticos.
const trabajo = {
  entidad: "OMS",
  titulo: "La salud mental en el trabajo",
  url: "https://www.who.int/es/news-room/fact-sheets/detail/mental-health-at-work",
};
const autocuidado = {
  entidad: "NIMH",
  titulo: "El cuidado de su salud mental",
  url: "https://www.nimh.nih.gov/health/topics/espanol/el-cuidado-de-su-salud-mental/el-cuidado-de-su-salud-mental",
};
const guiaEstres = {
  entidad: "OMS",
  titulo: "En tiempos de estrés, haz lo que importa",
  url: "https://www.who.int/docs/default-source/mental-health/sh-2020-spa-3-web.pdf",
};
const violencia = {
  entidad: "OIT",
  titulo: "Convenio sobre la violencia y el acoso, núm. 190 (arts. 1, 3 y 10)",
  url: "https://www.ilo.org/es/media/220856/download",
};
const apnea = {
  entidad: "NHLBI",
  titulo: "Síntomas de la apnea del sueño",
  url: "https://www.nhlbi.nih.gov/es/salud/apnea-del-sueno/sintomas",
};
const vigilancia = {
  entidad: "OIT",
  titulo: "Principios directivos técnicos y éticos relativos a la vigilancia de la salud de los trabajadores",
  url: "https://www.ilo.org/es/media/305551/download",
};

export const fuentesBienestarMental: Record<string, { entidad: string; titulo: string; url: string; aporte: string }[]> = {
  higiene: [
    { ...autocuidado, aporte: "Descanso, prioridades, gratitud y apoyo social." },
    { ...trabajo, aporte: "Identificación de riesgos en la jornada." },
  ],
  meditacion: [
    { entidad: "NCCIH", titulo: "Meditación y atención plena. Eficacia y seguridad", url: "https://www.nccih.nih.gov/health/meditation-and-mindfulness-effectiveness-and-safety", aporte: "Beneficios posibles y efectos adversos." },
    { ...guiaEstres, aporte: "Volver a centrar la atención en el presente." },
  ],
  estres: [
    { entidad: "OMS", titulo: "Estrés", url: "https://www.who.int/es/news-room/questions-and-answers/item/stress", aporte: "Señales habituales y cuidado diario." },
    { ...trabajo, aporte: "Revisión de las condiciones de trabajo." },
    { ...guiaEstres, aporte: "Pausas y atención a la respiración." },
  ],
  sobrecarga: [
    { ...trabajo, aporte: "Carga, ritmo y control de las tareas." },
    { entidad: "OMS", titulo: "Desgaste profesional en la CIE-11", url: "https://www.who.int/news-room/detail/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases", aporte: "Características del agotamiento laboral." },
    { ...autocuidado, aporte: "Prioridades y límites realistas." },
  ],
  acoso: [
    { ...violencia, aporte: "Conductas, vías de apoyo y privacidad." },
    { entidad: "Acas", titulo: "Qué hacer ante el acoso laboral", url: "https://www.acas.org.uk/bullying-at-work/if-you-think-youre-being-bullied", aporte: "Registro seguro de los hechos." },
  ],
  emocional: [
    { ...guiaEstres, aporte: "Reconocer emociones y elegir cómo actuar." },
    { ...trabajo, aporte: "Escucha activa y comunicación abierta." },
  ],
  gerentes: [
    { ...trabajo, aporte: "Apoyo del supervisor y ajustes laborales." },
    { ...violencia, aporte: "Protección ante el maltrato y privacidad." },
  ],
  ansiedad: [
    { entidad: "OMS", titulo: "Trastornos de ansiedad", url: "https://www.who.int/es/news-room/fact-sheets/detail/anxiety-disorders", aporte: "Síntomas, atención y autocuidado." },
    { entidad: "NHS Kent", titulo: "Ataques de pánico", url: "https://www.kentcht.nhs.uk/leaflet/panic-attacks/", aporte: "Ejercicio sensorial y respiración suave." },
    { entidad: "MedlinePlus", titulo: "Reconocimiento de emergencias médicas", url: "https://medlineplus.gov/spanish/ency/article/001927.htm", aporte: "Señales que requieren ayuda inmediata." },
  ],
  animo: [
    { entidad: "OMS", titulo: "Trastorno depresivo (depresión)", url: "https://www.who.int/es/news-room/fact-sheets/detail/depression", aporte: "Síntomas, apoyo y actividades cotidianas." },
    { entidad: "OMS", titulo: "Suicidio. Preguntas y respuestas", url: "https://www.who.int/es/news-room/questions-and-answers/item/suicide", aporte: "Apoyo inmediato y atención de crisis." },
  ],
  sueno: [
    { entidad: "CDC", titulo: "El sueño y sus hábitos", url: "https://www.cdc.gov/sleep/about/index.html", aporte: "Horas de sueño y preparación del descanso." },
    { entidad: "NIOSH", titulo: "Fatiga al conducir en el trabajo", url: "https://www.cdc.gov/niosh/motor-vehicle/driver-fatigue/index.html", aporte: "Turnos y seguridad al conducir." },
    { ...apnea, aporte: "Ronquidos, pausas respiratorias y somnolencia." },
  ],
  insomnio: [
    { entidad: "NHLBI", titulo: "Diagnóstico del insomnio", url: "https://www.nhlbi.nih.gov/es/salud/insomnio/diagnostico", aporte: "Diario de sueño y duración de los síntomas." },
    { entidad: "NHLBI", titulo: "Tratamiento del insomnio", url: "https://www.nhlbi.nih.gov/es/salud/insomnio/tratamiento", aporte: "Terapia cognitivo-conductual para el insomnio." },
    { ...apnea, aporte: "Signos que requieren valoración." },
  ],
  "vida-sana": [
    { entidad: "OMS", titulo: "Actividad física", url: "https://www.who.int/es/news-room/fact-sheets/detail/physical-activity", aporte: "Movimiento semanal en adultos." },
    { entidad: "OMS", titulo: "Alimentación saludable", url: "https://www.who.int/es/news-room/fact-sheets/detail/healthy-diet", aporte: "Variedad, fibra y reducción de sal y azúcares." },
    { entidad: "MedlinePlus", titulo: "Vida saludable", url: "https://medlineplus.gov/spanish/ency/article/002393.htm", aporte: "Prevención y consumo de tabaco y alcohol." },
  ],
  "evaluacion-preempleo": [
    { ...vigilancia, aporte: "Tareas y riesgos antes de la incorporación." },
  ],
  "evaluacion-periodica": [
    { ...vigilancia, aporte: "Controles según las exposiciones del puesto." },
  ],
  "evaluacion-prevacacional": [
    { entidad: "CDC", titulo: "Viajeros con enfermedades crónicas", url: "https://www.cdc.gov/yellow-book/hcp/travelers-with-additional-considerations/travelers-with-chronic-illnesses.html", aporte: "Preparación del tratamiento si va a viajar." },
    { ...vigilancia, aporte: "Continuidad del seguimiento de salud." },
  ],
  "evaluacion-postvacacional": [
    { ...vigilancia, aporte: "Revisión de cambios en las tareas y los riesgos." },
  ],
  "evaluacion-egreso": [
    { ...vigilancia, aporte: "Seguimiento tras finalizar una exposición." },
  ],
  "evaluacion-reintegro": [
    { ...vigilancia, aporte: "Retorno al trabajo tras una ausencia por salud." },
    { ...trabajo, aporte: "Apoyos para la reincorporación por salud mental." },
  ],
  "evaluacion-cambio-puesto": [
    { ...vigilancia, aporte: "Adaptación del puesto y nuevas exposiciones." },
  ],
};
