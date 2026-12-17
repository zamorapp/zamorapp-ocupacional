"use client";

import { useState } from "react";
import { Check, ClipboardList, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_NOTA_DX, type AnteriorDx, type ReferenciaDx } from "@/lib/revaloracion";

const dia = (f: string) => f.split("-").reverse().join("/");

export function DiagnosticosRevaloracion({ referencia, anteriores, diagnosticos, confirmar, usar, quitar, ignorar, abrir, ocupado }: {
  referencia?: ReferenciaDx | null; anteriores: AnteriorDx[] | null; diagnosticos: { descripcion: string }[];
  confirmar: () => void; usar: (fuente: AnteriorDx) => void; quitar: () => void; ignorar: () => void;
  abrir?: () => void; ocupado: boolean;
}) {
  const [id, elegir] = useState("");
  const fuentes = anteriores?.filter(a => a.diagnosticos.length > 0) ?? [];
  const elegida = fuentes.find(a => a.id === id);
  const nombres = diagnosticos.map(x => x.descripcion.trim()).filter(Boolean);
  const actual = fuentes.find(a => a.id === referencia?.id);
  const desactualizada = !!referencia && !!anteriores && (!actual || actual.revision !== referencia.revision || actual.fecha !== referencia.fecha);
  return <section data-campo="revisar-dx" className="my-3 min-w-0 space-y-2 rounded-xl border border-primary/30 bg-card p-3 text-sm text-card-foreground">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-semibold"><ClipboardList className="size-5 shrink-0 text-primary" />
        {referencia ? "Control de la consulta del " + dia(referencia.fecha) : "Diagnósticos de la revaloración"}</h3>
      {referencia?.revisada && !desactualizada && <span className="flex items-center gap-1 text-xs font-semibold text-primary"><Check className="size-4" />Revisados</span>}
    </div>
    {referencia ? <>
      <p className="break-words">{nombres.join(" · ")}</p>
      {desactualizada ? <p role="alert">Cambió la consulta de origen o su fecha. Revisa los diagnósticos y desvincula la referencia antes de guardar.</p>
        : !referencia.revisada && <p className="text-muted-foreground">Confirma cuáles siguen vigentes. Puedes corregirlos, agregar otros o anotar su evolución.</p>}
      <div className="flex flex-wrap gap-2">
        {!referencia.revisada && !desactualizada && <Button type="button" disabled={ocupado || !nombres.length} onClick={confirmar} className="min-h-10 whitespace-normal">
          <Check />Confirmar diagnósticos</Button>}
        {abrir && <Button type="button" variant="outline" disabled={ocupado} onClick={abrir} className="min-h-10"><PencilLine />Editar</Button>}
        {!desactualizada && !referencia.revisada && <Button type="button" variant="ghost" disabled={ocupado} onClick={quitar} className="min-h-10">Quitar precarga</Button>}
        {desactualizada && <Button type="button" variant="outline" disabled={ocupado} onClick={ignorar} className="min-h-10">Conservar como manuales</Button>}
      </div>
    </> : <>
      <p className="text-muted-foreground">{!anteriores ? "No pudimos comprobar los antecedentes. Puedes registrar tus diagnósticos manualmente." :
        fuentes.length ? "Elige la atención que motivó este control o continúa con el registro manual." :
        "No hay diagnósticos previos disponibles para este control. Puedes escribirlos en Diagnóstico."}</p>
      {fuentes.length > 0 && <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Consulta de origen" className="h-11 min-w-0 max-w-full flex-1 basis-64 rounded-lg border bg-background px-2"
          value={id} disabled={ocupado} onChange={e => elegir(e.target.value)}>
          <option value="">Elegir consulta anterior</option>
          {fuentes.map(a => <option key={a.id} value={a.id}>{dia(a.fecha)} · {a.motivo || "Consulta"} · {a.diagnosticos[0].descripcion}</option>)}
        </select>
        <Button type="button" disabled={ocupado || !elegida} onClick={() => elegida && usar(elegida)}>Usar diagnósticos</Button>
      </div>}
      {elegida && <p className="break-words">{elegida.diagnosticos.map(x => x.descripcion).join(" · ")}</p>}
      <button type="button" className="min-h-10 px-2 font-medium text-primary underline" disabled={ocupado} onClick={ignorar}>Ignorar</button>
    </>}
  </section>;
}

export function NotaDiagnostico({ nota, cambiar, bloqueado = false }: {
  nota?: string; cambiar: (texto: string) => void; bloqueado?: boolean;
}) {
  const [abierta, abrir] = useState(false);
  if (bloqueado) return nota ? <p className="whitespace-pre-wrap break-words text-sm">{nota}</p> : null;
  return abierta || nota ? <label className="grid min-w-0 gap-1 text-xs font-semibold">
    Nota de evolución para este diagnóstico
    <textarea className="w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm font-normal" rows={2}
      value={nota ?? ""} maxLength={MAX_NOTA_DX} onChange={e => cambiar(e.target.value)}
      placeholder="Cambios observados durante esta consulta" />
  </label> : <button type="button" onClick={() => abrir(true)} className="min-h-9 text-sm font-semibold text-primary underline">Agregar nota de evolución</button>;
}
