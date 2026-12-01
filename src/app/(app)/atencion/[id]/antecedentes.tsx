"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { esSinAntecedentes, SIN_ANTECEDENTES, type Antecedente } from "@/lib/consultas-tipos";
import type { Item } from "@/lib/listas";
import { cn } from "@/lib/utils";

type Props = { items: Pick<Item, "id" | "nombre" | "grupo">[]; valor: Antecedente[]; onChange: (v: Antecedente[]) => void };

const esFamiliar = (g: string | null) => g === "familiar";
const esOtro = (id: string) => id.startsWith("otro-");
const NEUROLOGICOS = { id: "neurologicos", nombre: "Neurológicos", grupo: "personal" };
const HOSPITALIZACIONES = { id: "hospitalizaciones", nombre: "Hospitalizaciones", grupo: "personal" };

function Fila({ item, marcado, onMarcar, onObservacion, placeholder }: {
  item: { id: string; nombre: string };
  marcado: Antecedente | undefined;
  onMarcar: (v: boolean) => void;
  onObservacion: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[13rem_minmax(0,1fr)]">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(marcado)} onChange={(e) => onMarcar(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        {item.nombre}
      </label>
      {marcado && <Input aria-label={`Detalles de ${item.nombre}`} value={marcado.observacion} placeholder={placeholder} className="h-8" onChange={(e) => onObservacion(e.target.value)} />}
    </div>
  );
}

// Antecedentes personales siempre visibles; los familiares solo se abren si el trabajador refiere alguno.
// Sin marcas, los documentos dicen "No refiere antecedentes…".
export function Antecedentes({ items, valor, onChange }: Props) {
  const personales = items.filter((i) => !esFamiliar(i.grupo));
  const historicos = valor.filter((a) => !esFamiliar(a.grupo) && !esSinAntecedentes(a) && !esOtro(a.id) && !personales.some((i) => i.id === a.id));
  const opcionesPersonales = [...personales, ...historicos];
  if (!opcionesPersonales.some((i) => i.id === NEUROLOGICOS.id || /^neurol[oó]gic/i.test(i.nombre))) opcionesPersonales.push(NEUROLOGICOS);
  if (!opcionesPersonales.some((i) => i.id === HOSPITALIZACIONES.id || /hospitaliza|ingreso hospitalario/i.test(i.nombre))) opcionesPersonales.push(HOSPITALIZACIONES);
  const familiares = items.filter((i) => esFamiliar(i.grupo));
  const marcadosFamiliares = valor.filter((a) => esFamiliar(a.grupo));
  const otrosFamiliares = marcadosFamiliares.filter((a) => esOtro(a.id));
  const otrosPersonales = valor.filter((a) => !esFamiliar(a.grupo) && esOtro(a.id));
  const [refiereFamiliares, setRefiereFamiliares] = useState(marcadosFamiliares.length > 0);

  const ninguno = valor.some(esSinAntecedentes);
  // Marcar cualquier antecedente quita «No refiere…»; marcar «No refiere…» quita los demás
  const marcar = (item: { id: string; nombre: string; grupo: string | null }, si: boolean) => {
    const resto = valor.filter((x) => !esSinAntecedentes(x));
    onChange(si ? [...resto, { id: item.id, nombre: item.nombre, grupo: item.grupo, observacion: "" }] : resto.filter((x) => x.id !== item.id));
  };
  const observar = (id: string, observacion: string) => onChange(valor.map((x) => (x.id === id ? { ...x, observacion } : x)));
  const agregarOtro = (grupo: "personal" | "familiar") => onChange([
    ...valor.filter((a) => !esSinAntecedentes(a)),
    { id: `otro-${crypto.randomUUID()}`, nombre: "", grupo, observacion: "" },
  ]);
  const editarOtro = (a: Antecedente, familiar: boolean) => (
    <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[13rem_minmax(0,1fr)_auto]">
      <Input aria-label={familiar ? "Enfermedad familiar" : "Otro antecedente personal"} value={a.nombre} placeholder={familiar ? "Enfermedad" : "Escribe el antecedente"}
        className="h-8" onChange={(e) => onChange(valor.map((x) => x.id === a.id ? { ...x, nombre: e.target.value } : x))} />
      <Input aria-label={familiar ? "Parentesco" : "Detalles del antecedente personal"} value={a.observacion} placeholder={familiar ? "Parentesco" : "Desde cuándo, tratamiento…"}
        className="col-span-2 row-start-2 h-8 sm:col-span-1 sm:row-start-1" onChange={(e) => observar(a.id, e.target.value)} />
      <button type="button" aria-label="Quitar antecedente" className="col-start-2 row-start-1 text-muted-foreground hover:text-destructive sm:col-start-3"
        onClick={() => onChange(valor.filter((x) => x.id !== a.id))}><Trash2 className="size-4" /></button>
    </div>
  );
  const marcarNinguno = (si: boolean) => {
    if (si) setRefiereFamiliares(false);
    onChange(si ? [{ ...SIN_ANTECEDENTES }] : []);
  };

  const sinPersonales = !valor.some((a) => !esFamiliar(a.grupo) && !esSinAntecedentes(a));

  return (
    <div className="space-y-5">
      <label
        className={cn(
          "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
          ninguno ? "border-ok/50 bg-ok/10 text-ok-texto" : "border-dashed text-muted-foreground hover:text-foreground",
        )}
      >
        <input type="checkbox" checked={ninguno} onChange={(e) => marcarNinguno(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        No refiere antecedentes de importancia
      </label>
      <div className={cn("space-y-2", ninguno && "opacity-50")}>
        <div className="text-sm font-medium">Personales</div>
        {opcionesPersonales.map((a) => (
          <Fila key={a.id} item={a} marcado={valor.find((x) => x.id === a.id)} onMarcar={(si) => marcar(a, si)} onObservacion={(v) => observar(a.id, v)}
            placeholder={/hospitaliza|ingreso hospitalario/i.test(a.nombre) ? "Fecha, motivo, tratamiento y evolución…" : "Desde cuándo, tratamiento…"} />
        ))}
        {otrosPersonales.map((a) => editarOtro(a, false))}
        <Button type="button" size="sm" variant="ghost" onClick={() => agregarOtro("personal")}><Plus /> Otro antecedente</Button>
        {sinPersonales && !ninguno && <p className="text-xs text-muted-foreground">Sin marcas: «No refiere antecedentes personales».</p>}
      </div>

      <div className={cn("rounded-lg border p-3", refiereFamiliares && "border-primary/40 bg-primary/5", ninguno && "opacity-50")}>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={refiereFamiliares}
            onChange={(e) => {
              setRefiereFamiliares(e.target.checked);
              if (e.target.checked) onChange(valor.filter((x) => !esSinAntecedentes(x)));
              else onChange(valor.filter((x) => !esFamiliar(x.grupo)));
            }}
            className="size-4 accent-[var(--primary)]"
          />
          Refiere antecedentes familiares
        </label>
        {!refiereFamiliares ? (
          <p className="mt-1 pl-6 text-xs text-muted-foreground">Sin marcar: «No refiere antecedentes familiares».</p>
        ) : (
          <div className="mt-3 space-y-2 pl-6">
            {familiares.map((a) => (
              <Fila key={a.id} item={a} marcado={valor.find((x) => x.id === a.id)} onMarcar={(si) => marcar(a, si)} onObservacion={(v) => observar(a.id, v)} placeholder="Parentesco: madre, padre, abuelo…" />
            ))}
            {otrosFamiliares.map((a) => editarOtro(a, true))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => agregarOtro("familiar")}
            >
              <Plus /> Otra enfermedad
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
