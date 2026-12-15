import { type Cambios, lista, texto } from "@/lib/cambios-hoja";
import type { TemaBienestar } from "@/lib/bienestar";
import { EscenaPostura } from "./escena-postura";
import { ListaEditable, TextoEditable } from "./lista-editable";
import { ReferenciasBienestar } from "./referencias-bienestar";

export function FichaPostura({ t, cambios }: { t: TemaBienestar; cambios?: Cambios }) {
  const k = (id: string | number) => t.clave + "-" + id;
  const avisos = lista(cambios, k(3), t.grupos[3].items);
  return <section data-prueba={"tema-" + t.clave} className="mb-3 break-inside-avoid rounded-xl border border-doc-linea bg-white p-3 text-[#123656]">
    <div className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#00675f]">
      <span className="h-1 w-6 rounded bg-[#e75e1b]" /> {t.boton.replace("Higiene postural · ", "")} · 3 ajustes para su jornada
    </div>
    <h2 className="mb-1 text-[18px] font-extrabold leading-tight">{t.titulo}</h2>
    <ListaEditable id={k("porque")} items={lista(cambios, k("porque"), t.porque ?? [])} className="text-[13px] leading-snug" />
    <div className="my-2 grid grid-cols-1 items-center gap-3 sm:grid-cols-[40%_1fr] print:grid-cols-[40%_1fr]">
      <div className="flex justify-center"><EscenaPostura clave={t.clave} /></div>
      <div className="divide-y divide-doc-linea">
        {t.grupos.slice(0, 3).map((g, i) => (
          <div key={i} className="flex break-inside-avoid gap-2 py-1.5">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#123656] text-[12px] font-bold text-white">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[13px] font-extrabold">{g.titulo}</h3>
              <ListaEditable id={k(i)} items={lista(cambios, k(i), g.items)} className="text-[12.5px] leading-snug" />
            </div>
          </div>
        ))}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 print:grid-cols-2">
      <div className="break-inside-avoid rounded-lg border-l-4 border-[#007970] bg-[#edf7f5] px-3 py-2">
        <h3 className="mb-1 text-[12px] font-extrabold text-[#00675f]">Póngalo en práctica hoy</h3>
        <TextoEditable id={k("nota")} bloque valor={texto(cambios, k("nota"), t.nota ?? "")} className="text-[12px] leading-snug" />
      </div>
      <div className="break-inside-avoid rounded-lg border-l-4 border-[#c65216] bg-[#fff5ea] px-3 py-2">
        <h3 className="mb-1 text-[12px] font-extrabold text-[#933804]">{t.grupos[3].titulo}</h3>
        <ListaEditable id={k(3)} items={avisos} fija className="text-[12px] leading-snug" />
        {!avisos.length && <p role="alert" className="text-sm print:hidden">Faltan las señales de alarma.</p>}
      </div>
    </div>
    <ReferenciasBienestar clave={t.clave} fuente={t.fuente} />
  </section>;
}
