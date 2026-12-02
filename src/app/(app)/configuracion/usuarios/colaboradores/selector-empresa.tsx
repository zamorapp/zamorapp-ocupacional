"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function SelectorEmpresa({ empresas, empresa, ruta }: {
  empresas: { id: string; razonSocial: string }[];
  empresa?: string;
  ruta: string;
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  return (
    <label className="grid gap-1 text-sm">
      <span>Empresa</span>
      <select className="w-full rounded-lg border bg-background p-2.5" value={empresa ?? ""} disabled={cargando}
        onChange={(e) => {
          const destino = `${ruta}?${new URLSearchParams({ empresa: e.currentTarget.value })}`;
          iniciar(() => router.replace(destino));
        }}>
        <option value="" disabled>Selecciona una empresa</option>
        {empresas.map((e) => <option key={e.id} value={e.id}>{e.razonSocial}</option>)}
      </select>
      {cargando && <span role="status">Cargando…</span>}
    </label>
  );
}
