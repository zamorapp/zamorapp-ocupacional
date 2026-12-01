begin;
set local request.jwt.claims = '{"aal":"aal2"}';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
update public.empresas set gestiona_proyectos = true, gestiona_sucursales = true
where id = '20000000-0000-0000-0000-00000000000a';
insert into public.proyectos_empresa(id,org_id,empresa_id,contrato,nombre,desde)
values ('29100000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-00000000000a','QA-291','Proyecto ficticio','2026-01-01');
insert into public.sedes(id,org_id,empresa_id,nombre)
values ('29100000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-00000000000a','Sucursal ficticia 291');
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos)
values
  ('29100000-0000-0000-0000-000000000013','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','99.016.291','Existente','Ficticio'),
  ('29100000-0000-0000-0000-000000000014','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','E-99016291','Otra','Identidad');
set local role authenticated;
select public.registrar_paciente_con_ambito(
  '{"id":"29100000-0000-0000-0000-000000000010","org_id":"10000000-0000-0000-0000-000000000001","empresa_id":"20000000-0000-0000-0000-00000000000a","cedula":"V-99000291","nombres":"Alta","apellidos":"Ficticia"}',
  '29100000-0000-0000-0000-000000000001','29100000-0000-0000-0000-000000000002','2026-03-01'
) as ficha \gset
select 'alta de proyecto y sucursal en la misma empresa (debe 1): '||count(*)
from public.asignaciones_empresa where trabajador_id=:'ficha'
  and proyecto_id='29100000-0000-0000-0000-000000000001'
  and sede_id='29100000-0000-0000-0000-000000000002';
do $q$
begin
  begin
    perform public.registrar_paciente_con_ambito(
      '{"id":"29100000-0000-0000-0000-000000000011","org_id":"10000000-0000-0000-0000-000000000001","empresa_id":"20000000-0000-0000-0000-00000000000a","cedula":"V-99011291","nombres":"Alta","apellidos":"Ficticia"}',
      '29100000-0000-0000-0000-000000000001',null,'2025-12-31'
    );
    raise exception 'La fecha fuera de vigencia debió rechazarse';
  exception when invalid_parameter_value then null;
  end;
end $q$;
select 'asignación inválida revierte la ficha (debe 0): '||count(*)
from public.trabajadores where id='29100000-0000-0000-0000-000000000011';
select 'el alta de proyecto no modifica el histórico general (debe 1): '||
  (not public.en_ambito_empresa('20000000-0000-0000-0000-00000000000a',:'ficha','2026-02-28','general',null))::int;
select 'lote crea una ficha y asigna una existente (debe 2): '|| count(*)
from jsonb_each_text(public.importar_nomina_con_ambito(
  '20000000-0000-0000-0000-00000000000a',
  '[{"cedula":"V-99000291","nombres":"Texto","apellidos":"Del Excel"},{"cedula":"V-99003291","nombres":"Grupo","apellidos":"Ficticio"}]',
  '29100000-0000-0000-0000-000000000001','29100000-0000-0000-0000-000000000002','2026-03-01'
)) c where c.value='1';
select 'repetir el lote conserva un expediente por cédula (debe 2): '||(public.importar_nomina_con_ambito(
  '20000000-0000-0000-0000-00000000000a',
  '[{"cedula":"V-99000291"},{"cedula":"V-99003291"}]',
  '29100000-0000-0000-0000-000000000001','29100000-0000-0000-0000-000000000002','2026-03-01'
)->>'existentes');
select 'la ficha existente conserva nombres (debe 1): '||count(*)
from public.trabajadores where id=:'ficha' and nombres='Alta';
select 'el grupo no registra una persona dos veces (debe 2): '||count(*)
from public.asignaciones_empresa a where a.proyecto_id='29100000-0000-0000-0000-000000000001';
do $lote$
begin
  begin
    perform public.importar_nomina_con_ambito(
      '20000000-0000-0000-0000-00000000000a',
      '[{"cedula":"V-99004291","nombres":"Primera","apellidos":"Fila"},{"cedula":"V-99005291","nombres":"Segunda","apellidos":"Fila","estado":"egresado"}]',
      '29100000-0000-0000-0000-000000000001',null,'2026-03-01'
    );
    raise exception 'Una fila egresada debe rechazar toda la transacción';
  exception when invalid_parameter_value then null;
  end;
end $lote$;
select 'una fila inválida revierte todo el grupo (debe 0): '||count(*)
from public.trabajadores where cedula in ('V-99004291','V-99005291');
select 'la cédula histórica se reasigna (debe 1): '||(public.importar_nomina_con_ambito(
  '20000000-0000-0000-0000-00000000000a',
  '[{"cedula":"V-99016291","nombres":"No sustituir","apellidos":"La ficha"}]',
  '29100000-0000-0000-0000-000000000001',null,'2026-03-15'
)->>'existentes');
select 'la asignación conserva el documento histórico y la fecha (debe 1): '||count(*)
from public.asignaciones_empresa
where trabajador_id='29100000-0000-0000-0000-000000000013' and desde='2026-03-15';
select 'la otra nacionalidad conserva su ámbito (debe 0): '||count(*)
from public.asignaciones_empresa where trabajador_id='29100000-0000-0000-0000-000000000014';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $q$
begin
  begin
    perform public.registrar_paciente_con_ambito(
      '{"id":"29100000-0000-0000-0000-000000000012","org_id":"10000000-0000-0000-0000-000000000001","empresa_id":"20000000-0000-0000-0000-00000000000a","cedula":"V-99012291","nombres":"Alta","apellidos":"Ficticia"}',
      '29100000-0000-0000-0000-000000000001',null,'2026-03-01'
    );
    raise exception 'Un médico sin rol administrador no debe poder asignar';
  exception when insufficient_privilege then null;
  end;
end $q$;
select 'otro rol conserva el rechazo (debe 0): '||count(*)
from public.trabajadores where id='29100000-0000-0000-0000-000000000012';
rollback;
