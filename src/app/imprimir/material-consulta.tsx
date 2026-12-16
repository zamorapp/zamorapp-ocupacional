import Link from "next/link";
import { rutaCierreFirma } from "@/lib/anexos-firma";
import type { MaterialInforme } from "@/lib/material-informe";
import type { originalesDeHistoria } from "@/lib/material-informe-servidor";

export function OriginalesClinicos({ originales, paraConstancia }: {
  originales: Awaited<ReturnType<typeof originalesDeHistoria>>; paraConstancia?: boolean;
}) {
  if (!originales) return <p role="status" className="mx-auto max-w-[216mm] bg-white p-3 text-sm print:hidden">No se pudo verificar el archivo privado. Revisa los originales en Conclusiones.</p>;
  if (!originales.length) return null;
  return <aside className="mx-auto mb-3 max-w-[216mm] space-y-2 rounded-xl border bg-white p-4 text-sm text-[#092442] print:hidden">
    <h2 className="font-semibold">Originales con firma del trabajador</h2>
    {paraConstancia
      ? <p>Revisa el PDF privado antes de imprimir. La constancia original puede contener diagnóstico. Si abres un conjunto clínico, selecciona solo las páginas de la constancia.</p>
      : <p>Esta vista genera una copia nueva. Para reimprimir la versión firmada, abre su PDF privado. Puede incluir otras hojas clínicas. Selecciona las páginas que correspondan al imprimirlo.</p>}
    {originales.map(e => <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer"
      className="block py-1 font-semibold text-teal-800 underline">
      {paraConstancia && (e.tipo === "atencion" ? "Constancia individual · " : "Conjunto clínico con informe · ")}
      {e.fecha.split("-").reverse().join("/")} · Revisión {e.revision} · {e.alcance} · Archivo del {new Intl.DateTimeFormat("es-VE", {
        dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas",
      }).format(new Date(e.creada))}
    </a>)}
  </aside>;
}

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
        Abrir original firmado · {e.alcance ?? "Informe médico"} · {new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Caracas" }).format(new Date(e.fecha))}
      </a>)}
    </>}
  </aside>;
}

export function AccionesTrasFirma({ id, tratamiento }: { id: string; tratamiento: boolean }) {
  return <aside className="mx-auto mb-4 max-w-[216mm] space-y-3 rounded-xl border border-teal-200 bg-white p-4 text-sm text-slate-800 print:hidden">
    <div>
      <h2 className="text-base font-semibold text-teal-900">Firma del trabajador en el informe médico</h2>
      <p>Revisen el informe, la historia de esta atención y la constancia de asistencia. Puedes ajustar las hojas y las fotos antes de firmar. Revisen cada hoja y el consentimiento. El trabajador puede usar tu celular o el suyo para firmar las copias elegidas.</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <Link href={rutaCierreFirma(id)} prefetch={false}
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
