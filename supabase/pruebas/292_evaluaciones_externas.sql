begin;
set local request.jwt.claims='{"aal":"aal2"}';
set local request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';

update public.empresas set gestiona_proyectos=true where id='20000000-0000-0000-0000-00000000000a';
insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde)
values ('29200000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','QA-EXTERNA','Proyecto ficticio','2026-01-01');
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos,estado,fecha_inactivo)
values ('29200000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','V-99000292','Persona','Ficticia','inactivo','2026-02-01');
insert into clinico.adjuntos(id,org_id,trabajador_id,nombre,ruta,tipo_mime,tamano)
values ('29200000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001',
  '29200000-0000-0000-0000-000000000002','Informe ficticio.pdf','10000000-0000-0000-0000-000000000001/29200000-0000-0000-0000-000000000002/informe.pdf','application/pdf',200);
insert into public.cobros(id,org_id,empresa_id,fecha)
values ('29200000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','2026-03-01');

set local role authenticated;
select public.registrar_evaluacion_externa(
  '29200000-0000-0000-0000-000000000002','29200000-0000-0000-0000-000000000003',
  '2026-03-01','Profesional de prueba','Hallazgo literal ficticio','29200000-0000-0000-0000-000000000001',30
) as consulta \gset
select 'el PDF se vincula a un único borrador (debe 1): '||count(*)
from public.consultas c join public.adjuntos a on a.consulta_id=c.id
where c.id=:'consulta' and c.estado='borrador' and c.profesional_externo='Profesional de prueba'
  and c.proyecto_externo_id='29200000-0000-0000-0000-000000000001' and c.enfermedad_actual='Hallazgo literal ficticio';
select 'conserva la ficha inactiva (debe 1): '||count(*)
from public.trabajadores where id='29200000-0000-0000-0000-000000000002'
  and estado='inactivo' and fecha_inactivo='2026-02-01';
select 'el proyecto no incorpora a la persona a la nómina (debe 0): '||count(*)
from public.asignaciones_empresa where trabajador_id='29200000-0000-0000-0000-000000000002';
select 'reintentar el mismo PDF conserva un borrador (debe 1): '||(public.registrar_evaluacion_externa(
  '29200000-0000-0000-0000-000000000002','29200000-0000-0000-0000-000000000003',
  '2026-03-01','Profesional de prueba','Hallazgo literal ficticio','29200000-0000-0000-0000-000000000001',30)=:'consulta')::int;
select 'la atención aparece por treinta dólares en su contrato (debe 1): '||count(*)
from public.atenciones where id=:'consulta' and estado='cerrada' and contrato='QA-EXTERNA' and precio_externo_usd=30 and cobro_id is null;
select 'un borrador no incrementa vigilancia del proyecto (debe 0): '||
(public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000a','2026-03-01','2026-03-01','proyecto','29200000-0000-0000-0000-000000000001')->>'consultas');
insert into public.cobro_items(cobro_id,org_id,consulta_id,descripcion,cantidad,precio_usd)
values ('29200000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001',:'consulta','Evaluación de prueba',1,30);
select 'el renglón queda vinculado y deja de estar pendiente (debe 1): '||count(*)
from public.atenciones where id=:'consulta' and cobro_id='29200000-0000-0000-0000-000000000004';
do $rechazos$
declare c uuid := (select consulta_id from clinico.adjuntos where id='29200000-0000-0000-0000-000000000003');
begin
  begin
    perform public.reemplazar_renglones_cobro(
      '29200000-0000-0000-0000-000000000004',
      jsonb_build_array(jsonb_build_object('consulta_id',c,'descripcion','Evaluación ficticia','cantidad',1,'precio_usd',31,'orden',0))
    );
    raise exception 'La tarifa debe estar protegida';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.registrar_evaluacion_externa(
      '29200000-0000-0000-0000-000000000002','29200000-0000-0000-0000-000000000003',
      '2026-03-01','Profesional de prueba','Hallazgo literal ficticio','29200000-0000-0000-0000-000000000099',30
    );
    raise exception 'No se puede usar un contrato inexistente';
  exception when invalid_parameter_value then null; end;
end $rechazos$;
select 'un cambio rechazado conserva el renglón anterior (debe 1): '||count(*)
from public.cobro_items where consulta_id=:'consulta' and precio_usd=30;
update public.consultas set estado='cerrada' where id=:'consulta';
select 'al cerrar el acto ficticio se atribuye solo al contrato (debe 1): '||
(public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000a','2026-03-01','2026-03-01','proyecto','29200000-0000-0000-0000-000000000001')->>'consultas');
select 'al cerrar el acto ficticio sigue fuera de la vigilancia general (debe 0): '||
(public.vigilancia_ambito_empresa('20000000-0000-0000-0000-00000000000a','2026-03-01','2026-03-01','general',null)->>'consultas');
reset role;
select 'anon no puede registrar evaluaciones (debe 0): '||
has_function_privilege('anon','public.registrar_evaluacion_externa(uuid,uuid,date,text,text,uuid,numeric)','execute')::int;
rollback;