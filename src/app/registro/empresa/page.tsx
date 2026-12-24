import { Solicitud } from "./solicitud";

export const metadata = { title: "Solicitud de evaluación", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default function Page() {
  return <main className="mx-auto max-w-xl px-5 py-10">
    <p className="text-sm font-semibold text-primary">ZamorApp · Salud ocupacional</p>
    <Solicitud />
  </main>;
}
