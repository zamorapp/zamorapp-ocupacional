import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { type TemaManual, MANUAL, MANUAL_ACTUALIZADO, NOVEDADES } from "@/lib/manual";
import { obtenerSesion } from "@/lib/sesion";
import { esRolEmpresa } from "@/lib/sesion-roles";
import { MANUAL_ENFERMERIA, NOVEDADES_ENFERMERIA } from "./manual-enfermeria";
import { manualPortal } from "@/lib/manual-portal";
import novedadPortal from "@/lib/novedades/2026-12-14-menu-portal.json";
import { BotonImprimir } from "./imprimir";
import { ManualBuscable } from "./manual-buscable";

export const metadata: Metadata = { title: "Manual de uso" };

export default async function Ayuda() {
  const sesion = await obtenerSesion();
  const empresa = esRolEmpresa(sesion.rol);
  const enfermeria = sesion.rol === "enfermeria";
  const operativa = !sesion.titularAdministrativo && !enfermeria && !empresa;
  const guia: TemaManual[] = [
    {
      id: "inicio", titulo: "Mi jornada", para: "servicio",
      resumen: "Revisa la empresa seleccionada y la fecha antes de comenzar.",
      pasos: [
        "En Inicio, abre un día de la agenda para ver las citas. Busca al trabajador por cédula y confirma su identidad.",
        "En Mi cuenta puedes cambiar las opciones de ingreso de este dispositivo.",
        "Si falta una función necesaria para tu trabajo, solicita al titular la revisión de tu rol y tus empresas asignadas.",
      ],
    },
    ...MANUAL.filter(t => t.para !== "empresa" && (
      (sesion.clinico && ["consulta", "paraclinicos", "firmar", "documentos", "declaracion-obligatoria"].includes(t.id))
      || (["coordinador_sst", "medico", "gerente_medico"].includes(sesion.rol ?? "") && t.grupo && t.partes)
      || ["accidentes", "notificacion-riesgos"].includes(t.id)
    )).map(t => {
      const visible = (texto: string) => !/factura|cobro|tarifa|usuarios y roles|configuración|auditoría|agentes|respaldo/i.test(texto);
      return { ...t, pasos: t.pasos.filter(visible), consejos: t.consejos?.filter(visible) };
    }),
  ];
  // Elegir también las novedades en el servidor. Los temas internos no deben viajar al portal.
  const temas = empresa ? manualPortal(sesion) : enfermeria ? MANUAL_ENFERMERIA : operativa ? guia : MANUAL.filter((t) => t.para !== "empresa");
  const novedades = empresa ? [novedadPortal] : enfermeria ? NOVEDADES_ENFERMERIA : operativa ? [] : NOVEDADES;
  const actualizado = empresa || enfermeria ? novedades[0].fecha : MANUAL_ACTUALIZADO;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl"><BookOpen className="text-primary" /> Manual de uso</h1>
          <p className="text-muted-foreground">{empresa ? "Guía del portal de empresas." : enfermeria ? "Guía de Enfermería." : "Cómo usar cada parte de zamorApp."} Actualizado el {actualizado.split("-").reverse().join("/")}.</p>
        </div>
        <BotonImprimir />
      </div>

      <ManualBuscable temas={temas} novedades={novedades} enfermeria={enfermeria} empresa={empresa} />
    </div>
  );
}
