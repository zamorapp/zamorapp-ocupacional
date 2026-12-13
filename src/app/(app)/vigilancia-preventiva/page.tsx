import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { obtenerSesion } from "@/lib/sesion";
import { empresaActivaId } from "@/lib/empresa-activa";
import { listarEmpresas, soloEmpresas } from "@/lib/empresas";
import { PanelVigilancia } from "@/components/ocupacional/panel-vigilancia";

export const metadata = { title: "Vigilancia preventiva" };
export const dynamic = "force-dynamic";

export default async function VigilanciaPreventiva() {
  const sesion = await obtenerSesion();
  if (!sesion.clinico || !["medico","gerente_medico"].includes(sesion.rol ?? "")) redirect("/panel");
  const [lista, id] = await Promise.all([listarEmpresas(), empresaActivaId()]);
  const empresas = soloEmpresas(lista);
  const empresa = empresas.find(e => e.id === id) ?? (sesion.demo ? empresas[0] : null);
  return <main className="mx-auto min-w-0 max-w-6xl space-y-5">
    <header className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium text-primary"><ShieldCheck className="size-4"/> Uso médico</span>
        <Link className="underline underline-offset-4" href="/reportes">Ver reportes</Link>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Vigilancia preventiva</h1>
      <p className="text-sm text-muted-foreground">{empresa?.razonSocial ?? "Una empresa por vez"} · Hora de Caracas</p>
    </header>
    {empresa && (sesion.orgId || sesion.demo)
      ? <PanelVigilancia key={[sesion.usuarioId,sesion.orgId,empresa.id].join("/")} empresaId={empresa.id} orgId={sesion.orgId ?? "demo"} demo={sesion.demo}/>
      : <p className="rounded-xl border bg-card p-5">Elige una empresa activa en el encabezado para revisar sus señales y protocolos.</p>}
  </main>;
}
