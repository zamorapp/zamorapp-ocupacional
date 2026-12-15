import { vigencia } from "@/lib/candados";
import { VigilarCandados } from "@/components/app/vigilar-candados";
import { rutaPermitidaPorRol } from "@/lib/acceso-enfermeria";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion";
import localFont from "next/font/local";
import { AjusteHojas } from "./ajuste-hojas";

// Fuentes dentro del repo (sin Google Fonts al compilar). Tipografía propia de los documentos impresos: Public Sans (texto) e IBM Plex Mono (folios, fechas y cifras)
const publicSans = localFont({ variable: "--font-public-sans", src: "../../fuentes/public-sans.woff2", weight: "100 900" });
const plexMono = localFont({
  variable: "--font-plex-mono",
  src: [
    { path: "../../fuentes/ibm-plex-mono-400.woff2", weight: "400" },
    { path: "../../fuentes/ibm-plex-mono-500.woff2", weight: "500" },
  ],
});

export default async function LayoutImprimir({ children }: { children: React.ReactNode }) {
  const ruta = (await headers()).get("x-ruta") ?? "";
  const sesion = await obtenerSesion();
  const { demo, rol, titularAdministrativo } = sesion;
  const ensayo = demo && process.env.ZAMORAPP_PRUEBA_IMPRESION === "1" && /^\/imprimir\/prueba\/[a-z-]+$/.test(ruta);
  if (!ensayo && !rutaPermitidaPorRol(rol, ruta, titularAdministrativo, sesion.estadoActividades?.habilitadas ?? [])) notFound();
  // tema-claro: las hojas son papel blanco; sus controles (Nº, fechas, casillas) se leen igual en tema oscuro
  return <div className={`tema-claro bg-background text-foreground ${publicSans.variable} ${plexMono.variable}`}><VigilarCandados inicial={vigencia(sesion)} />{children}<AjusteHojas /></div>;
}
