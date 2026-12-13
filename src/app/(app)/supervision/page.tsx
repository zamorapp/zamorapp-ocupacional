import { notFound } from "next/navigation";
import Link from "next/link";
import { obtenerSesion } from "@/lib/sesion";
import { empresaActivaId } from "@/lib/empresa-activa";
import { HistorialAptitud } from "@/components/app/historial-aptitud";
import { EstadoCanales } from "./estado";

export const dynamic = "force-dynamic";
export const metadata = { title: "Centro de supervisión" };

export default async function Supervision() {
  const s = await obtenerSesion();
  if (!s.rol || !["administrador","gerente_medico","medico"].includes(s.rol)) notFound();
  const empresa = await empresaActivaId();
  return <main className="mx-auto max-w-5xl space-y-5">
    <Link href="/panel" className="text-sm font-medium text-primary">← Volver a Inicio</Link>
    <header><h1 className="text-2xl font-bold">Centro de supervisión</h1>
      <p className="text-sm text-muted-foreground">Estado de esta sesión y disponibilidad de documentos para la empresa seleccionada.</p></header>
    <EstadoCanales />
    {s.clinico && s.orgId && !s.demo && <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Constancias de aptitud</h2>
      <p className="text-sm text-muted-foreground">Revisa las evaluaciones firmadas. Preparar el PDF lo deja disponible para la empresa autorizada. Los envíos configurados se procesan por separado.</p>
      <HistorialAptitud key={s.orgId+empresa} org={s.orgId} empresa={empresa} servicio/>
    </div>}
    <nav className="flex flex-wrap gap-4 text-sm font-medium text-primary">
      <Link href="/conflictos">Conflictos y rechazados</Link>
      {s.rol !== "medico" && <><Link href="/configuracion/respaldo">Respaldos</Link><Link href="/actividad-rrhh">Actividad de RR. HH.</Link></>}
      {s.rol==="administrador" && <Link href="/configuracion/usuarios">Permisos por empresa</Link>}
    </nav>
  </main>;
}
