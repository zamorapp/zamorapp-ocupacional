"use client";

import { camposConsentimiento, LIMITE_CONSENTIMIENTO } from "@/lib/consentimiento-informe";

type EditorProps = {
  campos: string[]; activo: boolean; activar: (valor: boolean) => void; editar: (campos: string[]) => void;
};

export function EditorConsentimiento({ campos, activo, activar, editar }: EditorProps) {
  return <div className="mx-auto mb-3 max-w-[216mm] rounded-xl border bg-white p-4 text-sm text-[#092442] [color-scheme:light]">
    <label className="flex cursor-pointer items-center gap-2 font-bold">
      <input type="checkbox" className="size-5 shrink-0 accent-teal-700" checked={activo} onChange={e => activar(e.target.checked)} />
      Incluir el consentimiento al pie del informe
    </label>
    {activo && <>
      <p className="mt-2">Registra lo explicado. Esta confirmación al cierre no sustituye la autorización previa al examen. Si no se dio, desmarca la opción. Revisen todas las hojas antes de firmar.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {camposConsentimiento.map((titulo, i) => <label key={titulo} className="flex flex-col justify-between gap-1 text-xs font-semibold">
          {titulo}
          <textarea rows={2} required minLength={4} maxLength={LIMITE_CONSENTIMIENTO} value={campos[i]}
            className="w-full rounded-md border bg-white p-2 text-sm font-normal"
            onChange={e => editar(campos.map((t, j) => i === j ? e.target.value.replace(/[\r\n\t]+/g, " ") : t))} />
        </label>)}
      </div>
    </>}
  </div>;
}

export function ConsentimientoAlPie({ campos }: { campos: string[] }) {
  return <section data-consentimiento="" data-integrado="" className="mt-1 break-inside-avoid border-t border-doc-linea pt-1 text-[8.5pt] leading-tight [overflow-wrap:anywhere]">
    <h3 className="mb-0.5 text-[10px] font-extrabold uppercase tracking-wide text-doc-acento">Consentimiento informado</h3>
    {camposConsentimiento.map((titulo, i) => <p key={titulo}><b>{titulo}. </b><span data-apartado="">{campos[i]}</span></p>)}
    <p className="mt-1">Confirmo que autoricé al profesional a examinarme para evaluar mi salud dentro del alcance explicado. Pude preguntar y entendí las respuestas. Leí el informe y este consentimiento. Firmo voluntariamente esta versión y puedo retirar mi consentimiento. Esto no autoriza otros procedimientos ni el envío de mis datos clínicos a la empresa.</p>
  </section>;
}
