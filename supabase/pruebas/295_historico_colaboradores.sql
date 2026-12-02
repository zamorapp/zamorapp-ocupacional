begin;
set local request.jwt.claims='{"aal":"aal2"}';
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';

insert into auth.users(id,email,email_confirmed_at) values
 ('29500000-0000-0000-0000-000000000001','historico-a@example.invalid',now()),
 ('29500000-0000-0000-0000-000000000002','historico-b@example.invalid',now());
update public.empresas set gestiona_proyectos=true where id='20000000-0000-0000-0000-00000000000a';
insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde) values
 ('29500000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-HIST-A','Proyecto ficticio A','2026-01-01'),
 ('29500000-0000-0000-0000-000000000012','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','QA-HIST-B','Proyecto ficticio B','2026-01-01');
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos,estado) values
 ('29500000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','V-990002951','Paciente','Inactivo','inactivo'),
 ('29500000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','V-990002952','Paciente','Activo','activo');
insert into public.asignaciones_empresa(org_id,empresa_id,trabajador_id,proyecto_id,desde) values
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','29500000-0000-0000-0000-000000000022','29500000-0000-0000-0000-000000000011','2026-01-01');

insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,fecha,profesional_externo,proyecto_externo_id,precio_externo_usd,estado)
 values('29500000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a',
  '29500000-0000-0000-0000-000000000021',public.hoy_caracas(),'Dra. Ficticia','29500000-0000-0000-0000-000000000011',30,'borrador');
insert into clinico.adjuntos(id,org_id,trabajador_id,consulta_id,nombre,ruta,tipo_mime,tamano) values
 ('29500000-0000-0000-0000-000000000041','10000000-0000-0000-0000-000000000001','29500000-0000-0000-0000-000000000021','29500000-0000-0000-0000-000000000031','Ficticio.pdf','10000000-0000-0000-0000-000000000001/29500000-0000-0000-0000-000000000021/qa-historico.pdf','application/pdf',100);
insert into storage.objects(bucket_id,name)
select 'adjuntos',ruta from clinico.adjuntos where id='29500000-0000-0000-0000-000000000041';

set local role authenticated;
select public.asignar_colaborador('historico-a@example.invalid','20000000-0000-0000-0000-00000000000a','29500000-0000-0000-0000-000000000011','medico') as norte \gset
select public.asignar_colaborador('historico-b@example.invalid','20000000-0000-0000-0000-00000000000a','29500000-0000-0000-0000-000000000012','medico') as sur \gset

select 'gerencia verifica autora y fecha originales (debe 1): '||count(*) from public.externas_para_colaborador(:'norte') where profesional='Dra. Ficticia';
select 'el otro proyecto no ofrece la evaluación (debe 0): '||count(*) from public.externas_para_colaborador(:'sur');
select 'se vincula el PDF con la ficha inactiva (debe 1): '||public.vincular_historico_externo(:'norte', array['29500000-0000-0000-0000-000000000041'::uuid]);
select 'repetir el vínculo es idempotente (debe 1): '||public.vincular_historico_externo(:'norte', array['29500000-0000-0000-0000-000000000041'::uuid]);
select 'el borrador mantiene autora y tarifa (debe 1): '||count(*) from public.consultas where id='29500000-0000-0000-0000-000000000031' and estado='borrador' and profesional_externo='Dra. Ficticia' and precio_externo_usd=30;
select 'la facturación mantiene el importe externo (debe 1): '||count(*) from public.atenciones where id='29500000-0000-0000-0000-000000000031' and precio_externo_usd=30 and contrato='QA-HIST-A';
select 'las opciones de gerencia distinguen dos médicos (debe 2): '||count(*) from public.filtros_actividad_colaboradores('20000000-0000-0000-0000-00000000000a') where ambito like 'QA-HIST-%';

set local request.jwt.claim.sub='29500000-0000-0000-0000-000000000001';
select 'el médico asociado abre el listado (debe 1): '||count(*) from public.historico_externo_colaborador(:'norte');
select 'el médico asociado abre el PDF privado (debe 1): '||count(*) from storage.objects where bucket_id='adjuntos' and name=public.abrir_historico_externo('29500000-0000-0000-0000-000000000041');
select 'la ficha inactiva no queda disponible para nueva atención (debe 0): '||count(*) from public.trabajadores_colaborador(:'norte','', '29500000-0000-0000-0000-000000000021');
select 'el médico carece de opciones de gerencia (debe 0): '||count(*) from public.filtros_actividad_colaboradores('20000000-0000-0000-0000-00000000000a');
with borrado as (delete from storage.objects where bucket_id='adjuntos' and name like '%qa-historico.pdf' returning id)
select 'el médico no puede borrar el PDF asociado (debe 0): '||count(*) from borrado;
select public.guardar_consulta_colaborador(:'norte','29500000-0000-0000-0000-000000000022',null,'Consulta ficticia','Evaluación ficticia',null,null,true) as visita \gset

set local request.jwt.claim.sub='29500000-0000-0000-0000-000000000002';
select 'el médico de otro proyecto no obtiene el PDF (debe 0): '||(public.abrir_historico_externo('29500000-0000-0000-0000-000000000041') is not null)::int;
select 'el médico de otro proyecto no consulta el almacenamiento (debe 0): '||count(*) from storage.objects where bucket_id='adjuntos' and name like '%qa-historico.pdf';
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a3';
select 'RRHH no accede al histórico clínico (debe 0): '||count(*) from public.historico_externo_colaborador(:'norte');
select 'RRHH no accede a la actividad clínica (debe 0): '||count(*) from public.actividad_colaboradores_detallada('20000000-0000-0000-0000-00000000000a',public.hoy_caracas(),public.hoy_caracas());

set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'gerencia combina médico contrato y estado (debe 1): '||count(*) from public.actividad_colaboradores_detallada('20000000-0000-0000-0000-00000000000a',public.hoy_caracas(),public.hoy_caracas(),'29500000-0000-0000-0000-000000000001','29500000-0000-0000-0000-000000000011','cerrada') where id=:'visita';
select 'un filtro de otro ámbito excluye la visita (debe 0): '||count(*) from public.actividad_colaboradores_detallada('20000000-0000-0000-0000-00000000000a',public.hoy_caracas(),public.hoy_caracas(),'29500000-0000-0000-0000-000000000001','29500000-0000-0000-0000-000000000012','cerrada');
select public.revocar_colaborador(:'norte');
set local request.jwt.claim.sub='29500000-0000-0000-0000-000000000001';
select 'la revocación elimina acceso al almacenamiento (debe 0): '||count(*) from storage.objects where bucket_id='adjuntos' and name like '%qa-historico.pdf';
select 'anon no puede ejecutar la función de abrir PDF (debe 0): '||has_function_privilege('anon','public.abrir_historico_externo(uuid)','execute')::int;
select 'anon no puede invocar funciones internas de trigger (debe 0): '||count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and p.prorettype='pg_catalog.trigger'::regtype and has_function_privilege('anon',p.oid,'execute');
rollback;
