import { FUENTES_BIENESTAR } from "@/lib/fuentes-bienestar";

export function ReferenciasBienestar({ clave, fuente }: { clave: string; fuente: string }) {
  const fuentes = FUENTES_BIENESTAR[clave] ?? [];
  return <div className="mt-1.5 break-inside-avoid border-t border-doc-linea pt-1 text-[10px] leading-snug text-doc-tenue print:text-[7.5pt]">
    <span className="mr-1.5 font-bold text-doc-acento">Referencias del texto base</span>
    {fuentes.length === 0 ? fuente : fuentes.map((f, i) => <span key={f.url}>
      {i > 0 && " · "}
      <a href={f.url} target="_blank" rel="noreferrer" title={f.aporte} className="underline decoration-dotted underline-offset-2">
        {f.entidad}, {f.titulo}
      </a>
    </span>)}
  </div>;
}
