import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Confirmador } from "@/components/app/confirmar";
import { RegistroSW } from "@/components/app/registro-sw";
import { AvisoVersionNueva } from "@/components/app/actualizar-app";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NOMBRE } from "@/lib/config";
import { SCRIPT_TEMA } from "@/lib/tema";
import { HoraEscritorio } from "@/components/app/hora-escritorio";
import { desfaseParaLaVentana } from "@/lib/hora-escritorio";
import { TemaDelEquipo } from "@/components/app/selector-tema";
import "./globals.css";
import "./identidad.css";

// Fuente dentro del repo: la compilación y el escritorio sin internet no dependen de Google Fonts
const inter = localFont({ variable: "--font-inter", src: "../fuentes/inter.woff2", weight: "100 900", display: "swap" });

const figtree = localFont({
  variable: "--font-figtree",
  display: "swap",
  src: [
    { path: "../fuentes/Figtree-Medium.ttf", weight: "400 550" },
    { path: "../fuentes/Figtree-Bold.ttf", weight: "600 730" },
    { path: "../fuentes/Figtree-ExtraBold.ttf", weight: "750 900" },
  ],
});

export const metadata: Metadata = {
  title: { default: APP_NOMBRE, template: `%s · ${APP_NOMBRE}` },
  description: "Salud ocupacional multiempresa: pacientes, consultas, aptitud y cumplimiento LOPCYMAT.",
  applicationName: APP_NOMBRE,
  appleWebApp: { capable: true, title: APP_NOMBRE, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#092442",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const desfase = await desfaseParaLaVentana(); // solo en el escritorio (null en la web)
  return (
    <html lang="es-VE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        {desfase !== null ? <script dangerouslySetInnerHTML={{ __html: `globalThis.__zamorappDesfase=${Math.round(desfase)};` }} /> : null}
      </head>
      <body className={`${inter.variable} ${figtree.variable} antialiased`}>
        {/* Guarda el aviso de instalación aunque llegue antes de que cargue React (lo usa InstalarApp). */}
        <script dangerouslySetInnerHTML={{ __html: "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__eventoInstalar=e});" }} />
        {/* En Windows la apertura ya se mostró mientras se iniciaba la base local. */}
        {process.env.NEXT_PUBLIC_ESCRITORIO !== "1" && <><div id="za-pulso" /><script async src="/pulso-vital.js" /></>}
        <TemaDelEquipo />
        <TooltipProvider>{children}</TooltipProvider>
        <Confirmador />
        <RegistroSW />
        <AvisoVersionNueva />
        {desfase !== null ? <HoraEscritorio /> : null}
        {/* Speed Insights (gratis en Vercel): tiempos reales de cada pantalla desde el navegador de Cesar. Solo en la web publicada. */}
        {process.env.VERCEL ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}
