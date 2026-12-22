import { codigoEvaluacion } from "./aptitud-contexto";
import { temaEvaluacion } from "./recomendaciones-evaluacion";
import { CLAVES_PREVENCION, PREVENCION, fichaPrevencion, type ClavePrevencion } from "./prevencion-salud";
import { CODIGOS_ORIENTACION, ORIENTACIONES, compatibleConEdad, identificarOrientacion, normalizarNombre,
  type CodigoOrientacion } from "./orientaciones-contextuales";
import type { Referencia } from "./fuentes-prevencion";

type Dx = { cie10?: string | null; descripcion?: string | null };
type Motivo = { codigo?: string | null; nombre?: string | null };
export type Coincidencia = {
  orientacion?: CodigoOrientacion;
  perfil?: ClavePrevencion;
  nivel: "dirigida" | "urgente" | "apoyo" | "revisar";
  nota?: string;
  fuente?: Referencia;
  extra?: string;
};

const normal = normalizarNombre;
const revisar = (nota: string): Coincidencia => ({ nivel: "revisar", nota });
const dirigida = (perfil: ClavePrevencion, extra?: string): Coincidencia => ({ nivel: "dirigida", perfil, extra });
const urgente = (nota: string, fuente: Referencia, perfil: ClavePrevencion = "urgente"): Coincidencia =>
  ({ nivel: "urgente", perfil, nota, fuente });

// No usar coincidencias parciales de códigos. En particular K42.0 y K42.1
// tienen prioridad opuesta a la orientación de rutina de K42.9.
const pared = /\b(?:hernias?|herniacion(?:es)?) (?:de (?:la |la region |region |el )?|del |en (?:la |el )?(?:region )?)?(?:(?:pequena|recurrente|recidivante|bilateral|derecha|izquierda|de pared|abdominal|del anillo|anillo|linea media) )?(?:(?:(?:para|peri|supra|infra|yuxta|sub) ?)?umbilical(?:es)?|ombligo|inguinal(?:es)?|crural(?:es)?|femoral(?:es)?|ventral(?:es)?|epigastricas?|incisional(?:es)?|parastomal(?:es)?|de pared abdominal|pared abdominal|abdominal(?:es)?)\b|\beventracion(?:es)?\b/;
const otraHernia = /\bhernias? (?:de )?(?:hiat(?:al|o)|diafragmatica|discal|de disco|disco|lumbar|cervical|nucleo pulposo)\b/;
const sinConfirmar = /\b(?:antecedentes?|historia (?:familiar|de)|niega|negad[ao]|sin constatar|ausente|descart\w*|a confirmar|por confirmar|en estudio|sospech\w*|posible|aparente|probable|presuntiv\w*|dudosa?|no (?:se )?(?:evidencia\w*|detecta\w*|presenta\w*|observa\w*|hay|tiene|refiere|padece|palpa|encuentra|es portador de|confirmad[ao]|hernia)|negativ[oa] para|ausencia de|sin (?:signos de |evidencia de |datos de |indicios de |presencia de |datos clinicos de |evidencias de |hallazgos de |historia de |ninguna )?(?:hernia\w*|hta|hipertension|diabetes|asma|patologia)|resuelt[ao]|corregid[ao]|operad[ao]|reparad[ao]|(?:post?|pre) ?(?:operatori\w*|quirurgic\w*)|hernioplastia|herniorrafia)\b/;

function complicacionPared(t: string) {
  const signos = "(?:obstru\\w*|gangren\\w*|estrangul\\w*|incarcer\\w*|encarcel\\w*|atasca\\w*|irreduc\\w*|complic\\w*|vomit\\w*|dolor(?: intenso| subito)?|cambio de color)";
  // «Sin obstrucción ni gangrena» y «con obstrucción, sin gangrena»
  // no tienen el mismo alcance. Se retira únicamente el hallazgo negado.
  const afirmado = t.replace(new RegExp("\\b(?:sin|no|niega) (?:signos de |evidencia de |datos de )?" +
    signos + "(?: (?:ni |o |y )?" + signos + ")*\\b", "g"), "");
  return /\b(obstru\w*|gangren\w*|estrangul\w*|incarcer\w*|encarcel\w*|atasca\w*|irreduc\w*|irretornable\w*|no reduc\w*|no se reduce|no reductible|no se puede reducir|complicad\w*|vomit\w*|dolor (intenso|subito|severo|agudo)|muy doloros\w*|cambio de color|no expulsa gases|isquemi\w*)\b/.test(afirmado);
}

