"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Loader2, Pencil, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AlertaClinica } from "@/lib/alertas-tipos";
import { fechaConDia, leerEvaluacion, tituloAlerta } from "@/lib/proxima-evaluacion";
import { CorregirAlerta } from "../../atencion/[id]/alertas";
import { TEXTO_SALA } from "@/lib/telemedicina-tipos";
import { abrirControl } from "../../atencion/telemedicina-acciones";

const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

// Alertas pendientes en la ficha del paciente: se corrigen (texto y fecha) o el médico las descarta sin abrir una consulta
export function AlertasPaciente({ alertas, puedeDescartar }: { alertas: AlertaClinica[]; puedeDescartar: boolean }) {
  const router = useRouter();
  const [corrigiendo, setCorrigiendo] = useState<AlertaClinica | null>(null);
  const [abriendo, iniciar] = useTransition();
  const [error, setError] = useState("");
  const pendientes = alertas.filter((a) => a.estado === "pendiente");
  if (!pendientes.length) return null;
  return (
    <section aria-label="Alertas para la próxima evaluación" className="space-y-1.5 rounded-lg border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm">
      {pendientes.map((a) => (
        <div key={a.id} className="flex items-start gap-2">
          <BellRing className="mt-0.5 size-4 shrink-0 text-aviso-texto" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium text-aviso-texto">Para la próxima evaluación · nota del {fechaCorta(a.creadaEl)}{a.autor && ` · ${a.autor}`}:</span>{" "}
            {a.revisarAntes && leerEvaluacion(a.texto, a.revisarAntes)
              ? <strong>{tituloAlerta(a.texto)} · {fechaConDia(a.revisarAntes)}</strong>
              : <>{[a.texto, a.paraclinicos.length ? `pedir ${a.paraclinicos.map((x) => x.nombre).join(", ")}` : ""].filter(Boolean).join(" · ")}
                  {a.revisarAntes && <span className="text-muted-foreground"> · antes del {fechaCorta(a.revisarAntes)}</span>}</>}
          </p>
          {/* Sala de espera de telemedicina: el paciente volvió → control enlazado a la consulta a distancia */}
          {a.texto === TEXTO_SALA && a.consultaId && puedeDescartar && (
            <Button type="button" size="sm" className="h-7 shrink-0 max-sm:h-11" disabled={abriendo}
              onClick={() => iniciar(async () => { const r = await abrirControl(a.consultaId!); if (r && !r.ok) setError(r.mensaje); })}>
              {abriendo ? <Loader2 className="animate-spin" /> : <Phone />} Abrir control
            </Button>
          )}
          {(puedeDescartar || !leerEvaluacion(a.texto, a.revisarAntes)) && <Button type="button" size="sm" variant="ghost" aria-label="Corregir alerta" className="h-7 w-7 shrink-0 px-0 text-aviso-texto hover:bg-aviso/20 hover:text-aviso-texto sm:w-auto sm:px-2.5" onClick={() => setCorrigiendo(a)}>
            <Pencil /><span className="hidden sm:inline">Corregir</span>
          </Button>}
        </div>
      ))}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {corrigiendo && (
        <CorregirAlerta alerta={corrigiendo} onCerrar={() => setCorrigiendo(null)} puedeDescartar={puedeDescartar}
          onGuardada={() => router.refresh()} />
      )}
    </section>
  );
}
