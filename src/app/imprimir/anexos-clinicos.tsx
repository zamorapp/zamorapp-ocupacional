import type { DatosDocumento } from "@/lib/documentos";
import { HISTORIA_CONSULTA, type TipoAnexoFirma } from "@/lib/anexos-firma";
import { Informe } from "./documentos";
import { TIPOS } from "./tipos";

export function describirAnexo(tipo: TipoAnexoFirma) {
  return { tipo, titulo: tipo === HISTORIA_CONSULTA ? "Historia clínica de esta atención" : TIPOS[tipo].titulo };
}

// La historia firmable es la entrada de esta consulta. No incluye atenciones
// anteriores y no permite convertirlas en copias firmadas por este acto.
export function AnexoClinico({ d, tipo, proxima, consentimiento }: {
  d: DatosDocumento;
  tipo: TipoAnexoFirma;
  proxima?: { tipo: string; fecha: string } | null;
  consentimiento?: string;
}) {
  const copia = { ...d, copia: false };
  if (tipo === HISTORIA_CONSULTA) {
    return <Informe d={copia} firmaConjunto historiaConsulta consentimientoHistoria={consentimiento} proxima={proxima} />;
  }
  if (tipo === "informe-trabajador") return <Informe d={copia} firmaConjunto variante="trabajador" proxima={proxima} />;
  const Anexo = TIPOS[tipo].Componente;
  return <Anexo d={copia} firmaConjunto />;
}