const paredInmediata = () => urgente("Posible complicación de hernia. Confirma el cuadro de inmediato y prioriza la atención urgente.", "complicaciones", "paredUrgente");
const codigosPared = /^(K4[01][29]?|K429?|K43[259]?|K458?|K469?)$/;
const complicada = /^K4(?:[01][0134]|2[01]|3[013467]|[56][01])$/;

const prioridad: [RegExp, Referencia, string, ClavePrevencion?][] = [
  [/^(I6[0-4]\d?|G45\d?)$/, "ictus", "Descartar un evento neurológico agudo incluso si los síntomas cedieron."],
  [/^(I2[12]\d?|I501|R07[124])$/, "torax", "Valorar de inmediato la situación cardiopulmonar."],
  [/^J46$/, "crisisAsma", "Priorizar la valoración respiratoria inmediata."],
  [/^(T782|T783)$/, "alergia", "Valorar de inmediato la vía aérea y la respiración."],
  [/^(H33[0-5]|B872)$/, "ocular", "Priorizar la valoración oftalmológica urgente."],
  [/^(K44[01]|R100|D733)$/, "abdomen", "Valorar de inmediato un posible cuadro abdominal agudo."],
  [/^(K2[5-8][012456]|K92[012])$/, "sangrado", "Revisar de inmediato la posibilidad de hemorragia o perforación digestiva."],
  [/^T(?:5\d|6[0-5])\d?$/, "toxicos", "Comprobar el agente implicado y priorizar la atención toxicológica.", "intoxicacion"],
  [/^T670$/, "golpeCalor", "Activar la respuesta al golpe de calor sin demora.", "termica"],
  [/^E272$/, "suprarrenal", "Posible crisis suprarrenal. Requiere atención inmediata."],
  [/^(A392|A4[01]\d?)$/, "infeccion", "Priorizar la evaluación inmediata de una infección grave."],
  [/^O00\d?$/, "ectopico", "Atención obstétrica inmediata ante posible embarazo ectópico."],
  [/^O(20\d?|225|47\d?|69\d?|71\d?|75\d?)$/, "materna", "Valorar de inmediato el contexto obstétrico y los signos maternos de alarma."],
  [/^S0[269]\d?$/, "cabeza", "Valorar el traumatismo de cabeza y sus posibles complicaciones."],
  [/^S[123456789]2\d?$/, "fracturas", "Priorizar atención de la fractura y evitar manipular la zona."],
  [/^S(43[0-3]|530|730|830|930)$/, "luxacion", "Revisar posible luxación aguda antes de recomendar movilización."],
  [/^S[4-9]7\d?$/, "aplastamiento", "Una lesión por aplastamiento requiere atención urgente."],
  [/^(S(21|27|34|64|66|95)\d?|T05\d?|X99\d?)$/, "urgencias", "Priorizar valoración de lesiones graves o con compromiso funcional."],
  [/^T(20|23|29)\d?$/, "quemaduras", "Valorar de inmediato la extensión, profundidad y localización de las quemaduras."],
];

