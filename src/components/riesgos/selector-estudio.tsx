"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ClipboardList } from "lucide-react";
import { FUENTE_330 } from "@/lib/accidentes-330";

const opciones = [
  { pregunta: "Recorrer áreas e identificar peligros", metodo: "Inspección y mapa", ruta: "/riesgos",
    observar: "Recorre el proceso con el personal, incluye tareas poco frecuentes, consulta incidentes y ubica cada peligro en el plano.",
    limite: "La matriz 5 × 5 ordena prioridades. Para ruido, calor o sustancias, complementa con mediciones específicas.",
    fuente: "OSHA · Inspecciones", url: "https://www.osha.gov/safety-management/hazard-identification" },
  { pregunta: "Revisar riesgos de accidente con equipos", metodo: "NTP 330", ruta: "/riesgos",
    observar: "En el paso 3 abre un riesgo mecánico. Activa NTP 330, verifica controles y justifica deficiencia, exposición y daño esperado.",
    limite: "Evaluación simplificada de accidentes. Si el escenario es complejo o de consecuencias graves, amplía el análisis especializado.",
    fuente: "INSST · NTP 330", url: FUENTE_330 },
  { pregunta: "Examinar las condiciones de la oficina", metodo: "Lista de oficina", ruta: "/riesgos?tipo=oficina",
    observar: "Revisa iluminación, ambiente, mobiliario y pausas. Anota valores medidos y registra la posición del equipo y los reflejos.",
    limite: "Una fotografía no sustituye una medición. Para la postura frente al computador, añade ROSA.",
    fuente: "INSST · Puestos de oficina", url: "https://www.insst.es/documents/94886/7789690/NTP%2B1173%2BModelo%2Bpara%2Bla%2Bevaluaci%C3%B3n%2Bde%2Bpuestos%2Bde%2Btrabajo%2Ben%2Boficina.%2BM%C3%A9todo%2BROSA.pdf/68d0d775-aeb9-598c-d4e2-8e102601a4d7?download=true&t=1727187381776&version=2.0" },
  { pregunta: "Evaluar un puesto con computador", metodo: "ROSA", ruta: "/ergonomia",
    observar: "Observa silla, pantalla, teléfono, ratón, teclado y tiempo de uso. Toma vistas lateral y superior con la pantalla oculta.",
    limite: "Úsalo para puestos informáticos. Para carga manual, elige un método específico.",
    fuente: "INSST · NTP 1173", url: "https://www.insst.es/documents/94886/7789690/NTP%2B1173%2BModelo%2Bpara%2Bla%2Bevaluaci%C3%B3n%2Bde%2Bpuestos%2Bde%2Btrabajo%2Ben%2Boficina.%2BM%C3%A9todo%2BROSA.pdf/68d0d775-aeb9-598c-d4e2-8e102601a4d7?download=true&t=1727187381776&version=2.0" },
  { pregunta: "Observar brazos, muñecas y cuello", metodo: "RULA", ruta: "/ergonomia",
    observar: "Identifica la postura de interés, el lado evaluado, la fuerza y la repetición. Registra ángulos representativos de la tarea.",
    limite: "Una sola postura no resume toda la jornada. Repite el análisis si varían la carga, el lado o la fase.",
    fuente: "McAtamney y Corlett · RULA", url: "https://pubmed.ncbi.nlm.nih.gov/15676903/" },
  { pregunta: "Observar posturas del cuerpo completo", metodo: "REBA", ruta: "/ergonomia",
    observar: "Selecciona las fases relevantes del ciclo y documenta postura, apoyos, agarre, fuerza y actividad muscular.",
    limite: "Compara fases por separado. La puntuación orienta la actuación y no estima la probabilidad de lesión.",
    fuente: "Hignett y McAtamney · REBA", url: "https://pubmed.ncbi.nlm.nih.gov/10711982/" },
  { pregunta: "Levantar cargas con ambas manos", metodo: "NIOSH", ruta: "/ergonomia",
    observar: "Mide peso, distancias, altura, asimetría, frecuencia y duración. Revisa también el agarre y el destino.",
    limite: "Comprueba las condiciones de aplicación. Evita extrapolar a una mano, empuje, arrastre o transporte. Varias tareas pueden requerir un índice compuesto.",
    fuente: "CDC y NIOSH · Ecuación revisada", url: "https://www.cdc.gov/niosh/ergonomics/about/rnle.html" },
  { pregunta: "Empujar o tirar de carros", metodo: "KIM-PP", ruta: "/ergonomia",
    observar: "Documenta la carga, el recorrido, los obstáculos, la pendiente y el equipo de transporte.",
    limite: "Elige la variante para empuje y tracción. Si además se levantan objetos, estudia esa fase por separado.",
    fuente: "BAuA · KIM-PP", url: "https://www.baua.de/EN/Topics/Work-design/Risk-assessment/Key-indicator-method/pdf/KIM-PP-Pushing-Pulling.pdf?__blob=publicationFile&v=1" },
  { pregunta: "Revisar ciclos repetitivos con los brazos", metodo: "OCRA Checklist", ruta: "/ergonomia",
    observar: "Cuenta acciones técnicas por lado y registra ritmo, fuerza, pausas, posturas y duración real del trabajo repetitivo.",
    limite: "El listado orienta el cribado. El índice OCRA completo requiere su propia evaluación.",
    fuente: "Publicación sobre la lista OCRA", url: "https://pubmed.ncbi.nlm.nih.gov/11189785/" },
  { pregunta: "Evaluar factores psicosociales", metodo: "CoPsoQ-istas21", ruta: "/psicosocial",
    observar: "Acuerda el procedimiento con la representación del personal. Define grupos amplios y garantiza participación voluntaria, anónima y sin fotos.",
    limite: "Versión corta de 2010 para empresas de menos de 25 personas. Desde 25, ISTAS indica la versión media. Los resultados son colectivos.",
    fuente: "ISTAS · Versión corta", url: "https://copsoq.istas21.net/ficheros/documentos/vcorta_CopSoqv1-5.pdf" },
];

