import { AccionesTrasFirma } from "../../material-consulta";
import { ConAsistencia } from "../../asistencia-original";
import { EnviarTrabajador } from "../../enviar-trabajador";
import { Constancia, Informe } from "../../documentos";
import { cambiarFrases, prevencionParaConsulta } from "@/lib/recomendaciones-diagnostico";
import { CODIGOS_ORIENTACION, ORIENTACIONES } from "@/lib/orientaciones-contextuales";
import { EnsayoPeriodo } from "./ensayo-periodo";
import { ProbarPrevencion } from "./probar-prevencion";
import { EnsayoEvolucion } from "./ensayo-evolucion";
import { SelectorFirmas } from "../../selector-firmas";
import { describirAnexo, AnexoClinico } from "../../anexos-clinicos";
import { anexosDisponibles, seleccionFirma } from "@/lib/anexos-firma";
import { notFound } from "next/navigation";
import { documentoDePrueba, historiaDePrueba } from "@/lib/documentos-prueba";
import { armarVigilancia } from "@/lib/vigilancia";
import { portadaDePrueba, vigilanciaDePrueba } from "@/lib/vigilancia-prueba";
import { EditorInforme } from "@/app/(app)/reportes/editor-informe";
import { HistoriaClinica } from "../../historia/hoja-historia";
import { TIPOS } from "../../tipos";
import { ControlTension, PlanAlimentacion } from "../../indicaciones";
import { PLANES } from "@/lib/indicaciones-preventivas";
import { Bienestar } from "../../bienestar";
import { BOTONES_BIENESTAR, temasBienestar } from "@/lib/bienestar";
import { OpcionesIndicaciones } from "../../opciones-indicaciones";
import { CatalogoBienestar } from "@/app/(app)/atencion/hojas/catalogo-bienestar";
import { leerCambios } from "@/lib/cambios-hoja";
import { InformeVigilancia } from "../../vigilancia/informe";
import { Portada } from "../../vigilancia/portada";

// Solo para la prueba automática de impresión (scripts/pruebas/impresion.mjs): sin la variable no existe
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ tipo: string }>; searchParams: Promise<{ caso?: string; c?: string; dieta?: string; tema?: string; controles?: string; firmar?: string }> };