// Cada entrada delimita las categorías y subcategorías interpretables.
// No deducir un subtipo, extremidad, profesión, origen laboral o aptitud.
const codigos: [RegExp, ClavePrevencion, string?][] = [
  [/^I10$/, "presion"], [/^(E1[0-4]9?|R739)$/, "glucosa"], [/^(E66[0189]?|E78[0-59]?)$/, "metabolismo"],
  [/^(I451|I47[019]?|I49[0-59]?|I519|R00[01]|R011)$/, "cardiaco"],
  [/^I95[01289]?$/, "hipotension"], [/^(I839|I872)$/, "venas"], [/^D(50[0189]?|649)$/, "sangre"],
  [/^E0[35]\d?$/, "tiroides"], [/^E4[14][01]?$/, "nutricion"],
  [/^(M54[34589]|M51[13])$/, "espalda"], [/^(M542|M531)$/, "cuello"], [/^M41[0-589]?$/, "escoliosis"],
  [/^M654$/, "articulaciones", "tendinitis-muneca-pulgar"], [/^M765$/, "articulaciones", "tendinitis-rotuliana"],
  [/^M770$/, "articulaciones", "tendinitis-codo-medial"], [/^M755$/, "articulaciones", "hombro"],
  [/^M(021|069|13[089]?|19[0189]?|2[01]0|236|24[24]|25[45]|621|65[23]|670|70[35]|77[235]|791)$/, "articulaciones"],
  [/^G(57[68]|580|56[012])$/, "nervios"], [/^S834$/, "esguince", "esguince-rodilla"],
  [/^S(600|900|934|635)$/, "esguince"], [/^S(010|51|61|81)\d?$/, "heridas"],
  [/^(T210|T300|L55[019])$/, "quemadura"], [/^L(209|23[89]|259)$/, "piel"], [/^L0[23]\d?$/, "infeccionPiel"],
  [/^J(0[26]\d?|209|22)$/, "respiratorio"], [/^B349$/, "viral"], [/^J45[0189]?$/, "asma"],
  [/^J30[1-4]?$/, "rinitis"], [/^T784$/, "alergia"], [/^H9(0\d?|1[0189]?)$/, "audicion"],
  [/^H(25[0-29]?|269|52[0-479]|546|472)$/, "vista"], [/^E86$/, "calor"], [/^G47[09]$/, "sueno"],
  [/^F41[01289]?$/, "mental", "ansiedad"], [/^F32[01]$/, "mental", "animo"],
  [/^(R42|H81[0-389])$/, "mareo"], [/^R55$/, "desmayo"], [/^(R51|G43[01289]?)$/, "cefalea"], [/^G40\d?$/, "epilepsia"],
  [/^K(25[379]?|29\d?|30|21[09]?|449)$/, "digestivo"], [/^(R10[1234]?|N801)$/, "abdomen"],
  [/^(K5[89][019]|R11|A050|I845)$/, "intestino"], [/^N(008|058|281)$/, "renal"], [/^N(200|23|390)$/, "orina"],
  [/^(I861|N433|N45[09]?)$/, "escrotal"], [/^A(539|630)$/, "sexual"], [/^(Z33|O308|O265)$/, "gestacion"],
  [/^(G129|G619|G710)$/, "movilidad"], [/^(S699|S763|S799|S999|Y850)$/, "recuperacion"],
  [/^(C712|C837)$/, "oncologia"], [/^J42$/, "respiracion"], [/^M341$/, "frio"],
  [/^L600$/, "pies"], [/^(K062|R196)$/, "boca"], [/^L80$/, "solar"],
  [/^(L291|N512)$/, "intimo"], [/^(D252|N87)$/, "ginecologia"], [/^F70$/, "participacion"],
  [/^O810$/, "posparto"], [/^I679$/, "neurovascular"], [/^D292$/, "escrotal"],
];

const texto: [RegExp, ClavePrevencion, string?][] = [
  [/^(?:hta|hipertension arterial|hipertension esencial|hipertension primaria|presion arterial alta)\b/, "presion"],
  [/^(diabetes (?:mellitus|tipo [12])|dm ?[12]|hipergl[ui]cemia)\b/, "glucosa"],
  [/^(obesidad|sobrepeso|dislipemia|dislipidemia|hipercolesterolemia|hipertrigliceridemia)\b/, "metabolismo"],
  [/^(hipotension|presion arterial baja)\b/, "hipotension"], [/^(hipotiroidismo|hipertiroidismo)\b/, "tiroides"],
  [/^(lumbalgia|lumbago|dolor lumbar|ciatica|lumbociatalgia|hernia (?:de disco|discal) lumbar)\b/, "espalda"],
  [/^(cervicalgia|dolor de cuello|hernia (?:de disco|discal) cervical)\b/, "cuello"],
  [/^escoliosis\b/, "escoliosis"], [/^(artralgia|artrosis|tendinitis|dolor articular|bursitis)\b/, "articulaciones"],
  [/^(varices (?:en |de )?(?:miembros inferiores|piernas)|insuficiencia venosa)\b/, "venas"],
  [/^esguince\b/, "esguince"], [/^dermatitis\b/, "piel"], [/^rinitis alergica\b/, "rinitis"],
  [/^asma\b/, "asma"], [/^(infeccion viral|virosis|sindrome viral)\b/, "viral"], [/^hipoacusia\b/, "audicion"],
  [/^(miopia|astigmatismo|hipermetropia)\b/, "vista"], [/^insomnio\b/, "sueno"],
  [/^(ansiedad|trastorno de ansiedad)\b/, "mental", "ansiedad"], [/^depresion\b/, "mental", "animo"],
  [/^(vertigo|mareo|sindrome vertiginoso)\b/, "mareo"], [/^(sincope|desmayo)\b/, "desmayo"],
  [/^(migrana|cefalea)\b/, "cefalea"], [/^epilepsia\b/, "epilepsia"],
  [/^(gastritis|hernia (?:hiatal|de hiato)|reflujo gastroesofagico)\b/, "digestivo"],
  [/^(infeccion (?:de vias urinarias|urinaria)|litiasis renal|calculo renal)\b/, "orina"],
  [/^(hidrocele|varicocele)\b/, "escrotal"], [/^exposicion (?:a |laboral a )?(?:polvo|vapores|irritantes)\b/, "exposicion"],
];

