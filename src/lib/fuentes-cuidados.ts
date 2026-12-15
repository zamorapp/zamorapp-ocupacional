const fuente = (entidad: string, titulo: string, url: string, aporte: string) =>
  ({ entidad, titulo, url, aporte });

const vertigo = fuente("NHS", "Vertigo", "https://www.nhs.uk/conditions/vertigo/", "Prevención de caídas y señales de emergencia.");
const mareo = fuente("NHS", "Dizziness", "https://www.nhs.uk/symptoms/dizziness/", "Riesgos al conducir, subir escaleras y usar máquinas.");
const desmayo = fuente("NHS", "Fainting", "https://www.nhs.uk/symptoms/fainting/", "Cómo actuar ante un desmayo y cuándo pedir ayuda.");
const ictus = fuente("CDC", "Signos y síntomas de accidente cerebrovascular", "https://www.cdc.gov/stroke/es/signs-symptoms/signos-y-sintomas-de-accidente-cerebrovascular.html", "Pérdida súbita del equilibrio y otras señales neurológicas.");
const audicion = fuente("NIDCD", "Sordera súbita", "https://www.nidcd.nih.gov/es/espanol/sordera-subita", "Urgencia de la pérdida repentina de audición.");

export const fuentesCuidados: Record<string, { entidad: string; titulo: string; url: string; aporte: string }[]> = {
  equilibrio: [
    fuente("APTA", "Vestibular Rehabilitation for Peripheral Vestibular Hypofunction", "https://www.neuropt.org/docs/default-source/cpgs/vestibular-update/vestibular-hypofunction-cpg-revision-2021.pdf", "Entrenamiento supervisado de la mirada y el equilibrio."),
    vertigo, desmayo,
  ],
  vppb: [
    fuente("AAO-HNSF", "Clinical Practice Guideline: Benign Paroxysmal Positional Vertigo (Update)", "https://www.entnet.org/quality-practice/quality-products/clinical-practice-guidelines/bppv/", "Diagnóstico, maniobras y uso prudente de medicamentos."),
    fuente("Johns Hopkins Medicine", "Home Epley Maneuver", "https://www.hopkinsmedicine.org/health/treatment-tests-and-therapies/home-epley-maneuver", "Elección del lado y precauciones en casa."),
    vertigo,
  ],
  meniere: [
    fuente("NIDCD", "La enfermedad de Ménière", "https://www.nidcd.nih.gov/es/espanol/la-enfermedad-de-meniere", "Crisis, cambios auditivos y opciones de tratamiento."),
    fuente("NHS", "Ménière's disease", "https://www.nhs.uk/conditions/menieres-disease/", "Seguridad en las crisis y alimentación individualizada."),
    audicion,
  ],
  neuritis: [
    fuente("NHS", "Labyrinthitis and vestibular neuritis", "https://www.nhs.uk/conditions/labyrinthitis/", "Recuperación gradual y rehabilitación supervisada."),
    ictus, audicion,
  ],
  desmayo: [
    desmayo,
    fuente("NHS", "Low blood pressure (hypotension)", "https://www.nhs.uk/conditions/low-blood-pressure-hypotension/", "Cambios de postura y revisión del tratamiento."),
    fuente("CDC/NIOSH", "Heat-related Illnesses", "https://www.cdc.gov/niosh/heat-stress/about/illnesses.html", "Desmayo por calor y respuesta ante golpe de calor."),
  ],
  mppp: [
    fuente("University Hospitals Birmingham", "Persistent postural-perceptual dizziness (PPPD/3PD)", "https://www.uhb.nhs.uk/media/2ydd4kmb/persistent-postural-perceptual-dizziness-pppd-3pd-audiology-pi.pdf", "Rehabilitación gradual y apoyo psicológico."),
    mareo, vertigo,
  ],
  cinetosis: [
    fuente("CDC", "Yellow Book – Motion Sickness", "https://www.cdc.gov/yellow-book/hcp/travel-air-sea/motion-sickness.html", "Prevención y riesgo de somnolencia por medicamentos."),
    fuente("NHS", "Motion sickness", "https://www.nhs.uk/conditions/motion-sickness/", "Elección del asiento, horizonte y pausas."),
    ictus,
  ],
  "vertigo-trabajo": [mareo, vertigo, ictus],
  heridas: [
    fuente("NHS", "Cuts and grazes", "https://www.nhs.uk/conditions/cuts-and-grazes/", "Control del sangrado, limpieza y signos de alarma."),
    fuente("CDC", "Clinical Guidance for Wound Management to Prevent Tetanus", "https://www.cdc.gov/tetanus/hcp/clinical-guidance/", "Prevención según la herida y el historial de vacunas."),
    fuente("AAD", "Minimize a scar: Proper wound care tips from dermatologists", "https://www.aad.org/public/everyday-care/injured-skin/burns/wound-care-minimize-scars", "Protección de la herida y cuidado de la cicatriz."),
  ],
  posoperatorio: [
    fuente("MedlinePlus", "Cuidado de heridas quirúrgicas cerradas", "https://medlineplus.gov/spanish/ency/patientinstructions/000738.htm", "Higiene, cambio de apósito y puntos."),
    fuente("MedlinePlus", "Infecciones de heridas quirúrgicas - tratamiento", "https://medlineplus.gov/spanish/ency/article/007645.htm", "Signos de infección y valoración médica."),
    fuente("Leeds Teaching Hospitals", "Post-operative advice following hand surgery", "https://www.leedsth.nhs.uk/patients/resources/post-operative-advice-following-hand-surgery/", "Vendaje y signos de mala circulación en los dedos."),
  ],
  quemaduras: [
    fuente("ANZCOR", "Guideline 9.1.3 – First Aid for Burns", "https://www.anzcor.org/home/first-aid/guideline-9-1-3-first-aid-for-burns", "Enfriamiento, humo, electricidad y ficha de seguridad."),
    fuente("NHS", "Acid and chemical burns", "https://www.nhs.uk/conditions/acid-and-chemical-burns/", "Protección personal, descontaminación y urgencias."),
    fuente("Healthdirect Australia", "Burns and scalds", "https://www.healthdirect.gov.au/accidents-and-injuries/burns-and-scalds", "Gravedad, primeros auxilios y signos de infección."),
  ],
  "crioterapia-trauma": [
    fuente("Gloucestershire Hospitals NHS", "Ice and heat treatment", "https://www.gloshospitals.nhs.uk/your-visit/patient-information-leaflets/ice-and-heat-treatment/", "Barrera de tela, duración y revisión de la piel."),
    fuente("NHS", "Sprains and strains", "https://www.nhs.uk/conditions/sprains-and-strains/", "Señales de fractura o de compromiso circulatorio."),
  ],
};
