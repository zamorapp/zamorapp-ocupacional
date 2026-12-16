"use client";

import { MAX_NOTA_EXAMEN } from "@/lib/consentimiento-informe";

type EditorProps = {
  nota: string; activo: boolean; activar: (valor: boolean) => void; editar: (nota: string) => void;
};

export function EditorConsentimiento({ nota, activo, activar, editar }: EditorProps) {
  return <div className="mx-auto mb-3 max-w-[216mm] rounded-xl border bg-white p-4 text-sm text-[#092442] print:hidden [color-scheme:light]">
    <label className="flex cursor-pointer items-center gap-2 font-bold">
      <input type="checkbox" className="size-5 shrink-0 accent-teal-700" checked={activo} onChange={e => activar(e.target.checked)} />
      Incluir el consentimiento informado al pie de las hojas clínicas
    </label>
    {activo && <>
      <p className="mt-2">Inclúyelo solo si la persona autorizó el examen antes de realizarlo y confirma que el texto coincide con lo explicado. Revisen el texto bajo las firmas.</p>
      <label className="mt-3 block font-semibold">Precisiones sobre la exploración (opcional)
        <textarea rows={2} maxLength={MAX_NOTA_EXAMEN} value={nota} data-nota-examen=""
          className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2 font-normal"
          onChange={e => editar(e.target.value.replace(/[\r\n\t]+/g, " "))} />
      </label>
    </>}
  </div>;
}

export function ConsentimientoAlPie({ campos, historia }: { campos: string[]; historia?: boolean }) {
  return <section data-consentimiento="" data-integrado={historia ? undefined : ""} className="mt-1 break-inside-avoid border-t border-doc-linea pt-1 text-[8.5pt] leading-tight [overflow-wrap:anywhere]">
    <h3 className="mb-0.5 text-[10px] font-extrabold uppercase tracking-wide text-doc-acento">Consentimiento informado</h3>
    <p>{campos.map((texto, i) => <span key={i}><span data-apartado={historia ? undefined : ""}>{texto}</span>{" "}</span>)}</p>
    <p className="mt-0.5 font-semibold">Confirmo que, antes del examen, pude preguntar, entendí la explicación y autoricé libremente la exploración descrita. Firmo esta confirmación al cierre de la consulta.</p>
  </section>;
}