// Orientación de continuidad explícitamente identificada como general. Nunca
// equiparar una enfermedad rara, un código de contacto o una secuela con otra entidad.
const soloSeguimiento = new Set((
  "A319 A421 A663 D45 D469 D721 E888 F079 F609 F910 F911 G500 G930 H053 H168 H831 I774 J988 " +
  "L419 M400 M546 M878 M999 Q139 Q150 Q652 Q665 Q676 Q691 R529"
).split(" "));

export function clasificarDiagnostico(dx: Dx): Coincidencia {
  const campo = (dx.cie10 ?? "").toUpperCase().replace(/\s+/g, "");
  const entrada = (dx.descripcion ?? "").trim();
  const prefijo = /^([a-z]\d{2}(?:\s*\.?\s*\d{1,2})?)(?=\s|$|:|-)/i.exec(entrada);
  const compactar = (v: string) => v.toUpperCase().replace(/\s+/g, "").replace(".", "");
  const codigo = compactar(campo || prefijo?.[1] || "");
  const t = normal(entrada.slice(prefijo?.[0].length ?? 0));
  const orientacion = identificarOrientacion(codigo, t);
  if ((sinConfirmar.test(t) && orientacion !== "Z032") || /^(?:no|sin|ausencia|familiar)\b/.test(t) || /[?¿]/.test(entrada) || /\b(?:secuela|historial|tratad[ao] previamente|familiar de)\b/.test(t))
    return revisar("Confirma que sea un diagnóstico actual. Parece un antecedente, una negación o un hallazgo por confirmar.");
  if ((campo && !/^[A-Z]\d\d(?:\.?\d{1,2})?$/.test(campo)) || (campo && prefijo && codigo !== compactar(prefijo[1])))
    return revisar("Comprueba el código y la descripción antes de elegir una recomendación.");
  if (complicada.test(codigo)) return paredInmediata();
  for (const [patron, fuente, nota, perfil] of prioridad) {
    if (patron.test(codigo)) return urgente(nota, fuente, perfil);
  }
  if (orientacion === "discordante") return revisar("El código y el texto no concuerdan. Verifica el contexto clínico antes de sugerir cuidados.");
  if (orientacion) {
    const p = ORIENTACIONES[orientacion];
    return { nivel: "revisar", orientacion, nota: p.revisar, fuente: p.fuentes[0] };
  }
  // La búsqueda es amplia. Para sugerir ejercicios, distinguir el diagnóstico de un síntoma.
  if (codigo === "G510" || /^paralisis (?:facial|de bell)\b/.test(t)) {
    if (/\b(?:subita|repentina|aguda|ictus|acv|disartria|hemiparesia)\b/.test(t))
      return urgente("Descarta un evento neurológico agudo antes de indicar ejercicios.", "ictus");
    const periferica = /^paralisis (?:facial periferica(?: de bell)?|(?:facial )?de bell)(?: derecha| izquierda| unilateral| en recuperacion)?$/.test(t);
    if ((codigo && codigo !== "G510") || (!periferica && !(codigo === "G510" && (!t || t === "paralisis facial"))))
      return revisar("Confirma la causa periférica y la fase de recuperación antes de indicar ejercicios.");
    return dirigida("facial", "Revisa el cierre ocular y la fase de recuperación. Individualiza la práctica con rehabilitación facial.");
  }
  const esPared = pared.test(t);
  const codigoPared = codigosPared.test(codigo);
  const porTexto = texto.find(([patron]) => patron.test(t));
  // Hay descripciones personalizadas que comparten una clave de catálogo.
  // No promover un hallazgo aislado o discordante a diagnóstico.
  if (codigoPared && !esPared && /\banillo\b/.test(t) && !/\bherni\w*/.test(t))
    return revisar("Se describe el anillo, sin confirmar una hernia. Verifica el hallazgo antes de elegir las medidas de pared abdominal.");
  if ((esPared || codigoPared) && /\b(?:post? ?qx|cura (?:de |quirurgica)|cirugia (?:por|de)|hernioplast\w*|herniorraf\w*|reparacion de|cicatriz de)\b/.test(t))
    return revisar("Comprueba si se trata de una reparación previa, recuperación actual o recidiva. Revisa las pautas del equipo tratante.");
  if (t && ((codigo === "M341" && !/\b(?:esclerodermia|esclerosis sistemica|crest|cr e st)\b/.test(t)) ||
      (codigo === "M670" && !/tendon|aquiles/.test(t)) ||
      (codigo === "M255" && !/articul|artralg|dolor|rodilla|hombro|codo|muneca|tobillo|brazo|cadera/.test(t))))
    return revisar("Verifica la correspondencia entre la descripción y el código antes de indicar medidas específicas.");
  if ((esPared || codigoPared) && complicacionPared(t)) return paredInmediata();
  if ((esPared || codigoPared) && /\b(?:posible|no se descarta|sugestiva de|a descartar|pendiente de diagnostico)\b/.test(t))
    return revisar("Confirma la presencia y el estado de la hernia antes de elegir las recomendaciones.");
  if (esPared || codigoPared) {
    if ((codigo && !codigoPared) || otraHernia.test(t) || porTexto ||
        (codigo.startsWith("K42") && /\b(?:inguinal|femoral|crural|incisional)\b/.test(t)) ||
        (/^K4[01]/.test(codigo) && /umbilical/.test(t)))
      return revisar("Revisa la localización de la hernia y el código. No se aplicaron medidas de pared abdominal.");
    return dirigida("pared");
  }
  if (/^K4[0-6]/.test(codigo) && codigo !== "K449")
    return revisar("Confirma la variante y la localización antes de usar recomendaciones para hernias.");
  if (/\b(?:crisis hipertensiva|emergencia hipertensiva|anafilaxia|golpe de calor|abdomen agudo|infarto agudo|crisis asmatica grave)\b/.test(t))
    return urgente("Valora de inmediato la situación clínica y los signos de alarma.", "urgencias");
  if (/\b(?:grave|sever[oa]|descompensad[ao]|crisis|agudizad[ao]|traumatic[ao]|en investigacion)\b/.test(t.replace(/\bno traumatic[ao]\b/g, "")))
    return revisar("Confirma gravedad, mecanismo y estado actual antes de utilizar una pauta de rutina.");
  if (codigo) {
    const grupo = codigos.find(([patron]) => patron.test(codigo));
    if (grupo && porTexto && grupo[1] !== porTexto[1]) return revisar("El código y el texto orientan a cuidados distintos. Verifica el diagnóstico.");
    if (grupo) return dirigida(grupo[1], grupo[2]);
    if (soloSeguimiento.has(codigo))
      return { nivel: "apoyo", perfil: "seguimiento", nota: "Solo orientación general. Completa la recomendación específica tras revisar el caso." };
    return revisar("Sin una pauta automática fiable para este código. Revisa la situación y selecciona los cuidados manualmente.");
  }
  if (porTexto) return dirigida(porTexto[1], porTexto[2]);
  return revisar("Selecciona el diagnóstico CIE-10 o busca otra recomendación. No se infirió una enfermedad a partir del texto.");
}

