import { vigencia } from "@/lib/candados";
import { VigilarCandados } from "@/components/app/vigilar-candados";
import { AtajosNavegacion } from "@/components/app/atajos-navegacion";
import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { AvisoActualizar } from "@/components/app/aviso-actualizar";
import { AvisoConflictos } from "@/components/app/aviso-conflictos";
import { AvisoHello } from "@/components/app/aviso-hello";
import { BarraInferior } from "@/components/app/barra-inferior";
import { BarraLateral } from "@/components/app/barra-lateral";
import { BuscadorGlobal } from "@/components/app/buscador-global";
import { Encabezado } from "@/components/app/encabezado";
import { FranjaDeshacer } from "@/components/app/franja-deshacer";
import { Suspense } from "react";
import { empresaActivaId } from "@/lib/empresa-activa";
import { listarEmpresas } from "@/lib/empresas";
import { rutaPermitidaPorRol } from "@/lib/acceso-enfermeria";
import { ETIQUETA_ROL, obtenerSesion } from "@/lib/sesion";
import { esRolEmpresa } from "@/lib/sesion-roles";
import { resumenTiempos } from "@/lib/tiempos";
import { ETIQUETA_PARTICULAR } from "@/lib/particulares";
import { scriptVistaMenu } from "@/lib/vista-menu";
import { registrarActividadRRHH } from "@/lib/actividad-rrhh";
import { crearClienteServidor } from "@/lib/supabase/server";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const [sesion, empresas, activa, cabeceras] = await Promise.all([obtenerSesion(), listarEmpresas(true), empresaActivaId(), headers()]);

  // Los usuarios de empresas cliente (RR. HH., supervisor, delegado, auditor, trabajador) solo ven el portal,
  // sus trabajadores y accidentes; cualquier otra ruta los devuelve al portal
  const portal = esRolEmpresa(sesion.rol);
  const enfermeria = sesion.rol === "enfermeria";
  const ruta = cabeceras.get("x-ruta") ?? "";
  if (!sesion.demo && !sesion.rol && process.env.NEXT_PUBLIC_ESCRITORIO !== "1") redirect("/colaboracion");
  // Al terminar de responder, una línea «[tiempo]» por pantalla en los registros del servidor (D1 de la auditoría)
  after(() => console.log(resumenTiempos(ruta || "/")));
  const { titularAdministrativo } = sesion;
  const actividades = sesion.estadoActividades?.habilitadas ?? [];
  if (ruta && !rutaPermitidaPorRol(sesion.rol, ruta, titularAdministrativo, actividades))
    redirect(portal ? "/portal" : sesion.rol ? "/panel" : "/login");
  if (!sesion.demo && sesion.rol === "gerente_empresa" && !cabeceras.has("next-router-prefetch")
      && cabeceras.get("purpose") !== "prefetch" && !cabeceras.get("sec-purpose")?.includes("prefetch")) {
    const propias = empresas.filter((e) => !e.esParticular);
    const empresa = propias.find((e) => e.id === activa) ?? (!activa && propias.length === 1 ? propias[0] : null);
    if (empresa) {
      const supabase = await crearClienteServidor();
      after(() => registrarActividadRRHH(supabase, "ingreso", empresa.id));
    }
  }

  const usuario = {
    nombre: sesion.nombre,
    rol: sesion.rol ? ETIQUETA_ROL[sesion.rol] : "Sin rol asignado",
    demo: sesion.demo,
  };
  // Empresas inactivas: fuera del selector, salvo la que se abrió a propósito desde Empresas › Ver inactivas
  // (para consultar sus reportes o trabajadores); el portal de RR. HH. ve siempre las suyas
  // Los particulares (sin empresa) no son una empresa: van al final con su propio nombre y nunca en el portal
  const opciones = empresas
    .filter((e) => (e.activa || portal || e.id === activa) && !(portal && e.esParticular))
    .sort((a, b) => Number(a.esParticular) - Number(b.esParticular))
    .map((e) => ({ id: e.id, nombre: e.esParticular ? ETIQUETA_PARTICULAR : e.activa ? e.razonSocial : `${e.razonSocial} (inactiva)`, trabajadores: e.trabajadores }));
  // El registro rápido del buscador solo crea trabajadores en empresas activas
  const paraRegistrar = opciones.filter((o) => empresas.find((e) => e.id === o.id)?.activa);

  return (
    <div className="flex min-h-dvh">
      {/* Barra lateral o vista de botones (/menu): se decide antes de pintar, sin parpadeo */}
      <VigilarCandados inicial={vigencia(sesion)} />
      <AtajosNavegacion />
      <script dangerouslySetInnerHTML={{ __html: scriptVistaMenu(sesion.vistaMenu) }} />
      <aside data-barra-lateral className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-sidebar lg:block">
        <BarraLateral actividades={actividades} enfermeria={enfermeria} rol={sesion.rol} titularAdministrativo={titularAdministrativo} organizacion={sesion.organizacion} titular={sesion.titular} portal={portal} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Encabezado actividades={actividades} enfermeria={enfermeria} rol={sesion.rol} titularAdministrativo={titularAdministrativo} usuario={usuario} empresas={opciones} empresaActiva={activa} organizacion={sesion.organizacion} titular={sesion.titular} portal={portal} />
        <AvisoActualizar />
        {!portal && <AvisoHello />}
        {titularAdministrativo && <AvisoConflictos />}
        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8">
          {/* «Deshacer» después de eliminar una consulta o un trabajador (solo lo usa el administrador) */}
          {titularAdministrativo && <Suspense fallback={null}><div className="mx-auto mb-4 max-w-6xl empty:hidden"><FranjaDeshacer /></div></Suspense>}
          {children}
        </main>
      </div>
      <BarraInferior rol={sesion.rol} actividades={actividades} portal={portal} />
      <BuscadorGlobal actividades={actividades} titularAdministrativo={titularAdministrativo} portal={portal} empresas={paraRegistrar} empresaActiva={paraRegistrar.some((o) => o.id === activa) ? activa : null} clinico={!portal && sesion.clinico} rol={sesion.rol} />
    </div>
  );
}
