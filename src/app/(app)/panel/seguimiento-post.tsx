import { hoyCaracas } from "@/lib/fecha";
import { seguimientosPost } from "@/lib/postvacacional-servidor";
import { AlertasPost } from "./postvacacionales";

export async function SeguimientoPost({ trabajador }: { trabajador?: string }) {
  try {
    const avisos = await seguimientosPost(trabajador);
    return avisos.length ? <AlertasPost avisos={avisos} hoy={hoyCaracas()} enFicha={!!trabajador} /> : null;
  } catch {
    return <p role="status" className="text-sm text-aviso-texto">No se pudieron actualizar las alertas postvacacionales. Vuelve a cargar la página.</p>;
  }
}