type Contexto = { empresa: string; trabajador: string };
const contextos: Record<string, Contexto> = {
  PRE: {
    empresa: "Verificar las exigencias del cargo propuesto y preparar los ajustes indicados antes de asignar las tareas.",
    trabajador: "Antes de comenzar, confirme los riesgos del nuevo puesto y cómo solicitar los apoyos acordados.",
  },
  PREV: {
    empresa: "Acordar la fecha de regreso y coordinar con salud ocupacional la evaluación postvacacional.",
    trabajador: "Antes de salir de vacaciones, confirme cómo continuar sus controles y cuándo acudir a la evaluación de regreso.",
  },
  POSV: {
    empresa: "Verificar que las condiciones del puesto y los apoyos acordados estén disponibles al regreso de vacaciones.",
    trabajador: "Al volver de vacaciones, informe al servicio médico de los cambios de salud que puedan afectar sus tareas.",
  },
  EGR: {
    empresa: "Facilitar al finalizar la relación de trabajo la constancia laboral permitida y el acceso a la información de exposición correspondiente.",
    trabajador: "Al egresar, conserve sus informes y el registro de exposiciones. Acuerde dónde continuar los controles pendientes.",
  },
  PER: {
    empresa: "Revisar la eficacia de las medidas preventivas del puesto y coordinar el siguiente control ocupacional.",
    trabajador: "En el próximo control, comente qué tareas le causan molestias y qué medidas le han resultado útiles.",
  },
  REI: {
    empresa: "Coordinar las tareas de reintegro tras el reposo y fijar una revisión de los ajustes indicados.",
    trabajador: "Al retomar el trabajo tras el reposo, respete los límites acordados y comunique si reaparecen los síntomas.",
  },
  CAM: {
    empresa: "Comparar las exigencias del nuevo puesto con las capacidades actuales y verificar los ajustes antes de la incorporación.",
    trabajador: "Pida orientación sobre los riesgos y las medidas de protección antes de asumir las nuevas funciones.",
  },
  RVO: {
    empresa: "Revisar con salud ocupacional las medidas vigentes y acordar cuándo evaluar de nuevo su eficacia.",
    trabajador: "Anote cómo responde a las tareas adaptadas y lleve sus controles a la revaloración.",
  },
  ACC: {
    empresa: "Revisar el riesgo de repetición del incidente y corregir las condiciones inseguras antes de retomar la actividad.",
    trabajador: "Respete el plan de recuperación y confirme con su equipo de salud cuándo es seguro retomar cada tarea.",
  },
  PRN: {
    empresa: "Revisar las exigencias físicas y exposiciones del puesto en cada etapa junto con salud ocupacional.",
    trabajador: "Comente en el control prenatal los cambios de tareas, horarios o exposiciones y las medidas de protección disponibles.",
  },
  PSN: {
    empresa: "Organizar las pausas y los ajustes de reincorporación previstos y revisar su eficacia con salud ocupacional.",
    trabajador: "Revise en el control posnatal su recuperación y los ajustes que necesite antes de retomar el trabajo.",
  },
  CMO: {
    empresa: "Revisar la tarea real y sus medidas de control con salud ocupacional. Acordar el seguimiento de los ajustes indicados.",
    trabajador: "Registre si las molestias cambian durante el turno, al salir y en los días de descanso. Coméntelo en el control.",
  },
  PREOP: {
    empresa: "Facilitar la asistencia a las valoraciones requeridas y revisar las necesidades de adaptación antes del retorno.",
    trabajador: "Lleve la lista de medicamentos y alergias a la valoración preoperatoria y confirme las instrucciones del equipo tratante.",
  },
  CMV: {
    empresa: "Verificar que los requisitos de seguridad de la tarea y los ajustes previstos se cumplan antes de asignar la conducción.",
    trabajador: "Consulte antes de conducir si presenta somnolencia, alteraciones visuales o síntomas que dificulten mantener el control del vehículo.",
  },
  ALT: {
    empresa: "Verificar las condiciones de retorno señaladas por el servicio médico y acordar una revisión si cambian las tareas.",
    trabajador: "Antes de retomar sus funciones tras el alta, confirme los cuidados pendientes y cuándo volver a consultar.",
  },
  CRE: {
    empresa: "Coordinar los aspectos operativos del reposo y la valoración de retorno cuando corresponda.",
    trabajador: "Consulte los plazos de revisión y lleve la indicación externa y los controles solicitados al seguimiento.",
  },
  TEL: {
    empresa: "Facilitar un espacio privado y el acceso a valoración presencial cuando se indique.",
    trabajador: "Confirme las indicaciones al finalizar la consulta a distancia y cuándo necesita una revisión presencial.",
  },
  CMG: {
    empresa: "Facilitar el tiempo necesario para los controles médicos indicados y los ajustes funcionales acordados.",
    trabajador: "Confirme la fecha de seguimiento, qué síntomas vigilar y a dónde acudir si su estado cambia.",
  },
};
const equivalencia = new Map(Object.entries({
  ANU: "PER", VIG: "PER", RIN: "CAM", REU: "CAM", ADP: "CAM", TRF: "CAM", ACL: "ACC",
  CTR: "CMG", EVO: "CMG", MOR: "CMG", DOM: "CMG", EXT: "CMG", ESP: "CMG", EVE: "CMO",
  CMS: "CMG", ENF: "CMG", OPS: "PER",
}));

