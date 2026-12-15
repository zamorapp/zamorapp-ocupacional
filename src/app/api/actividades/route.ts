import { vigencia } from "@/lib/candados";
import { obtenerSesion } from "@/lib/sesion";

export async function GET() {
  return Response.json(vigencia(await obtenerSesion()), {
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}
