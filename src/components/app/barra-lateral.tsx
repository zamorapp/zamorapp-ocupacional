"use client";

import { Download, GitCompareArrows } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useCasosBandeja } from "@/components/app/aviso-conflictos";
import { APP_NOMBRE } from "@/lib/config";
import { buscarActualizacion, ESCRITORIO } from "@/lib/escritorio-actualizar";
import { type Seccion, SECCIONES, SECCIONES_ENFERMERIA, SECCIONES_EMPRESA, seccionesPorGrupo } from "@/lib/navegacion";
import { rutaPermitidaPorRol } from "@/lib/acceso-enfermeria";
import { cn } from "@/lib/utils";
import { alPasar, IconoEnlace } from "./icono-enlace";
import { CambiarVistaMenu } from "./boton-vista-menu";

type Props = { actividades?: readonly string[]; organizacion: string; titular?: string | null; portal?: boolean; enfermeria?: boolean; rol?: string | null; titularAdministrativo?: boolean; alNavegar?: () => void };

export function BarraLateral({ actividades, organizacion, titular, portal = false, enfermeria = false, rol, titularAdministrativo = false, alNavegar }: Props) {
  const ruta = usePathname();
  const secciones = (portal ? SECCIONES_EMPRESA : enfermeria ? SECCIONES_ENFERMERIA : SECCIONES).filter(s => rutaPermitidaPorRol(rol, s.href, titularAdministrativo, actividades));
  const [aviso, setAviso] = useState("");
  const casos = useCasosBandeja(titularAdministrativo).length;
  // El servicio ve tres grupos con título; el portal de empresas, una lista corta sin títulos
  const grupos = portal ? [{ titulo: "", secciones }] : seccionesPorGrupo(secciones);
  const enlace = ({ href, titulo, icono: Icono, descripcion, incluye }: Seccion) => {
    const activa = [href, ...(incluye ?? [])].some((h) => ruta === h || ruta.startsWith(h + "/"));
    return (
      // En Inicio, Pacientes y Atención se pide la pantalla completa al pasar el mouse
      <Link
        href={href}
        title={descripcion}
        {...alPasar(href)}
        aria-current={activa ? "page" : undefined}
        onClick={alNavegar}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors",
          activa ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <IconoEnlace icono={Icono} className="size-[18px]" />
        {titulo}
      </Link>
    );
  };
  return (
    <div className="flex h-full flex-col">
      <Link href={portal ? "/portal" : "/panel"} onClick={alNavegar} className="za-marca za-marca-lateral">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zamorapp-marca.png" alt={APP_NOMBRE} width="264" height="66" />
      </Link>
      <nav data-za-secciones aria-label="Secciones" className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {grupos.map(({ titulo, secciones: lista }, i) => (
          <div key={titulo} className={cn(i > 0 && "mt-3")}>
            {titulo && <h2 className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[.08em] text-muted-foreground">{enfermeria ? (titulo === "Gestión" ? "Seguimiento clínico" : titulo === "Ajustes" ? "Ayuda" : titulo) : titulo}</h2>}
            <ul className="space-y-0.5">
              {lista.map((s) => (
                <li key={s.href}>{enlace(s)}</li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mx-3 mt-1">
        <CambiarVistaMenu alCambiar={alNavegar} className="w-full px-3 py-2" />
      </div>
      {ESCRITORIO && (
        <div className="mx-3">
          {titularAdministrativo && (
            <Link
              href="/conflictos"
              onClick={alNavegar}
              aria-current={ruta === "/conflictos" ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                ruta === "/conflictos" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <GitCompareArrows className="size-[18px]" aria-hidden />
              <span className="flex-1">Conflictos y rechazados</span>
              {casos > 0 && (
                <span className="rounded-full bg-aviso/15 px-1.5 text-xs font-semibold tabular-nums text-aviso-texto">
                  {casos}<span className="sr-only"> por revisar</span>
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            data-boton="buscar-actualizacion"
            disabled={Boolean(aviso)}
            onClick={async () => {
              // El resultado («ya tienes la más reciente» o la descarga con su avance) lo muestra el programa en su
              // propia ventana; aquí el aviso solo acompaña unos segundos y se va.
              setAviso("Buscando…");
              setAviso(await buscarActualizacion());
              setTimeout(() => setAviso(""), 8000);
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-60"
          >
            <Download className="size-[18px]" aria-hidden />
            Buscar actualización
          </button>
          {aviso && <p role="status" className="px-3 pb-1 text-xs text-muted-foreground">{aviso}</p>}
        </div>
      )}
      <div className="za-servicio m-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
        {/ocupa\s*vida/i.test(organizacion) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/ocupavida-marca.png" alt="OcupaVida" width="150" height="37" className="mb-2 dark:brightness-0 dark:invert" />
        )}
        <p className="font-medium text-foreground">{organizacion}</p>
        {/* El titular sale de Configuración › Organización › «Médico titular»; vacío = no sale */}
        {titular && <p className="mt-0.5 font-medium text-foreground" data-titular>{titular}</p>}
        <p className="mt-0.5">{portal ? "Portal de empresas" : "Proveedor de salud ocupacional"}</p>
      </div>
    </div>
  );
}