export type FrasePreventiva = { destino: "empresa" | "puesto" | "casa" | "alarma" | "trabajador" | "actividades" | "control" | "familia"; texto: string };
export type BloquePreventivo = {
  clave: ClavePrevencion | "evaluacion" | CodigoOrientacion;
  destinatario?: "Persona" | "Familia o representante";
  nombre: string;
  frases: FrasePreventiva[];
  fichas: string[];
  fuentes: Referencia[];
};

export function bloquePrevencion(clave: ClavePrevencion, laboral: boolean, extras: string[] = []): BloquePreventivo {
  const p = PREVENCION[clave];
  const frases: FrasePreventiva[] = laboral ? p.empresa.map(texto => ({ destino: "empresa", texto })) : [];
  frases.push({ destino: "puesto", texto: p.puesto }, { destino: "casa", texto: p.casa }, { destino: "alarma", texto: p.alarma });
  return { clave, nombre: p.nombre, frases, fuentes: p.fuentes, fichas: [...new Set([fichaPrevencion(clave), ...extras])] };
}

function bloqueOrientacion(codigo: CodigoOrientacion, laboral: boolean): BloquePreventivo | undefined {
  const p = ORIENTACIONES[codigo];
  if (p.publico === "soloMedico") return;
  const adulto = p.publico === "adulto";
  const frases: FrasePreventiva[] = [];
  if (p.publico === "adulto" && laboral) frases.push({ destino: "empresa", texto: p.empresa });
  frases.push(
    { destino: adulto ? "actividades" : "control", texto: p.inicio },
    { destino: adulto ? "casa" : "familia", texto: p.casa },
    { destino: "alarma", texto: p.alarma },
  );
  return { clave: codigo, nombre: p.nombre, frases, fuentes: p.fuentes, fichas: [p.ficha],
    destinatario: adulto ? "Persona" : "Familia o representante" };
}

