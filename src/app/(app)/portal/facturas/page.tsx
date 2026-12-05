import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { obtenerSesion } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function FacturasDeEmpresa() {
  const sesion = await obtenerSesion();
  if (sesion.rol !== "gerente_empresa" || !sesion.orgId) notFound();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("facturas_fiscales").select("cobro_id,numero,periodo,empresas(razon_social)")
    .eq("org_id", sesion.orgId).order("periodo", { ascending: false }).limit(120);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href="/portal" className="text-sm text-primary underline">Volver al portal</Link>
      <h1 className="text-2xl font-semibold">Facturas de honorarios</h1>
      {error ? <p>No se pudieron consultar las facturas. Comprueba la conexión.</p> : !data?.length ? (
        <p className="text-muted-foreground">Todavía no hay facturas compartidas con tu cuenta.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.map(f => (
            <li key={f.cobro_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <strong>Factura {f.numero}</strong>
                <p className="text-sm text-muted-foreground">{(f.empresas as unknown as { razon_social?: string } | null)?.razon_social ?? "Empresa"} · {f.periodo.slice(5,7)}/{f.periodo.slice(0,4)}</p>
              </div>
              <Button variant="outline" asChild><a href={`/api/facturas-fiscales/${f.cobro_id}`}>Descargar documento fiscal</a></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
