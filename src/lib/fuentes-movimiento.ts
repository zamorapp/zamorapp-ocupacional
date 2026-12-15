// El aporte delimita el alcance de cada referencia para el profesional que revisa la ficha.
export const fuentesMovimiento: Record<string, { entidad: string; titulo: string; url: string; aporte: string }[]> = {
  lumbalgia: [
    { entidad: "MedlinePlus", titulo: "Retornar a trabajar con el dolor de espalda", url: "https://medlineplus.gov/spanish/ency/patientinstructions/000517.htm", aporte: "Adaptación de tareas y manejo de cargas." },
    { entidad: "NHS", titulo: "Back pain", url: "https://www.nhs.uk/conditions/back-pain/", aporte: "Cuándo acudir a emergencia por síntomas neurológicos." },
    { entidad: "AAOS · OrthoInfo", titulo: "Spine Conditioning Program", url: "https://orthoinfo.aaos.org/en/recovery/spine-conditioning-program/", aporte: "Ejercicios de movilidad y fuerza bajo supervisión." },
  ],
  "lumbalgia-traumatica": [
    { entidad: "MedlinePlus", titulo: "Lesión de columna", url: "https://medlineplus.gov/spanish/ency/article/000029.htm", aporte: "Primeros auxilios ante una posible lesión de columna." },
    { entidad: "NHS", titulo: "Back pain", url: "https://www.nhs.uk/conditions/back-pain/", aporte: "Cuándo acudir a emergencia por síntomas neurológicos." },
    { entidad: "MedlinePlus", titulo: "Retornar a trabajar con el dolor de espalda", url: "https://medlineplus.gov/spanish/ency/patientinstructions/000517.htm", aporte: "Tareas y movimientos tras la valoración médica." },
  ],
  cuello: [
    { entidad: "MedlinePlus", titulo: "Dolor cervical", url: "https://medlineplus.gov/spanish/ency/article/003025.htm", aporte: "Rigidez con fiebre, pérdida de fuerza y problemas de equilibrio." },
    { entidad: "Newcastle Hospitals · NHS", titulo: "Neck pain", url: "https://www.newcastle-hospitals.nhs.uk/services/newcastle-occupational-health-service/information-for-staff/physiotherapy/self-help-leaflets/neck-pain/", aporte: "Movilidad, síntomas en las manos y retorno al trabajo." },
    { entidad: "OSHA", titulo: "Computer Workstations · Monitors", url: "https://www.osha.gov/etools/computer-workstations/components/monitors", aporte: "Altura y posición de la pantalla." },
  ],
  escoliosis: [
    { entidad: "NHS", titulo: "Scoliosis · Treatment in adults", url: "https://www.nhs.uk/conditions/scoliosis/treatment-in-adults/", aporte: "Ejercicio individualizado y sus límites para modificar la curva." },
    { entidad: "NHS", titulo: "Back pain", url: "https://www.nhs.uk/conditions/back-pain/", aporte: "Cuándo acudir a emergencia por síntomas neurológicos." },
    { entidad: "HSE", titulo: "Manual handling at work · Good handling technique", url: "https://www.hse.gov.uk/Msd/manual-handling/good-handling-technique.htm", aporte: "Cómo planificar el traslado de una carga." },
  ],
  rodilla: [
    { entidad: "MedlinePlus", titulo: "Dolor de rodilla", url: "https://medlineplus.gov/spanish/ency/article/003187.htm", aporte: "Causas posibles y cambios de actividad." },
    { entidad: "NHS", titulo: "Knee pain", url: "https://www.nhs.uk/symptoms/knee-pain/", aporte: "Bloqueo, dificultad para apoyar y signos de infección." },
    { entidad: "AAOS · OrthoInfo", titulo: "Knee Conditioning Program", url: "https://orthoinfo.aaos.org/en/recovery/knee-conditioning-program/", aporte: "Ejercicios de fuerza y movilidad adaptados." },
  ],
  "esguince-rodilla": [
    { entidad: "AAOS · OrthoInfo", titulo: "Collateral Ligament Injuries", url: "https://orthoinfo.aaos.org/en/diseases--conditions/collateral-ligament-injuries/", aporte: "Apoyo protegido y progresión en lesiones de ligamentos laterales." },
    { entidad: "NHS", titulo: "Knee pain", url: "https://www.nhs.uk/symptoms/knee-pain/", aporte: "Bloqueo, dificultad para apoyar y signos de infección." },
    { entidad: "NHS", titulo: "Sprains and strains", url: "https://www.nhs.uk/conditions/sprains-and-strains/", aporte: "Cambios de sensibilidad, forma, color y temperatura." },
  ],
  "tendinitis-rotuliana": [
    { entidad: "Royal United Hospitals Bath · NHS", titulo: "Patellar tendinopathy advice leaflet", url: "https://www.ruh.nhs.uk/patients/services/physiotherapy/documents/Patellar_Tendinopathy.pdf", aporte: "Progresión de ejercicios según la respuesta al día siguiente." },
    { entidad: "AAOS · OrthoInfo", titulo: "Patellar Tendon Tear", url: "https://orthoinfo.aaos.org/en/diseases--conditions/patellar-tendon-tear/", aporte: "Dolor brusco y pérdida de extensión tras una lesión." },
    { entidad: "NHS", titulo: "Knee pain", url: "https://www.nhs.uk/symptoms/knee-pain/", aporte: "Bloqueo, dificultad para apoyar y signos de infección." },
  ],
  hombro: [
    { entidad: "MedlinePlus", titulo: "Dolor de hombro", url: "https://medlineplus.gov/spanish/ency/article/003171.htm", aporte: "Cuidados y señales de una posible emergencia." },
    { entidad: "NHS", titulo: "Shoulder pain", url: "https://www.nhs.uk/symptoms/shoulder-pain/", aporte: "Señales de alarma y movilidad adaptada." },
    { entidad: "AAOS · OrthoInfo", titulo: "Rotator Cuff and Shoulder Conditioning Program", url: "https://orthoinfo.aaos.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/", aporte: "Movilidad y fuerza con supervisión." },
  ],
  "manguito-rotador": [
    { entidad: "AAOS · OrthoInfo", titulo: "Rotator Cuff Tears", url: "https://orthoinfo.aaos.org/en/diseases--conditions/rotator-cuff-tears/", aporte: "Debilidad tras una lesión y opciones de tratamiento." },
    { entidad: "AAOS · OrthoInfo", titulo: "Rotator Cuff and Shoulder Conditioning Program", url: "https://orthoinfo.aaos.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/", aporte: "Rotación externa y progresión orientada por el terapeuta." },
    { entidad: "NHS", titulo: "Shoulder pain", url: "https://www.nhs.uk/symptoms/shoulder-pain/", aporte: "Señales de alarma y movilidad adaptada." },
  ],
  muneca: [
    { entidad: "MedlinePlus", titulo: "Síndrome del túnel carpiano", url: "https://medlineplus.gov/spanish/ency/article/000433.htm", aporte: "Distribución de síntomas y uso de férula nocturna." },
    { entidad: "NHS", titulo: "Carpal tunnel syndrome", url: "https://www.nhs.uk/conditions/carpal-tunnel-syndrome/", aporte: "Ajustes de actividad y límites del ejercicio." },
    { entidad: "NHS", titulo: "Wrist pain", url: "https://www.nhs.uk/symptoms/hand-pain/wrist-pain/", aporte: "Dolor intenso, pérdida de sensibilidad y dificultad para agarrar." },
  ],
  "esguince-muneca": [
    { entidad: "AAOS · OrthoInfo", titulo: "Wrist Sprains", url: "https://orthoinfo.aaos.org/en/diseases--conditions/wrist-sprains/", aporte: "Protección de la muñeca y fracturas que pueden pasar inadvertidas." },
    { entidad: "NHS", titulo: "Sprains and strains", url: "https://www.nhs.uk/conditions/sprains-and-strains/", aporte: "Cambios de sensibilidad, forma, color y temperatura." },
    { entidad: "NHS", titulo: "Wrist pain", url: "https://www.nhs.uk/symptoms/hand-pain/wrist-pain/", aporte: "Dolor intenso, pérdida de sensibilidad y dificultad para agarrar." },
  ],
  "tendinitis-muneca-pulgar": [
    { entidad: "MedlinePlus", titulo: "Tendinitis de De Quervain", url: "https://medlineplus.gov/spanish/ency/patientinstructions/000537.htm", aporte: "Cuidados del pulgar y la muñeca." },
    { entidad: "AAOS · OrthoInfo", titulo: "De Quervain’s Tenosynovitis", url: "https://orthoinfo.aaos.org/en/diseases--conditions/de-quervains-tendinosis/", aporte: "Movimientos que conviene adaptar y uso de férula." },
    { entidad: "NHS", titulo: "Wrist pain", url: "https://www.nhs.uk/symptoms/hand-pain/wrist-pain/", aporte: "Dolor intenso, pérdida de sensibilidad y dificultad para agarrar." },
  ],
  codo: [
    { entidad: "MedlinePlus", titulo: "Codo de tenista", url: "https://medlineplus.gov/spanish/ency/article/000449.htm", aporte: "Ajustes en el trabajo y rehabilitación del antebrazo." },
    { entidad: "AAOS · OrthoInfo", titulo: "Tennis Elbow (Lateral Epicondylitis)", url: "https://orthoinfo.aaos.org/en/diseases--conditions/tennis-elbow-lateral-epicondylitis/", aporte: "Tendones afectados y modificación del esfuerzo." },
    { entidad: "NHS", titulo: "Elbow and arm pain", url: "https://www.nhs.uk/symptoms/elbow-and-arm-pain/", aporte: "Señales de urgencia en el brazo y el codo." },
  ],
  "tendinitis-codo-medial": [
    { entidad: "Johns Hopkins Medicine", titulo: "Medial Epicondylitis (Golfer’s and Baseball Elbow)", url: "https://www.hopkinsmedicine.org/health/conditions-and-diseases/medial-epicondylitis-golfers-and-baseball-elbow", aporte: "Movimientos de la muñeca asociados al dolor y fortalecimiento." },
    { entidad: "Mayo Clinic", titulo: "Golfer’s elbow · Symptoms and causes", url: "https://www.mayoclinic.org/diseases-conditions/golfers-elbow/symptoms-causes/syc-20372868", aporte: "Pérdida de fuerza y hormigueo hacia el anular y el meñique." },
    { entidad: "NHS", titulo: "Elbow and arm pain", url: "https://www.nhs.uk/symptoms/elbow-and-arm-pain/", aporte: "Señales de urgencia en el brazo y el codo." },
  ],
  pie: [
    { entidad: "MedlinePlus", titulo: "Fascitis plantar", url: "https://medlineplus.gov/spanish/ency/article/007021.htm", aporte: "Dolor en los primeros pasos, calzado y estiramientos." },
    { entidad: "NHS", titulo: "Plantar fasciitis", url: "https://www.nhs.uk/conditions/plantar-fasciitis/", aporte: "Apoyo del arco y cuándo consultar si hay diabetes." },
    { entidad: "NHS", titulo: "Heel pain", url: "https://www.nhs.uk/symptoms/foot-pain/heel-pain/", aporte: "Signos de lesión aguda que requieren atención urgente." },
  ],
  "tendinitis-aquiles": [
    { entidad: "MedlinePlus", titulo: "Dolor de talón y tendinitis de Aquiles · cuidados posteriores", url: "https://medlineplus.gov/spanish/ency/patientinstructions/000836.htm", aporte: "Uso gradual del tendón durante la recuperación." },
    { entidad: "AAOS · OrthoInfo", titulo: "Achilles Tendinitis", url: "https://orthoinfo.aaos.org/en/diseases--conditions/achilles-tendinitis/", aporte: "Precauciones con el escalón si duele la inserción del tendón." },
    { entidad: "NHS", titulo: "Heel pain", url: "https://www.nhs.uk/symptoms/foot-pain/heel-pain/", aporte: "Signos de lesión aguda que requieren atención urgente." },
  ],
};
