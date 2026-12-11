import { PROCEDIMIENTOS_CONSULTA, type ProcedimientoConsulta } from "@/lib/procedimientos-consulta";

type Props = {
  seleccion: ProcedimientoConsulta[];
  bloqueado: boolean;
  onChange: (seleccion: ProcedimientoConsulta[]) => void;
};

export function ProcedimientosConsulta({ seleccion, bloqueado, onChange }: Props) {
  if (bloqueado && !seleccion.length) return null;
  return (
    <fieldset disabled={bloqueado} className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">Procedimientos realizados en consulta</legend>
      <p className="text-sm text-muted-foreground">
        {bloqueado ? "Registro privado de esta atención." : "Marca los que realizaste. Se guardan en la nota privada de esta consulta."}
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {PROCEDIMIENTOS_CONSULTA.map((nombre) => {
          const marcado = seleccion.includes(nombre);
          if (bloqueado && !marcado) return null;
          return (
            <label key={nombre} className="flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm has-checked:border-primary/60 has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-ring has-enabled:cursor-pointer">
              <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={marcado}
                onChange={(e) => onChange(e.target.checked ? [...seleccion, nombre] : seleccion.filter((p) => p !== nombre))} />
              {nombre}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