export function SelectorEstudio({ rutas }: { rutas: string[] }) {
  const disponibles = opciones.filter((o) => rutas.includes(o.ruta));
  const [pregunta, elegir] = useState("");
  const actual = disponibles.find((o) => o.pregunta === pregunta) ?? disponibles[0];
  if (!actual) return null;
  return (
    <section className="grid grid-cols-1 overflow-hidden rounded-2xl border bg-card lg:grid-cols-[2fr_3fr]">
      <div className="min-w-0 bg-gradient-to-br from-teal-500/15 to-sky-500/5 p-5">
        <span className="flex items-center gap-2 text-sm font-medium text-primary"><ClipboardList className="size-5" /> Guía de campo</span>
        <label className="mt-3 block text-lg font-semibold">¿Qué necesitas evaluar?
          <select className="mt-3 block w-full min-w-0 rounded-lg border bg-background px-2 py-3 text-sm font-normal" value={actual.pregunta} onChange={(e) => elegir(e.target.value)}>
            {disponibles.map((o) => <option key={o.pregunta}>{o.pregunta}</option>)}
          </select>
        </label>
        <p className="mt-3 text-xs text-muted-foreground">Elige según la tarea real y contrasta los hallazgos con quienes la realizan.</p>
      </div>
      <div className="min-w-0 space-y-2 p-5 text-sm" aria-live="polite">
        <h2 className="text-lg font-semibold">{actual.metodo}</h2>
        <p>{actual.observar}</p>
        <p className="text-muted-foreground">{actual.limite}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <a href={actual.url} rel="noreferrer" target="_blank" className="inline-flex items-center gap-1 text-xs underline">{actual.fuente}<ArrowUpRight className="size-3" /></a>
          <Link href={actual.ruta} className="rounded-lg bg-primary px-3 py-2 font-medium text-primary-foreground">{actual.ruta === "/ergonomia" ? "Ir a Ergonomía" : "Abrir estudios"}</Link>
        </div>
      </div>
    </section>
  );
}