export type RevisionPreventiva = {
  codigo: CodigoOrientacion;
  nombre: string;
  nota: string;
  fuentes: Referencia[];
  bloqueo?: string;
  bloque?: BloquePreventivo;
};

function revisarOrientaciones(codigos: CodigoOrientacion[], edad: number | null | undefined, laboral: boolean,
  emergencia: boolean, incompatible: boolean): RevisionPreventiva[] {
  return codigos.map(codigo => {
    const p = ORIENTACIONES[codigo];
    const base = { codigo, nombre: p.nombre, nota: p.revisar, fuentes: p.fuentes };
    if (p.publico === "soloMedico") return base;
    if (emergencia) return { ...base, bloqueo: "Prioriza la urgencia. Revisa las pautas cuando la situación esté estable." };
    if (edad == null || !Number.isInteger(edad) || edad < 0)
      return { ...base, bloqueo: "Verifica la edad en la ficha antes de seleccionar una orientación." };
    if (incompatible) return { ...base, bloqueo: "Comprueba la edad y los códigos de esta consulta. Las pautas no son compatibles con el contexto actual." };
    if (codigos.includes("F100") && codigo !== "F100")
      return { ...base, bloqueo: "Atiende primero la situación aguda. Revisa después los demás cuidados." };
    return { ...base, bloque: bloqueOrientacion(codigo, laboral) };
  });
}

export function prevencionParaConsulta(datos: {
  diagnosticos: Dx[]; motivo?: Motivo; sano?: boolean; laboral: boolean; edad?: number | null;
}) {
  const { laboral, motivo = {}, edad, sano } = datos;
  const motivoId = codigoEvaluacion(motivo) || motivo.codigo?.trim().toUpperCase() || "";
  const codigo = equivalencia.get(motivoId) ?? motivoId;
  const coincidencias = (sano ? [] : datos.diagnosticos)
    .filter(x => x.cie10?.trim() || x.descripcion?.trim()).map(clasificarDiagnostico);
  const avisos = new Set<string>();
  const activas = new Map<ClavePrevencion, string[]>();
  const prioridadClinica = coincidencias.some(c => c.nivel === "urgente");
  const consultaUrgente = ["URG", "EME"].includes(motivoId);
  const menor = edad != null && edad < 18;
  if (menor && coincidencias.length) avisos.add("Paciente menor de edad. Individualiza la orientación con su representante, sin aplicar pautas laborales de adultos.");
  if (consultaUrgente && !prioridadClinica) avisos.add("En urgencia o emergencia, prioriza la valoración actual. Elige las recomendaciones tras estabilizar el cuadro.");
  const pendientes = [...new Set(coincidencias.flatMap(c => c.orientacion ? [c.orientacion] : []))];
  const incompatible = pendientes.some(k => !compatibleConEdad(ORIENTACIONES[k], edad));
  const revisiones = revisarOrientaciones(pendientes, edad, laboral, prioridadClinica || consultaUrgente, incompatible);
  const inmediata = pendientes.some(k => k === "F100" || k === "I80" || k === "P508");
  const soloPrioridad = prioridadClinica || consultaUrgente || menor || incompatible || inmediata;
  for (const c of coincidencias) {
    if (c.nota && !c.orientacion && (!soloPrioridad || c.nivel === "urgente")) avisos.add(c.nota);
    if (incompatible || !c.perfil || (soloPrioridad && c.nivel !== "urgente")) continue;
    const extras = activas.get(c.perfil) ?? [];
    if (c.extra) extras.push(c.extra);
    activas.set(c.perfil, extras);
  }
  const bloques = Array.from(activas, ([clave, extras]) => {
    const b = bloquePrevencion(clave, laboral && !menor, extras);
    b.fuentes = [...new Set([...b.fuentes, ...coincidencias.flatMap(c => c.perfil === clave && c.fuente ? [c.fuente] : [])])];
    return b;
  });
  const contexto = Object.hasOwn(contextos, codigo) ? contextos[codigo] : undefined;
  const ficha = temaEvaluacion(motivo);
  let evaluacionEnRevision: BloquePreventivo | undefined;
  if (!soloPrioridad && contexto && (bloques.length || (laboral && revisiones.some(r => r.bloque)))) {
    const frases: FrasePreventiva[] = [{ destino: "trabajador", texto: contexto.trabajador }];
    if (laboral) frases.unshift({ destino: "empresa", texto: contexto.empresa });
    const evaluacion: BloquePreventivo = { clave: "evaluacion", nombre: motivo.nombre || "Según el tipo de evaluación", frases,
      fichas: ficha ? [ficha] : [], fuentes: codigo === "PREOP" ? ["preoperatorio", "retorno"] : ["retorno", "autocuidado"] };
    if (bloques.length) bloques.push(evaluacion);
    else evaluacionEnRevision = { ...evaluacion, destinatario: "Persona" };
  }
  const lecturas = [...new Set(coincidencias.flatMap(c => c.nivel === "revisar" && c.fuente ? [c.fuente] : []))];
  return { bloques, revisiones, evaluacionEnRevision, inmediata, lecturas, avisos: [...avisos], prioridadClinica, soloPrioridad, conDiagnostico: coincidencias.length > 0 };
}

