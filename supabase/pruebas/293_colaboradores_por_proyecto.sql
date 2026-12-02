begin;
set local request.jwt.claims='{"aal":"aal2"}';
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';

insert into auth.users (id, email, email_confirmed_at) values
  ('29300000-0000-0000-0000-000000000001','medico-a@example.invalid',now()),
  ('29300000-0000-0000-0000-000000000002','medico-b@example.invalid',now()),
  ('29300000-0000-0000-0000-000000000003','seguridad-a@example.invalid',now()),
  ('29300000-0000-0000-0000-000000000004','seguridad-sede@example.invalid',now()),
  ('29300000-0000-0000-0000-000000000005','rrhh-b@example.invalid',now());
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000a3';
insert into public.miembros(org_id,usuario_id,rol,empresas_permitidas) values
  ('10000000-0000-0000-0000-000000000001','29300000-0000-0000-0000-000000000005','gerente_empresa','{20000000-0000-0000-0000-00000000000b}');
insert into public.sedes(id,org_id,empresa_id,nombre) values
  ('29300000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Planta ficticia');
update public.empresas set gestiona_proyectos = true where id='20000000-0000-0000-0000-00000000000a';
insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde) values
  ('29300000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-NORTE','Norte ficticio','2026-01-01'),
  ('29300000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-SUR','Sur ficticio','2026-01-01');
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos,estado) values
  ('29300000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','V-990002931','Paciente','Norte','activo'),
  ('29300000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','V-990002932','Paciente','Sur','activo'),
  ('29300000-0000-0000-0000-000000000023','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','V-990002933','Paciente','General','activo');
insert into public.asignaciones_empresa(org_id,empresa_id,trabajador_id,proyecto_id,desde) values
  ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','29300000-0000-0000-0000-000000000021','29300000-0000-0000-0000-000000000011','2026-01-01'),
  ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','29300000-0000-0000-0000-000000000022','29300000-0000-0000-0000-000000000012','2026-01-01');
set local role authenticated;
select public.asignar_colaborador('medico-a@example.invalid','20000000-0000-0000-0000-00000000000a','29300000-0000-0000-0000-000000000011','medico') as norte \gset
select public.asignar_colaborador('medico-b@example.invalid','20000000-0000-0000-0000-00000000000a','29300000-0000-0000-0000-000000000012','medico') as sur \gset
select public.asignar_colaborador('seguridad-a@example.invalid','20000000-0000-0000-0000-00000000000a','29300000-0000-0000-0000-000000000011','seguridad') as seguridad \gset
select public.asignar_colaborador('seguridad-sede@example.invalid','20000000-0000-0000-0000-00000000000a',null,'seguridad','29300000-0000-0000-0000-000000000031') as seguridad_sede \gset
select public.designar_rrhh_principal('20000000-0000-0000-0000-00000000000a','rrhhA@x');

set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000001';
select 'el médico solo tiene un ámbito (debe 1): ' || count(*) from public.mis_alcances_colaborador();
select 'la lista del contrato tiene solo su paciente (debe 1): ' || count(*) from public.trabajadores_colaborador(:'norte');
select 'la nómina principal está fuera del contrato (debe 0): ' || count(*) from public.trabajadores_colaborador(:'norte','', '29300000-0000-0000-0000-000000000023');
select 'el ámbito de otro médico no revela trabajadores (debe 0): ' || count(*) from public.trabajadores_colaborador(:'sur');
select 'el acceso clínico general sigue cerrado (debe 0): ' || count(*) from public.consultas;
select 'la nómina general sigue cerrada (debe 0): ' || count(*) from public.trabajadores;
select 'la facturación sigue cerrada (debe 0): ' || count(*) from public.cobros;
select public.guardar_consulta_colaborador(:'norte','29300000-0000-0000-0000-000000000021',null,'Motivo ficticio','Evaluación ficticia',null,'Indicaciones ficticias',false) as consulta \gset
select 'el borrador pertenece al médico (debe 1): ' || count(*) from public.consultas_colaborador(:'norte','29300000-0000-0000-0000-000000000021') where estado='borrador';
select 'cierra el mismo borrador (debe 1): ' || (public.guardar_consulta_colaborador(:'norte','29300000-0000-0000-0000-000000000021',:'consulta','Motivo ficticio','Evaluación ficticia',null,'Indicaciones ficticias',true)=:'consulta')::int;
select set_config('qa.norte', :'norte', true);
select set_config('qa.seguridad', :'seguridad', true);
do $$
begin
  begin
    perform public.guardar_consulta_colaborador(current_setting('qa.norte')::uuid,'29300000-0000-0000-0000-000000000022',null,'Motivo ficticio','Evaluación ficticia',null,null,false);
    raise exception 'FALLA: médico guardó fuera del proyecto';
  exception when insufficient_privilege then null; end;
  begin
    perform public.solicitar_colaborador_seguridad(current_setting('qa.norte')::uuid,'Vigilancia epidemiológica','Solicitud ficticia');
    raise exception 'FALLA: médico pudo actuar como seguridad';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000002';
