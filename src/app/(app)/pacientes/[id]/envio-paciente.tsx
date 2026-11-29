"use client";

import { useState, type ComponentProps } from "react";
import { EnlacePaciente } from "../../atencion/enlace-paciente";
import { EnviarTrabajador } from "../../../imprimir/enviar-trabajador";
import type { ConsultaParaEnvio } from "../../../imprimir/trabajador-acciones";

type Preparacion = Omit<ComponentProps<typeof EnlacePaciente>, "apertura">;

export function EnvioPaciente({ consultas, consultarHistorial, servicio, preparacion }: {
  consultas: ConsultaParaEnvio[];
  consultarHistorial?: string;
  servicio: string;
  preparacion?: Preparacion;
}) {
  const [preparando, setPreparando] = useState(false);
  return (
    <>
      <EnviarTrabajador consultas={consultas} consultarHistorial={consultarHistorial} servicio={servicio} onPreparar={preparacion ? () => setPreparando(true) : undefined} />
      {preparacion && <EnlacePaciente {...preparacion} apertura={{ abierta: preparando, cambiar: setPreparando }} />}
    </>
  );
}
