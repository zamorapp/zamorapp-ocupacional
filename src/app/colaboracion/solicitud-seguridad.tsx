"use client";

import { useState } from "react";
import { TIPOS_SOLICITUD_SEGURIDAD } from "@/lib/colaboracion";
import { maximoDetalleSeguridad, PREVACACIONAL_SEGURIDAD } from "@/lib/colaboracion-vacaciones";
import { diasHastaEvaluacion, fechaDeEvaluacion, TOPE_EVALUACION } from "@/lib/proxima-evaluacion";

const tipos = [TIPOS_SOLICITUD_SEGURIDAD[0], PREVACACIONAL_SEGURIDAD, ...TIPOS_SOLICITUD_SEGURIDAD.slice(1)];

export function CamposSolicitudSeguridad({ hoy, campo }: { hoy: string; campo: string }) {
  const [pre, setPre] = useState("");
  const [post, setPost] = useState("");
  const [tipo, setTipo] = useState<string>(tipos[0]);
  const prevacacional = tipo === PREVACACIONAL_SEGURIDAD;
  const invalida = !!post && !diasHastaEvaluacion(pre, post);
  return (
    <>
      <label className="block space-y-1">
        <span>Tipo de solicitud</span>
        <select name="tipo" className={campo} value={tipo}
          onChange={e => { setTipo(e.target.value); setPre(""); setPost(""); }}>
          {tipos.map(t => <option key={t}>{t}</option>)}
        </select>
      </label>
      {prevacacional && (
        <fieldset className="grid min-w-0 grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2">
          <legend className="px-1 text-sm font-medium">Fechas propuestas</legend>
          <label className="min-w-0 space-y-1">
            <span>Evaluación prevacacional</span>
            <input type="date" className={campo} name="fecha_prevacacional" required
              value={pre} min={fechaDeEvaluacion(hoy, "1")} max={TOPE_EVALUACION}
              onChange={e => setPre(e.target.value)} />
          </label>
          <label className="min-w-0 space-y-1">
            <span>Postvacacional (opcional)</span>
            <input type="date" className={campo} name="fecha_postvacacional"
              value={post} min={fechaDeEvaluacion(pre || hoy, "1")} max={TOPE_EVALUACION}
              aria-invalid={invalida} onChange={e => setPost(e.target.value)} />
          </label>
          {invalida && <p role="alert" className="text-sm text-destructive sm:col-span-2">Elige un día posterior a la evaluación prevacacional.</p>}
          <p className="text-sm text-muted-foreground sm:col-span-2">El servicio médico recibirá las fechas para revisarlas. La solicitud no reserva citas.</p>
        </fieldset>
      )}
      <label className="block space-y-1">
        <span>Detalle de la solicitud</span>
        <textarea className={campo} name="detalle" minLength={3} maxLength={maximoDetalleSeguridad(prevacacional)}
          required rows={5} aria-describedby="detalle-seguridad" />
      </label>
      <p id="detalle-seguridad" className="text-sm text-muted-foreground">Indica a quién o a qué período se refiere. Evita incluir diagnósticos o resultados clínicos.</p>
    </>
  );
}
