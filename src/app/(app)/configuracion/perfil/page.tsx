import type { Metadata } from "next";
import { supabaseConfigurado } from "@/lib/config";
import { ETIQUETA_ROL, obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { Volver } from "../volver";
import { FormPerfil } from "./form-perfil";
import { FirmaSello } from "./firma-sello";
import { HuellaCuenta } from "@/components/app/huella";
import { DosPasosCuenta } from "@/components/app/dos-pasos-cuenta";
import { AvisosCelular } from "@/components/app/avisos-celular";
import { esRolEmpresa } from "@/lib/sesion-roles";
import { VersionApp } from "@/components/app/actualizar-app";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function Perfil() {
  const sesion = await obtenerSesion();
  const enfermeria = sesion.rol === "enfermeria";
  const empresa = esRolEmpresa(sesion.rol);
  let perfil = null;
  if (!empresa && supabaseConfigurado && !sesion.demo) {
    const supabase = await crearClienteServidor();
    // Las imágenes de firma y sello no se leen de la tabla: van por firma_sello() (privadas)
    const [{ data }, { data: imagenes }] = await Promise.all([
      supabase
        .from("perfiles")
        .select("nombre_completo, cedula, telefono, mpps, colegio_medicos, registro_inpsasel, especialidad, correo, mostrar_firma, mostrar_sello")
        .eq("id", sesion.usuarioId)
        .maybeSingle(),
      supabase.rpc("firma_sello", { p_usuario: sesion.usuarioId }).maybeSingle(),
    ]);
    perfil = data ? { ...data, ...((imagenes as { firma_url: string | null; sello_url: string | null } | null) ?? { firma_url: null, sello_url: null }) } : null;
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {sesion.titularAdministrativo && <Volver />}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{empresa ? "Mi cuenta" : "Mi perfil profesional"}</h1>
        {empresa && <p className="mt-1 break-words">{sesion.nombre}</p>}
        <p className="break-words text-muted-foreground">
          {sesion.correo} · {sesion.rol ? ETIQUETA_ROL[sesion.rol] : "Sin rol"}.{!empresa && !enfermeria && " Estos datos salen en constancias, reposos y récipes."}
        </p>
      </div>
      {!empresa && <FormPerfil perfil={perfil} editable={!sesion.demo} />}
      {!empresa && !sesion.demo && <FirmaSello enfermeria={enfermeria} firma={perfil?.firma_url ?? null} sello={perfil?.sello_url ?? null} mostrarFirma={perfil?.mostrar_firma ?? true} mostrarSello={perfil?.mostrar_sello ?? true} />}
      {!sesion.demo && <HuellaCuenta />}
      {!sesion.demo && (!empresa || sesion.rol === "gerente_empresa") && <AvisosCelular para={empresa ? "empresa" : enfermeria ? "enfermeria" : "servicio"} escritorio={process.env.NEXT_PUBLIC_ESCRITORIO === "1"} />}
      {/* En el escritorio la sesión es de la puerta local: la verificación se activa en la web */}
      {!sesion.demo && process.env.NEXT_PUBLIC_ESCRITORIO !== "1" && (
        <DosPasosCuenta obligatoria={sesion.rol === "administrador" || sesion.rol === "gerente_medico"} />
      )}
      <VersionApp />
    </div>
  );
}
