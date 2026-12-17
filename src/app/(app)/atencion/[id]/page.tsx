import { admiteActividad } from "@/lib/candados";
import type { Metadata } from "next";
import { EnviarTrabajador } from "@/app/imprimir/enviar-trabajador";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { fuentesDeRevaloracion } from "@/lib/revaloracion-servidor";
import { historialConsulta, listarVersiones, obtenerConsulta } from "@/lib/consultas";
import { plantillasDeOrg } from "@/lib/plantillas-servidor";
import { listarEspecialistas } from "@/lib/especialistas";
import { opciones } from "@/lib/listas";
import { obtenerSesion } from "@/lib/sesion";
import { listarAdjuntos } from "@/lib/adjuntos";
import { perfilDeDocumento } from "@/lib/documentos";
import { profesionalExamen } from "@/lib/consentimiento-informe";
import { alertasDeTrabajador } from "@/lib/alertas";
import { datosOrganizacion } from "@/lib/organizacion";
import { hoyCaracas } from "@/lib/fecha";
import { NOTA_RIESGOS_PUESTO, PLANTILLA_APTITUD } from "@/lib/mensajes";
import { crearClienteServidor } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/config";
import { EditorConsulta } from "./editor-consulta";
import { ConsultaADistancia } from "./distancia";
import { teleconsultaDe } from "@/lib/telemedicina";
import { plazoSala } from "@/lib/telemedicina-tipos";
import { LecturaEnfermeria } from "./lectura-enfermeria";
import { notasDeConsulta } from "@/lib/enfermeria";
import { ListaAtenciones } from "../../enfermeria/lista-atenciones";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { declaracionesDeConsulta } from "../../accidentes/acciones";
import { siguienteEnEspera } from "@/lib/citas";
import { ahora } from "@/lib/fecha";
import { FrescoAlVolver } from "@/components/app/fresco-al-volver";
import Cargando from "../../loading";

export const metadata: Metadata = { title: "Consulta" };
export const dynamic = "force-dynamic";

const LISTAS = [
  "motivo_consulta", "clasificacion_aptitud", "limitacion_ocupacional", "paraclinico", "antecedente_medico",
  "causa_reposo", "ente_emisor_reposo", "sistema_organico", "medicina", "presentacion_medicina", "via_administracion",
  "frecuencia_dosis", "duracion_tratamiento", "especialidad", "perfil_examen_fisico", "perfil_examen_funcional", "grupo_paraclinicos", "recomendacion_aptitud", "recomendacion_empresa", "recomendacion_paciente", "conclusion_consulta", "modelo_informe_libre",
  "declaracion_ocupacional", "diagnostico_declarable", "resultado_reubicacion", "agente_riesgo", "condicion_trabajador",
];

