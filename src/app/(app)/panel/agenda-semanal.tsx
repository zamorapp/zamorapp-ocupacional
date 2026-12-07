import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { agendaInicio } from "@/lib/panel";
import { hoyCaracas, sumarDias } from "@/lib/fecha";
import { fechaLarga } from "@/lib/mensajes";
import { hora12, textoPropuesta } from "@/lib/propuesta";
import { cn } from "@/lib/utils";

const fechaUTC = (fecha: string) => new Date(fecha + "T12:00:00Z");
const lunes = (fecha: string) => sumarDias(fecha, -((fechaUTC(fecha).getUTCDay() + 6) % 7));
const corta = new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", timeZone: "UTC" });
const dia = new Intl.DateTimeFormat("es-VE", { weekday: "short", day: "numeric", timeZone: "UTC" });
const abreDia = (fecha: string) => "/atencion?dia=" + fecha;

export async function AgendaSemanal({ semana }: { semana?: string }) {
  const hoy = hoyCaracas();
  let inicio = lunes(hoy);
  if (typeof semana === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(semana)
    && Number.isFinite(fechaUTC(semana).getTime()) && sumarDias(semana, 0) === semana) {
    inicio = lunes(semana);
  }
  const fin = sumarDias(inicio, 6);
  const agenda = await agendaInicio(inicio, fin);
  const dias = Array.from({ length: 7 }, (_, i) => {
    const fecha = sumarDias(inicio, i);
    return { fecha, citas: agenda.filter((c) => c.fecha === fecha) };
  });
  const otraSemana = (cambio: number) => "/panel?semana=" + sumarDias(inicio, cambio) + "#agenda-semanal";

  return <Card id="agenda-semanal" className="scroll-mt-24">
    <CardHeader className="gap-3">
      <CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="size-5 text-primary" /> Agenda semanal</CardTitle>
      <nav aria-label="Semanas de la agenda" className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" asChild><Link href={otraSemana(-7)} aria-label="Semana anterior"><ChevronLeft /></Link></Button>
        <span className="text-sm font-medium">{corta.format(fechaUTC(inicio))} al {corta.format(fechaUTC(fin))}</span>
        <Button variant="outline" size="icon" asChild><Link href={otraSemana(7)} aria-label="Semana siguiente"><ChevronRight /></Link></Button>
        {inicio !== lunes(hoy) && <Link href="/panel#agenda-semanal" className="text-sm font-medium text-primary hover:underline">Esta semana</Link>}
      </nav>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-primary">
        <Link href="/atencion" className="hover:underline">Cola de hoy</Link>
        <Link href="/atencion/por-confirmar" className="hover:underline">Citas por confirmar</Link>
      </div>
    </CardHeader>
    <CardContent className="px-0">
      <nav className="flex flex-wrap gap-1.5 px-5 pb-3" aria-label="Abrir un día de atención">
        {dias.map(({ fecha, citas }) => (
          <Link key={fecha} href={abreDia(fecha)} aria-label={fechaLarga(fecha) + ", " + citas.length + " citas"}
            aria-current={fecha === hoy ? "date" : undefined}
            className={cn("rounded-md border px-2.5 py-2 text-xs capitalize hover:border-primary", fecha === hoy && "border-primary bg-primary/10")}>
            {dia.format(fechaUTC(fecha))} <strong>· {citas.length}</strong>
          </Link>
        ))}
      </nav>
      {!agenda.length && <p className="px-5 py-5 text-sm text-muted-foreground">Sin citas ni solicitudes para esta semana.</p>}
      {dias.filter(({ citas }) => citas.length).map(({ fecha, citas }) => (
        <section key={fecha} className="border-t">
          <h3 className="bg-muted/40 px-5 py-2 text-sm font-semibold capitalize">
            <Link href={abreDia(fecha)} className="hover:underline">{fechaLarga(fecha)}{fecha === hoy && " · Hoy"}</Link>
          </h3>
          <ul className="divide-y">
            {citas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-5 py-3 text-sm">
                <span className="min-w-20 text-xs tabular-nums text-muted-foreground">{c.hora ? hora12(c.hora) : "Sin hora"}</span>
                <div className="min-w-36 flex-1">
                  <span className="font-medium">{c.paciente}</span>
                  <p className="text-xs text-muted-foreground">{c.motivo} · {c.empresa}</p>
                  {c.propuesta && <p className="mt-1 text-xs text-muted-foreground">{textoPropuesta(c.propuesta)}</p>}
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", c.estado === "Confirmada" ? "bg-ok/15 text-ok-texto" :
                  ["Por confirmar", "Horario propuesto"].includes(c.estado) ? "bg-aviso/20 text-aviso-texto" : "bg-muted text-muted-foreground")}>{c.estado}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </CardContent>
  </Card>;
}
