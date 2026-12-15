import { admiteActividad } from "@/lib/candados";
import type { Metadata } from "next";
import Link from "next/link";
import { empresaActivaId } from "@/lib/empresa-activa";
import { listarEmpresas } from "@/lib/empresas";
import { cargosPorEmpresa } from "@/lib/puestos";
import { listarTiposPaciente, listarTrabajadores } from "@/lib/pacientes-datos";
import { obtenerSesion } from "@/lib/sesion";
import { empresaSoloLectura } from "@/lib/sesion-roles";
import { ListaPacientes } from "./lista-pacientes";
import { NuevoPaciente } from "./nuevo-paciente";
import { DepurarTrabajadores } from "./depurar-trabajadores";

export const metadata: Metadata = { title: "Pacientes" };

export default async function Pacientes({ searchParams }: { searchParams: Promise<{ q?: string | string[]; nuevo?: string; empresa?: string; nomina?: string; nombres?: string; apellidos?: string; cargo?: string }> }) {
  const { q, nuevo, empresa: empresaPedida, nomina: solicitada, nombres, apellidos, cargo } = await searchParams;
  const busquedaInicial = (Array.isArray(q) ? q[0] : q) ?? "";
  const sinGestion = !(await obtenerSesion()).titularAdministrativo;
  const nomina = sinGestion ? undefined : solicitada;
  const [sesion, trabajadores, empresas, tipos, activa, cargos] = await Promise.all([
    obtenerSesion(),
    listarTrabajadores(nomina),
    listarEmpresas(Boolean(nomina)),
    listarTiposPaciente(),
    empresaActivaId(),
    cargosPorEmpresa(),
  ]);
  const empresaNomina = empresas.find(e => e.id === nomina);
  return (
    <>
    {empresaNomina && <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-center gap-3 text-sm">
      <Link href={`/empresas/${empresaNomina.id}`} className="text-primary hover:underline">Volver a {empresaNomina.razonSocial}</Link>
      <Link href="/pacientes" className="text-muted-foreground hover:underline">Ver listado general</Link>
    </div>}
    <ListaPacientes
      key={busquedaInicial}
      trabajadores={trabajadores}
      busquedaInicial={busquedaInicial}
      clinico={sesion.clinico && sesion.rol !== "enfermeria"}
      enfermeria={sesion.rol === "enfermeria" ? sesion.estadoActividades?.habilitadas ?? [] : undefined}
      depurar={!sinGestion && !sesion.demo && (sesion.clinico || sesion.rol === "administrador") ? <DepurarTrabajadores empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }))} empresaInicial={empresas.find((e) => e.id === activa)?.id ?? ""} /> : null}
      importar={!sinGestion && !empresaSoloLectura(sesion.rol)}
      nuevo={empresaSoloLectura(sesion.rol) || (sesion.rol === "gerente_empresa" && !admiteActividad(sesion, "citas")) || (sesion.rol === "enfermeria" && !admiteActividad(sesion, "registro")) ? null : (
        <NuevoPaciente
          sinHistoria={sesion.rol === "enfermeria" && !sesion.clinico}
          habilitado={!sesion.demo && empresas.length > 0}
          empresas={empresas.filter(e => e.activa).map(e => ({ id: e.id, nombre: e.razonSocial, proyectos: sesion.rol === "administrador" && e.gestionaProyectos, sucursales: sesion.rol === "administrador" && e.gestionaSucursales }))}
          empresaInicial={empresas.find((e) => e.activa && e.id === (nomina ?? empresaPedida))?.id ?? empresas.find((e) => e.activa && e.id === activa)?.id ?? empresas.find(e => e.activa)?.id ?? ""}
          tipos={tipos}
          cargos={cargos}
          // ?nuevo=1: llega abierto con los datos que mandó RR. HH. (depuración de nómina)
          inicial={nuevo === "1" ? { nombres: nombres?.slice(0, 80), apellidos: apellidos?.slice(0, 80), cargo: cargo?.slice(0, 80) } : null}
        />
      )}
    />
    </>
  );
}