export function buscarOtrosPerfiles(busqueda: string, bloques: BloquePreventivo[]) {
  const palabras = normal(busqueda).split(" ").filter(Boolean);
  return CLAVES_PREVENCION.filter(k => {
    if (bloques.some(b => b.clave === k)) return false;
    const p = PREVENCION[k];
    const indice = normal(p.nombre + " " + p.palabras);
    return palabras.every(v => indice.includes(v));
  });
}

export type SeleccionPreventiva = { empresa: string; trabajador: string; temas: string[] };
export const campoDe = (f: FrasePreventiva) => f.destino === "empresa" ? "empresa" : "trabajador";
const tieneLinea = (s: string, linea: string) => s.split(/\r\n?|\n/).some(l => l.trim() === linea);
export const estaIncluida = (s: SeleccionPreventiva, f: FrasePreventiva) => tieneLinea(s[campoDe(f)], f.texto);

// Respetar líneas vacías, sangrado y redacción propia. Solo una acción expresa
// modifica el campo de destino. No quitar nunca una frase que ya fue editada.
export function cambiarFrases(s: SeleccionPreventiva, frases: FrasePreventiva[], agregar: boolean) {
  const nuevo = { ...s };
  for (const f of frases) {
    const campo = campoDe(f);
    const valor = nuevo[campo];
    if (!f.texto.trim() || agregar === estaIncluida(nuevo, f)) continue;
    if (agregar) {
      nuevo[campo] = valor + (valor && !/[\r\n]$/.test(valor) ? "\n" : "") + f.texto;
    } else {
      const lineas = valor.split(/(\r\n?|\n)/);
      const i = lineas.findIndex(l => l.trim() === f.texto);
      if (i >= 0) lineas.splice(i === 0 ? 0 : i - 1, 2);
      nuevo[campo] = lineas.join("");
    }
  }
  return nuevo;
}

export const MAX_FICHAS = 12;
export function alternarTema(temas: string[], clave: string) {
  if (temas.includes(clave)) return temas.filter(k => k !== clave);
  return temas.length < MAX_FICHAS ? [...temas, clave] : temas;
}

const deRevision = CODIGOS_ORIENTACION.flatMap(k => bloqueOrientacion(k, true) ?? []);
const conocidas: FrasePreventiva[] = [
  ...deRevision.flatMap(b => b.frases),
  ...CLAVES_PREVENCION.flatMap(k => bloquePrevencion(k, true).frases),
  ...Object.values(contextos).flatMap(({ empresa, trabajador }): FrasePreventiva[] =>
    [{ destino: "empresa", texto: empresa }, { destino: "trabajador", texto: trabajador }]),
];
const temasConocidos = new Set([...deRevision.flatMap(b => b.fichas), ...CLAVES_PREVENCION.map(fichaPrevencion),
  ...[...codigos, ...texto].flatMap(([, , extra]) => extra ? [extra] : [])]);

// Si cambia el diagnóstico o el motivo, señalar las elecciones adicionales y
// dejar al médico la decisión de conservarlas, editarlas o retirarlas.
export function fueraDeSeleccion(s: SeleccionPreventiva, bloques: BloquePreventivo[], laboral: boolean) {
  const visibles = bloques.flatMap(b => b.frases);
  const actuales = new Set(bloques.flatMap(b => b.fichas));
  const otras = conocidas.filter(f => (laboral || campoDe(f) !== "empresa") && estaIncluida(s, f) &&
    !visibles.some(v => v.texto === f.texto && campoDe(f) === campoDe(v)));
  return {
    frases: otras,
    fichas: s.temas.filter(t => (temasConocidos.has(t) || t.startsWith("evaluacion-")) && !actuales.has(t)),
  };
}
