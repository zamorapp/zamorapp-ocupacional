import { FUENTES_TALLER } from "./bienestar-taller";
import { fuentesMovimiento } from "./fuentes-movimiento";
import { fuentesCuidados } from "./fuentes-cuidados";
import { fuentesBienestarMental } from "./fuentes-bienestar-mental";
import { FUENTES_PREVENCION } from "./prevencion-salud";

export type FuenteBienestar = { entidad: string; titulo: string; url: string; aporte: string };
const fuente = (entidad: string, titulo: string, url: string, aporte: string): FuenteBienestar =>
  ({ entidad, titulo, url, aporte });
const pausas = fuente("HSE", "Work routine and breaks", "https://www.hse.gov.uk/msd/dse/work-routine.htm", "Pausas flexibles y cambios de actividad con pantallas.");
const dePie = fuente("CCOHS", "Working in a Standing Position", "https://www.ccohs.ca/oshanswers/ergonomics/standing/standing_basic.html", "Altura según la tarea, apoyos y alternancia de posturas.");
const alerta = fuente("HSE", "Upper limb disorders", "https://www.hse.gov.uk/msd/uld/index.htm", "Detección temprana de molestias y revisión del trabajo.");
const cargas = fuente("HSE", "Good handling technique", "https://www.hse.gov.uk/msd/manual-handling/good-handling-technique.htm", "Planificar, utilizar ayudas y girar moviendo los pies.");
const tobillo = [
  fuente("NHS", "Sprains and strains", "https://www.nhs.uk/conditions/sprains-and-strains/", "Cuidados iniciales y signos de alarma."),
  fuente("AAOS", "Sprained Ankle", "https://orthoinfo.aaos.org/en/diseases--conditions/sprained-ankle/", "Protección, rehabilitación progresiva e inestabilidad."),
];

// Referencias del texto base. Las personalizaciones propias precisan una revisión independiente.
export const FUENTES_BIENESTAR: Record<string, FuenteBienestar[]> = {
  ...fuentesMovimiento, ...fuentesCuidados, ...fuentesBienestarMental,
  ...FUENTES_PREVENCION,
  ...FUENTES_TALLER,
  "postura-oficina": [
    fuente("OSHA", "Good Working Positions", "https://www.osha.gov/etools/computer-workstations/positions", "Respaldo, pies, brazos y variación de posturas."),
    fuente("OSHA", "Monitors", "https://www.osha.gov/etools/computer-workstations/components/monitors", "Altura, orientación y distancia de lectura."),
    pausas, alerta,
  ],
  "postura-taller": [dePie,
    fuente("CCOHS", "Hand Tool Ergonomics", "https://www.ccohs.ca/oshanswers/ergonomics/handtools/tooldesign.html", "Elección de mango y alineación de la muñeca."), alerta],
  "postura-almacen": [cargas,
    fuente("OSHA", "Grocery Warehousing · Storage", "https://www.osha.gov/etools/grocery-warehousing/storage", "Altura de almacenamiento y reducción de alcances."), alerta],
  "postura-general": [
    fuente("NIOSH", "Ergonomics and Work-Related Musculoskeletal Disorders", "https://www.cdc.gov/niosh/ergonomics/about/index.html", "Adaptación del trabajo, repetición y esfuerzo."), dePie, alerta],
  pausas: [pausas,
    fuente("CCOHS", "Stretching at the Workstation", "https://www.ccohs.ca/oshanswers/ergonomics/office/stretching.html", "Movimientos suaves y descanso de posturas mantenidas."),
    fuente("NEI", "Keep Your Eyes Healthy", "https://www.nei.nih.gov/learn-about-eye-health/healthy-vision/keep-your-eyes-healthy", "Descanso de la vista con la pauta 20-20-20.")],
  venas: [
    fuente("NHS", "Varicose veins", "https://www.nhs.uk/conditions/varicose-veins/", "Cuidados, sangrado y precauciones con las medias de compresión."),
    fuente("CDC", "About Venous Thromboembolism", "https://www.cdc.gov/blood-clots/about/index.html", "Alertas de trombosis y embolia pulmonar."), dePie],
  "esguince-tobillo-derecho": tobillo,
  "esguince-tobillo-izquierdo": tobillo,
  hernias: [
    fuente("MedlinePlus", "Hernia", "https://medlineplus.gov/spanish/ency/article/000960.htm", "Síntomas, factores de riesgo y urgencias."),
    fuente("NHS", "Hernia", "https://www.nhs.uk/conditions/hernia/", "Valoración y posibles complicaciones."), cargas],
  "viral-respiratorio": [
    fuente("CDC", "Preventing Spread of Respiratory Viruses When You're Sick", "https://www.cdc.gov/respiratory-viruses/prevention/precautions-when-sick.html", "Retorno a la actividad y precauciones posteriores."),
    fuente("CDC", "Manage Common Cold", "https://www.cdc.gov/common-cold/treatment/index.html", "Cuidados y motivos de consulta.")],
  "rinitis-alergica": [
    fuente("NHS", "Allergic rhinitis", "https://www.nhs.uk/conditions/allergic-rhinitis/", "Control de desencadenantes y revisión de síntomas."),
    fuente("CDC", "How to Safely Rinse Sinuses", "https://www.cdc.gov/naegleria/prevention/sinus-rinsing.html", "Agua apta para los lavados nasales.")],
  "polvo-quimicos": [
    fuente("NIOSH", "Work-related Asthma", "https://www.cdc.gov/niosh/asthma/about/index.html", "Síntomas y relación temporal con la jornada."),
    fuente("NIOSH", "Preventing Work-related Asthma", "https://www.cdc.gov/niosh/asthma/prevention/index.html", "Control de exposición en origen y protección personal.")],
};