select 'el segundo médico ve su propio trabajador (debe 1): ' || count(*) from public.trabajadores_colaborador(:'sur');
select 'el segundo médico no lee la consulta del primero (debe 0): ' || count(*) from public.consultas_colaborador(:'norte','29300000-0000-0000-0000-000000000021');

set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000003';
select 'seguridad no consulta trabajadores (debe 0): ' || count(*) from public.trabajadores_colaborador(:'seguridad');
select public.solicitar_colaborador_seguridad(:'seguridad',tipo,'Solicitud ficticia') as solicitud
from unnest(array['Evaluación médica','Vigilancia epidemiológica','Informe médico especial','Evaluación de puesto de trabajo','Constancia de prestación de servicios']) as tipos(tipo);
select 'el inspector consulta el estado de sus cinco solicitudes (debe 5): ' || count(*) from public.mis_solicitudes_colaborador(:'seguridad');
do $$
begin
  begin
    perform public.guardar_consulta_colaborador(current_setting('qa.seguridad')::uuid,'29300000-0000-0000-0000-000000000021',null,'Motivo ficticio','Evaluación ficticia',null,null,false);
    raise exception 'FALLA: seguridad pudo crear una consulta';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000004';
select public.solicitar_colaborador_seguridad(:'seguridad_sede','Evaluación médica','Solicitud ficticia en planta');
select 'el inspector de sucursal solo obtiene su sede (debe 1): ' || count(*) from public.mis_alcances_colaborador() where sede='Planta ficticia';
select 'el inspector de sucursal no ve las solicitudes del contrato (debe 0): ' || count(*) from public.mis_solicitudes_colaborador(:'seguridad');

set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'las cinco solicitudes llegan con el contrato (debe 5): ' || count(*) from public.solicitudes
where solicitada_por='29300000-0000-0000-0000-000000000003' and detalle like 'Contrato QA-NORTE%';
select 'gerencia ve la solicitud con la sucursal correcta (debe 1): ' || count(*) from public.solicitudes
where solicitada_por='29300000-0000-0000-0000-000000000004' and detalle like 'Sucursal Planta ficticia%';
select id as certificado from public.solicitudes where solicitada_por='29300000-0000-0000-0000-000000000003' and tipo='Constancia de prestación de servicios' \gset
update public.solicitudes set estado='respondida', solo_salud=false,
  documento_nombre='Constancia ficticia.pdf',
  documento_ruta=org_id::text || '/' || empresa_id::text || '/' || id::text || '/qa-prestacion-servicios.pdf'
where id=:'certificado';
reset role;
insert into storage.objects(bucket_id, name)
select 'solicitudes', documento_ruta from public.solicitudes where id=:'certificado';
set local role authenticated;
select 'gerencia ve la consulta con el autor correcto (debe 1): ' || count(*) from public.consultas
where id=:'consulta' and estado='cerrada' and medico_id='29300000-0000-0000-0000-000000000001';
select 'la consulta pertenece al proyecto y no a la nómina principal (debe 1): ' || count(*)
from public.consultas c where c.id=:'consulta'
and public.en_ambito_empresa(c.empresa_id,c.trabajador_id,c.fecha,'proyecto','29300000-0000-0000-0000-000000000011')
and not public.en_ambito_empresa(c.empresa_id,c.trabajador_id,c.fecha,'general',null);
select public.revocar_colaborador(:'norte');
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a3';
select 'RRHH principal recibe avisos de contrato y sucursal (debe 6): ' || count(*) from public.notificaciones
where titulo='Nueva solicitud de Seguridad Laboral' and empresa_id='20000000-0000-0000-0000-00000000000a';
set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000005';
select 'RRHH de otra empresa no recibe estos avisos (debe 0): ' || count(*) from public.notificaciones where titulo='Nueva solicitud de Seguridad Laboral';
set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000003';
select 'dueño de la solicitud puede recuperar la constancia (debe 1): ' || (public.constancia_servicio_colaborador(:'certificado') is not null)::int;
select 'Storage permite leer solo la constancia publicada (debe 1): ' || count(*) from storage.objects
where bucket_id='solicitudes' and name=public.constancia_servicio_colaborador(:'certificado');
set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000004';
select 'otro inspector no recupera esa constancia (debe 0): ' || (public.constancia_servicio_colaborador(:'certificado') is not null)::int;
select 'Storage tampoco entrega el PDF al otro inspector (debe 0): ' || count(*) from storage.objects
where bucket_id='solicitudes' and split_part(name, '/', 3)=:'certificado';
set local request.jwt.claim.sub='29300000-0000-0000-0000-000000000001';
select 'la revocación corta acceso al trabajador con la misma sesión (debe 0): ' || count(*) from public.trabajadores_colaborador(:'norte');
select 'la revocación corta acceso a las consultas con la misma sesión (debe 0): ' || count(*) from public.consultas_colaborador(:'norte','29300000-0000-0000-0000-000000000021');
rollback;
