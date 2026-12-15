// La PC solo conserva la necesidad de consultar la nube, nunca un permiso ni un vencimiento.
// Incluso sin cambios previos, desconectada no puede enterarse del primer bloqueo remoto.
const ROLES = new Set(["enfermeria", "gerente_empresa", "supervisor", "delegado_prevencion", "auditor"]);

export const conActividades = (u) => Boolean(u?.controlActividades || ROLES.has(u?.rol));

export const AVISO_ACTIVIDADES = "Conéctate a internet para verificar los permisos de esta actividad.";

// Un JWT ya emitido o una URL de esta PC no sirven tras cerrar esa ventana,
// aunque la misma cuenta siga abierta en otra o vuelva a iniciar sesión.
export function sesionVigente(estado, nube, uid, sid) {
  const u = estado.d.usuarios[uid];
  return Boolean(sid && u && !u.bloqueado && !u.requiereNube && Object.values(estado.d.refrescos).some(
    (s) => s.sid === sid && s.uid === uid && s.vence >= nube.reloj.ahora()));
}

export async function miembrosActivos(estado, nube, uid) {
  const u = estado.d.usuarios[uid];
  const filas = await nube.leer(uid, `miembros?usuario_id=eq.${uid}&activo=is.true&select=rol,org_id`);
  // Una cuenta puede tener varias organizaciones. Basta un miembro sujeto a control,
  // aunque otra organización aparezca primero o el rol guardado en la PC sea diferente.
  const control = filas.some((m) => ROLES.has(m.rol));
  if (u && u === estado.d.usuarios[uid] && u.controlActividades !== control) {
    u.controlActividades = control;
    estado.guardar();
  }
  return filas;
}