export default async function Consulta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paso?: string; duplicada?: string; distancia?: string; desde_actividad?: string }> }) {
  const [{ id }, { paso, duplicada, distancia, desde_actividad }] = await Promise.all([params, searchParams]);
  const demo = !supabaseConfigurado;
  // Todo en dos ramas paralelas: lo que depende de la organización (sesión → listas, plantillas, datos) y lo que
  // depende del trabajador (consulta → historial, adjuntos). Antes eran 6 esperas en fila; ahora la más larga es 3.
  const porOrg = obtenerSesion().then((sesion) => {
    const local = process.env.NEXT_PUBLIC_ESCRITORIO === "1" && sesion.clinico && !sesion.demo &&
      ["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "");
    const listas = local ? [...LISTAS, "diagnostico"] : LISTAS;
    return Promise.all([sesion, opciones(sesion.orgId, listas), plantillasDeOrg(sesion.orgId), datosOrganizacion(), listarEspecialistas()]);
  });
  const porTrabajador = obtenerConsulta(id).then((consulta) => Promise.all([
    consulta,
    !consulta || demo ? { mediciones: [], reposos: [], discapacidadRegistrada: false } : historialConsulta(consulta.trabajador.id, id),
    !consulta || demo ? null : listarAdjuntos(consulta.trabajador.id),
    !consulta || demo ? [] : alertasDeTrabajador(consulta.trabajador.id, id),
    // Consulta a distancia (telemedicina): lo de la llamada y su espera en la sala; RLS: solo personal clínico
    !consulta || demo ? { tele: null, sala: null, telefonoFicha: null } : teleconsultaDe(id, consulta.trabajador.id),
  ]));
  const [[sesion, listas, plantillas, org, especialistas], [consulta, historial, listaAdjuntos, alertas, distanciaDatos], versiones, contacto, declaraciones, siguiente] = await Promise.all([
    porOrg,
    porTrabajador,
    demo ? [] : listarVersiones(id),
    // Contacto de RR. HH. de la empresa para enviar el resultado de aptitud
    demo ? null : crearClienteServidor().then((s) => s.from("consultas").select("empresas(telefono, correo)").eq("id", id).maybeSingle()).then((r) => (r.data?.empresas ?? null) as unknown as { telefono: string | null; correo: string | null } | null),
    // Declaraciones de enfermedad ocupacional ya iniciadas desde esta consulta (aviso del paso Diagnóstico)
    declaracionesDeConsulta(id),
    // Primero en espera hoy: «Siguiente paciente» al cerrar o firmar
    demo ? null : siguienteEnEspera(),
  ]);
  if (!consulta) notFound();
  if (desde_actividad === "1" && sesion.clinico && sesion.titularAdministrativo) {
    await (await crearClienteServidor()).rpc("registrar_acceso", { p_trabajador: consulta.trabajador.id, p_consulta: id });
  }
  const contratoExterno = consulta.proyectoExternoId
    ? await crearClienteServidor().then(db => db.from("proyectos_empresa").select("contrato").eq("id", consulta.proyectoExternoId!).maybeSingle())
    : null;
  // Lo que enfermería anotó en esta consulta (su evolución): lo ven el médico, el gerente médico y el administrador
  const notas = demo || !sesion.clinico ? [] : await notasDeConsulta(id);
  const tarjetaNotas = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Evolución de enfermería en esta consulta</CardTitle>
        <CardDescription>Lo que anotó enfermería después de leerla. Queda en la historia del trabajador.</CardDescription>
      </CardHeader>
      <CardContent>
        <ListaAtenciones puedeRegistrar={admiteActividad(sesion, "signos")} atenciones={notas} puedeBorrarTodo={sesion.titularAdministrativo} conConsulta={false} vacio="Enfermería no ha anotado nada en esta consulta." />
      </CardContent>
    </Card>
  );
  // Enfermería lee la consulta del médico, no la cambia (la base tampoco se lo permite)
  if (sesion.rol === "enfermeria") {
    if (!admiteActividad(sesion, "historia")) notFound();
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Link href={`/pacientes/${consulta.trabajador.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Historia de {consulta.trabajador.nombre}
        </Link>
        <LecturaEnfermeria consulta={consulta} puedeRegistrar={admiteActividad(sesion, "signos")} />
        {tarjetaNotas}
      </div>
    );
  }
  const envio = { servicio: org.nombre, plantilla: org.ajustes.mensaje_aptitud ?? PLANTILLA_APTITUD, telefono: contacto?.telefono ?? null, correo: contacto?.correo ?? null };
  // Mismo criterio que validar_firma() en la base: el autor, el gerente médico o el administrador con acceso clínico; nunca enfermería
  const puedeFirmar = sesion.clinico &&
    (!consulta.medicoId || consulta.medicoId === sesion.usuarioId || sesion.rol === "gerente_medico" || sesion.rol === "administrador");
  const [profesional, controles] = await Promise.all([
    !sesion.demo && sesion.orgId && puedeFirmar && consulta.datos.estado === "borrador" && consulta.medicoId
      ? perfilDeDocumento(consulta.medicoId, "consulta", id).then(r => r.data) : null,
    puedeFirmar ? fuentesDeRevaloracion(sesion, consulta) : {},
  ]);
  const adjuntos = sesion.demo || !sesion.orgId || !listaAdjuntos ? null : {
    orgId: sesion.orgId, lista: listaAdjuntos,
    profesional: profesionalExamen(profesional?.nombre_completo || consulta.medico, profesional?.cedula, profesional?.mpps),
  };
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/atencion" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Atención médica
        </Link>
        {!sesion.demo && sesion.clinico && consulta.datos.estado !== "borrador" && consulta.datos.paraclinicos.length > 0 && (
          <Link href={"/atencion/" + id + "/remisiones"} className="text-sm font-medium text-primary hover:underline">Remisiones a prestadores</Link>
        )}
        {!sesion.demo && sesion.clinico && (
          <EnviarTrabajador consultaId={id} servicio={org.nombre} />
        )}
      </div>
      {consulta.profesionalExterno && <p className="rounded-lg border bg-card px-4 py-3 text-sm">
        Evaluación realizada por <strong>{consulta.profesionalExterno}</strong>
        {contratoExterno?.data?.contrato ? ` · Contrato ${contratoExterno.data.contrato}` : ""}
      </p>}
      {sesion.clinico && (
        <ConsultaADistancia consultaId={consulta.datos.id} paciente={consulta.trabajador.nombre} telefonoFicha={distanciaDatos.telefonoFicha}
          inicial={distanciaDatos.tele} salaInicial={distanciaDatos.sala} firmada={consulta.datos.estado === "firmada"} abrirAlCargar={distancia === "1"}
          plazoDias={plazoSala(org.ajustes.seguimiento_distancia_dias)} puedeEditar={!sesion.demo && ["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "")} />
      )}
      {/* Con la caché de 30 s, volver a esta consulta nunca abre el editor con lo de antes de guardar */}
      <FrescoAlVolver generada={`${consulta.datos.id}-${ahora()}`} cargando={<Cargando />}>
        <EditorConsulta puedeFacturar={sesion.titularAdministrativo} inicial={consulta.datos} trabajador={consulta.trabajador} medico={consulta.medico} firmadaEnSame={consulta.firmadaEnSame} listas={listas} adjuntos={adjuntos} envio={envio} puedeFirmar={puedeFirmar}
          puedeEnviarTratamiento={puedeFirmar && !sesion.demo && !!sesion.orgId} versiones={versiones} historial={{ ...historial, ...controles }} plantillas={plantillas} nueva={consulta.nueva} pasoInicial={paso} duplicada={duplicada === "1"} declaraciones={declaraciones} siguiente={siguiente} hoy={hoyCaracas()} registrada={consulta.registrada} especialistas={especialistas}
          puedeCambiarFecha={["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "")} diasAvisoFecha={org.ajustes.dias_aviso_fecha_futura ?? 90}
          alertas={sesion.clinico ? alertas : []} puedeRevisarAlertas={sesion.clinico && ["medico", "gerente_medico", "administrador"].includes(sesion.rol ?? "")}
          puedeEliminar={!sesion.demo && sesion.clinico && sesion.titularAdministrativo}
          notaRiesgos={org.ajustes.nota_riesgos_puesto ?? NOTA_RIESGOS_PUESTO} />
      </FrescoAlVolver>
      {notas.length > 0 && tarjetaNotas}
    </div>
  );
}