export default async function PruebaImpresion({ params, searchParams }: Props) {
  // ZAMORAPP_PRUEBA_IMPRESION solo se pone en el CI (impresion.yml) o en el banco local: NUNCA en Vercel ni en el
  // escritorio, porque esta página arma documentos con datos de ejemplo sin pedir sesión
  if (process.env.ZAMORAPP_PRUEBA_IMPRESION !== "1") notFound();
  const [{ tipo }, { caso, c, dieta, tema, controles }] = await Promise.all([params, searchParams]);
  if (tipo === "periodo") return <EnsayoPeriodo caso={caso} tema={tema} />;
  if (tipo === "prevencion") return <ProbarPrevencion />;
  // El editor de Reportes con los mismos datos: prueba que «Otra redacción» y «Regenerar todo» cambien algo visible
  if (tipo === "vigilancia-editor") {
    const v = armarVigilancia(vigilanciaDePrueba());
    return (
      <div className="mx-auto max-w-3xl p-6">
        <EditorInforme empresaId={null} desde={v.periodo.desde} hasta={v.periodo.hasta} inicial={null} sugeridos={v.sugeridos!} datos={v.datosAnalisis} firmantesBase={v.firmantesBase} editable enlaceImprimir="/imprimir/prueba/vigilancia" hoy="2026-10-31" />
      </div>
    );
  }
  // Portada del informe de vigilancia sola: con todos sus firmantes tiene que caber en una hoja
  if (tipo === "portada") return <div className="papel min-h-dvh bg-neutral-100 print:bg-white"><Portada {...portadaDePrueba(caso === "largo" ? "largo" : "normal")} /></div>;
  if (tipo === "vigilancia") {
    // ?caso=empresa: la versión que va a la empresa (cifras <3 tapadas, diagnósticos no nombrables agrupados)
    const paraEmpresa = caso === "empresa";
    // ?caso=enfermeria: con la sección de enfermería (el médico la activó en Enfermería › Tus decisiones)
    const enfermeria = caso === "enfermeria"
      ? { atenciones: 64, pacientes: 31, dias_enfermeria: 24, dias_medico: 12, referidos: 5, inspecciones: 3,
          por_tipo: [{ nombre: "signos", n: 38 }, { nombre: "tratamiento", n: 12 }, { nombre: "procedimiento", n: 7 }, { nombre: "cura", n: 4 }, { nombre: "inspeccion", n: 3 }],
          causas: [{ nombre: "Control de tensión arterial", n: 30 }, { nombre: "Cefalea", n: 9 }, { nombre: "Lumbalgia", n: 6 }, { nombre: "Herida (cura)", n: 4 }, { nombre: "Otros motivos", n: 8 }] }
      : null;
    const v = { ...armarVigilancia(vigilanciaDePrueba(caso === "vacio" ? "vacio" : "normal"), { paraEmpresa }), enfermeria };
    const org = { nombre: "Servicio de prueba", rif: "J-00000000-0", direccion: "Dirección de ejemplo", telefono: null, correo: null, logo: null, ajustes: {} };
    return <InformeVigilancia v={v} org={org} logoEmpresa={null} paraEmpresa={paraEmpresa} puedeEnviar={false} />;
  }
  if (tipo === "tras-firma") {
    // El ensayo intercepta las acciones en memoria. Ningún identificador es válido en la BD.
    if (caso === "contacto") return <EnviarTrabajador servicio="Servicio de prueba" consultas={[
      { id: "ensayo-a", fecha: "2026-12-14", hora: "09:00", motivo: "Consulta A", estado: "Firmada" },
      { id: "ensayo-b", fecha: "2026-12-13", hora: "10:00", motivo: "Consulta B", estado: "Firmada" },
    ]} />;
    const d = documentoDePrueba("normal");
    d.trabajador.nombre = "Persona ficticia";
    d.trabajador.cedula = "V-00000000";
    return <div className="min-h-dvh bg-neutral-100 p-4 print:bg-white print:p-0">
      <AccionesTrasFirma id={d.datos.id} tratamiento />
      <TIPOS.constancia.Componente d={d} />
    </div>;
  }
  if (tipo === "solo-indicaciones") {
    const d = documentoDePrueba("normal");
    d.trabajador.nombre = "Persona ficticia";
    d.trabajador.cedula = "V-00000000";
    d.datos.tratamiento = [];
    d.datos.indicaciones = "Texto de ensayo sin medicamentos.";
    return <TIPOS.recipe.Componente d={d} />;
  }
  if (tipo === "prevencion-informe" || tipo === "prevencion-empresa" || tipo === "asistencia-original" || tipo === "evolucion" || tipo === "integrado" || tipo === "conjunto") {
    const d = documentoDePrueba(caso === "largo" ? "largo" : "normal");
    d.motivo = { nombre: "Revaloración ocupacional", codigo:"RVO", grupo:"preventivo" };
    d.datos.tipo = "sucesiva";
    d.datos.fecha = "2026-12-14";
    d.impreso.el = "14/12/26, 09:30";
    d.trabajador.nombre = "Persona ficticia";
    d.trabajador.cedula = "V-00000000";
    if (caso !== "largo") Object.assign(d.datos, {
      motivoTexto:"Seguimiento de ejemplo", enfermedadActual:"Seguimiento de control.",
      examenFisico:[],examenFuncional:[],paraclinicos:[],tratamiento:[],indicaciones:"",
      signos:{ ta:"120/80",fc:"72" }, reposo:{...d.datos.reposo, activo:false}, interconsultas:[],
      aptitud:{...d.datos.aptitud, clasificacion:"", limitaciones:[], observacion:""}, reubicacion:{...d.datos.reubicacion,activa:false},
      diagnosticos:d.datos.diagnosticos.slice(0,1), antecedentes:[],habitos:[],conclusiones:"", recomendacionesEmpresa:"", recomendacionesTrabajador:""
    });
    if (tipo === "prevencion-informe" || tipo === "prevencion-empresa") {
      // Casos fijos para revisar los PDF por destinatario, sin consultar fichas reales.
      const k = CODIGOS_ORIENTACION.find(id => id === caso);
      if (k) {
        const pauta = ORIENTACIONES[k];
        const particular = tema === "particular";
        if (pauta.publico === "soloMedico" || (particular && tipo === "prevencion-empresa") ||
            (!particular && pauta.publico !== "adulto")) notFound();
        const edad = pauta.publico === "neonatal" ? 0 : pauta.publico === "familia" ? 6 : 38;
        if (particular) {
          d.empresa = documentoDePrueba("particular").empresa;
          d.trabajador.empresa = "Pacientes particulares";
          d.trabajador.cargo = "";
          d.trabajador.riesgos = {};
          d.motivo = { nombre: "Consulta médica general", codigo: "CMG", grupo: null };
          d.trabajador.edad = edad;
          if (d.extra && edad < 18) d.extra.fecha_nacimiento = edad ? "2020-03-15" : "2026-12-10";
        }
        d.datos.diagnosticos = [{ cie10: k, descripcion: pauta.nombresCie[0], sistema: "", origen: "comun", principal: true }];
        const plan = prevencionParaConsulta({ diagnosticos: d.datos.diagnosticos, laboral: !particular, motivo: d.motivo, edad });
        const bloque = plan.revisiones.find(r => r.codigo === k)?.bloque;
        if (!bloque) notFound();
        const seleccion = cambiarFrases({ empresa: "", trabajador: "", temas: [] }, bloque.frases, true);
        d.datos.recomendacionesEmpresa = seleccion.empresa;
        d.datos.recomendacionesTrabajador = seleccion.trabajador;
        return tipo === "prevencion-empresa" ? <Constancia d={d} soloOriginal /> : <Informe d={d} />;
      }
      d.datos.diagnosticos = [{ cie10: "K42.9", descripcion: "Hernia umbilical", sistema: "", origen: "comun", principal: true }];
      const plan = prevencionParaConsulta({ diagnosticos: d.datos.diagnosticos, laboral: true, motivo: d.motivo });
      const seleccion = cambiarFrases({ empresa: "", trabajador: "", temas: [] }, plan.bloques.flatMap(b => b.frases), true);
      d.datos.recomendacionesEmpresa = seleccion.empresa;
      d.datos.recomendacionesTrabajador = seleccion.trabajador;
      return tipo === "prevencion-empresa" ? <Constancia d={d} soloOriginal /> : <Informe d={d} />;
    }
    if (tipo === "asistencia-original") {
      return <ConAsistencia volver="/panel" titulo="Vista de prueba" url="/acta-ficticia.pdf">
        <Informe d={d} identificar={false} material={{ fotos: [], comparar: false, anteriores: false, ejemplares: [],
          incompleto: false, actaAsistencia: "/acta-ficticia.pdf" }} />
      </ConAsistencia>;
    }
    const fotos = ["01", "05", "10", "12", "14"].map((dia, i) => ({
      id: "00000000-0000-4000-8000-00000000000" + i,
      url: "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 185"><rect width="280" height="185" fill="#d6e7e5"/>' +
        '<circle cx="140" cy="79" r="' + (55 - 8 * i) + '" fill="#247975"/>' +
        '<text x="140" y="163" font-size="20" text-anchor="middle">Muestra ' + (i + 1) + '</text></svg>'),
      consulta: "ejemplo" + i, actual: i === 4, fecha: "2026-12-" + dia, hora: "09:00", nota: "Imagen de prueba " + (i + 1),
    }));
    if (tipo === "conjunto") {
      d.datos.estado = "firmada";
      d.datos.indicaciones = "Indicación ficticia para la prueba de firma.";
      const disponibles = anexosDisponibles(d, true);
      const elegidos = seleccionFirma((await searchParams).firmar, disponibles);
      if (!elegidos) notFound();
      const anexos = elegidos.map(describirAnexo);
      return <EnsayoEvolucion d={d} integrado anexos={anexos}>
        <SelectorFirmas disponibles={disponibles.map(describirAnexo)} elegidos={anexos} />
        <Informe d={d} firmaConjunto={!!anexos.length} identificar={!anexos.length}
          proxima={{ tipo: "Revaloración ocupacional", fecha: "2026-12-17" }}
          material={{ fotos, comparar: true, anteriores: false, ejemplares: [], incompleto: false }} />
        {anexos.map(({ tipo, titulo }) => {
          return <section key={tipo} data-firma-anexo={tipo} data-titulo-firma={titulo} aria-label={titulo}>
            <AnexoClinico d={d} tipo={tipo} proxima={{ tipo: "Revaloración ocupacional", fecha: "2026-12-17" }} />
          </section>;
        })}
      </EnsayoEvolucion>;
    }
    return <EnsayoEvolucion d={d} integrado={tipo === "integrado"}>
      <Informe d={d} material={{ fotos, consentimiento: tipo === "integrado" ? undefined : fotos[0].url, comparar: true, anteriores: false, ejemplares: [], incompleto: false }} />
    </EnsayoEvolucion>;
  }
  const largo = caso === "largo" ? "largo" : "normal";
  if (tipo === "historia") {
    const h = historiaDePrueba(largo);
    return <HistoriaClinica {...h} empleos={[]} emite="Usuario de prueba" total={h.consultas.length} />;
  }
  const t = TIPOS[tipo as keyof typeof TIPOS];
  if (!t) notFound();
  // Peor caso de las indicaciones: 14 días de tensión (dos hojas) y el plan con todos los esquemas
  if (tipo === "control-ta") return <ControlTension d={documentoDePrueba("normal")} dias={largo === "largo" ? 14 : 7} />;
  // Dieta: una dieta completa con una indicación sumada; en el peor caso, nefropatía con todas las demás sumadas
  if (tipo === "dieta") return <PlanAlimentacion d={documentoDePrueba("normal")} dieta={dieta ?? (largo === "largo" ? "renal" : "hta")} planes={largo === "largo" ? PLANES.map((p) => p.clave) : ["lipidos"]} cambios={leerCambios(c)} />;
  // Solo en el banco de pruebas, sin versiones guardadas ni acceso a la organización.
  if (tipo === "bienestar" && controles === "catalogo") return (
    <main className="mx-auto max-w-5xl px-3 py-4"><CatalogoBienestar propias={[]} /></main>
  );
  // Bienestar: las pausas ilustradas pueden ocupar dos cartas.
  if (tipo === "bienestar") return <>
    {controles === "1" && <OpcionesIndicaciones tipo="bienestar" />}
    <Bienestar d={documentoDePrueba("normal")} temas={tema ? temasBienestar(tema) : largo === "largo" ? BOTONES_BIENESTAR.map((t) => t.clave) : ["pausas"]} cambios={leerCambios(c)} />
  </>;
  return <t.Componente d={documentoDePrueba(caso === "largo" || caso === "same" || caso === "particular" || caso === "habitual" ? caso : "normal")} />;
}
