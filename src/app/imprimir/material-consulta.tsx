import Link from "next/link";
import type { MaterialInforme } from "@/lib/material-informe";

export function ConsentimientoConsulta({ url }: { url: string }) {
  return <div data-consentimiento="" className="mt-1 break-inside-avoid border-t border-doc-linea pt-1">
    {/* El bloque ya contiene el texto y la firma de ese acto, siempre juntos. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img data-archivo-clinico="consentimiento" src={url} alt="Consentimiento informado de la consulta con su propia firma" className="block h-auto w-full" />
  </div>;
}

export function AvisosInforme({ material }: { material: MaterialInforme }) {
  const { anteriores, incompleto, ejemplares } = material;
  if (!anteriores && !incompleto && !ejemplares.length) return null;
  return <aside className="mx-auto mb-3 max-w-[216mm] space-y-2 rounded-xl border bg-white p-3 text-sm text-[#092442] print:hidden">
    {incompleto && <p role="alert">No se pudo verificar el material de esta consulta. Revisa los archivos y vuelve a cargar antes de firmar o imprimir.</p>}
    {anteriores && <p>El consentimiento anterior se conserva en su PDF original en los archivos de la consulta.</p>}
    {ejemplares.length > 0 && <>
      <p>Esta vista genera una copia nueva. Para imprimir con la firma del trabajador, abre el PDF que firmó.</p>
      {ejemplares.map(e => <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer" className="block font-semibold text-teal-800 underline">
        Abrir informe firmado · {new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Caracas" }).format(new Date(e.fecha))}
      </a>)}
    </>}
  </aside>;
}

export function AccionesTrasFirma({ id, tratamiento }: { id: string; tratamiento: boolean }) {
  return <aside className="mx-auto mb-4 max-w-[216mm] space-y-3 rounded-xl border border-teal-200 bg-white p-4 text-sm text-slate-800 print:hidden">
    <div>
      <h2 className="text-base font-semibold text-teal-900">Firma del trabajador en el informe médico</h2>
      <p>Abre el informe y elige los documentos y fotos de esta consulta. Revisen cada hoja y el consentimiento. El trabajador puede usar tu celular o el suyo para firmar las copias elegidas.</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <Link href={`/imprimir/informe/${id}?clinica=1&firmar=atencion`} prefetch={false}
        className="inline-flex min-h-11 items-center rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900">
        Abrir informe para firma
      </Link>
      {tratamiento && <Link href={`/imprimir/recipe/${id}`} prefetch={false}
        className="inline-flex min-h-11 items-center rounded-lg border border-teal-800 px-4 py-2 font-semibold text-teal-900 hover:bg-teal-50">
        Revisar y enviar tratamiento
      </Link>}
    </div>
  </aside>;
}
