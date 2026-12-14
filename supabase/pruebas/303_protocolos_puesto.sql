-- Ensayo aislado con las empresas ficticias A y B de 10_datos.sql.
begin;
reset role;
set local "request.jwt.claim.sub" = '';
insert into auth.users (id,email) values ('30300000-0000-0000-0000-0000000000c1','direccion303@prueba.invalid');
insert into public.miembros(org_id,usuario_id,rol,empresas_permitidas) values
 ('10000000-0000-0000-0000-000000000001','30300000-0000-0000-0000-0000000000c1','gerente_medico',null);
insert into public.puestos(id,org_id,empresa_id,nombre,riesgos,evaluacion) values
 ('30300000-0000-0000-0000-0000000000a1','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Taller 303','{"fisico":["Ruido","Calor"]}','{"fisico|Ruido":{"p":3,"s":2}}'),
 ('30300000-0000-0000-0000-0000000000b1','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000b','Taller 303','{"fisico":["Ruido"]}','{"fisico|Ruido":{"p":3,"s":2}}');

create function pg_temp.protocolo303(v integer, cambios jsonb default '{}', rechazo text default '')
returns integer language plpgsql security invoker as $$
declare f public.protocolos_puesto;
begin
  f.puesto_id := '30300000-0000-0000-0000-0000000000a1';
  f.empresa_id := '20000000-0000-0000-0000-00000000000a';
  f.grupo := 'fisico';
  f.agente := 'Ruido';
  f.valoracion := '{"p":3,"s":2}';
  f.revision := v;
  f.titulo := 'Vigilancia de ensayo';
  f.criterio := 'Según tarea observada';
  f.acciones := 'Revisar la exposición';
  f.revisar_en := public.hoy_caracas();
  f := jsonb_populate_record(f, cambios);
  begin
    insert into public.protocolos_puesto select (f).*;
  exception when others then
    if sqlstate = rechazo then return 1; end if;
    raise;
  end;
  return (rechazo = '')::int;
end $$;

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Médico A guarda sin intervalo fijo (debe 1): ' || pg_temp.protocolo303(1,'{"autor":"30300000-0000-0000-0000-0000000000c1"}');
select 'Autor real y organización del puesto (debe 1): ' || count(*) from public.protocolos_puesto
 where puesto_id='30300000-0000-0000-0000-0000000000a1' and autor=auth.uid() and org_id='10000000-0000-0000-0000-000000000001' and intervalo_meses is null;
select 'No se duplica la revisión (debe 1): ' || pg_temp.protocolo303(1,'{}','23505');
select 'No se saltan versiones (debe 1): ' || pg_temp.protocolo303(3,'{}','23505');
select 'Revisión anterior a hoy (debe 1): ' || pg_temp.protocolo303(2,jsonb_build_object('revisar_en',public.hoy_caracas()-1),'23514');
select 'Exposición inexistente (debe 1): ' || pg_temp.protocolo303(1,'{"agente":"Otro"}','23514');
select 'Matriz desactualizada (debe 1): ' || pg_temp.protocolo303(2,'{"valoracion":{"p":5,"s":5}}','23514');
select 'Criterio vacío (debe 1): ' || pg_temp.protocolo303(2,'{"criterio":"  "}','23514');
select 'Intervalo cero (debe 1): ' || pg_temp.protocolo303(2,'{"intervalo_meses":0}','23514');
select 'Nueva versión con intervalo (debe 1): ' || pg_temp.protocolo303(2,'{"intervalo_meses":3}');
select 'Otra exposición del mismo puesto (debe 1): ' || pg_temp.protocolo303(1,'{"agente":"Calor","valoracion":null}');
select 'Empresa no corresponde al puesto (debe 1): ' || pg_temp.protocolo303(3,'{"empresa_id":"20000000-0000-0000-0000-00000000000b"}','42501');
select 'Médico A no escribe para B (debe 1): ' || pg_temp.protocolo303(1,'{"puesto_id":"30300000-0000-0000-0000-0000000000b1","empresa_id":"20000000-0000-0000-0000-00000000000b"}','42501');

set local "request.jwt.claim.sub" = '30300000-0000-0000-0000-0000000000c1';
select 'Gerencia médica habilitada para B (debe 1): ' || pg_temp.protocolo303(1,'{"puesto_id":"30300000-0000-0000-0000-0000000000b1","empresa_id":"20000000-0000-0000-0000-00000000000b"}');
select 'Gerencia ve ambas empresas (debe 4): ' || count(*) from public.protocolos_puesto where puesto_id::text like '30300000-%';
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Médico A conserva solo las revisiones de A (debe 3): ' || count(*) from public.protocolos_puesto where puesto_id::text like '30300000-%';
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'RR. HH. sin lectura (debe 0): ' || count(*) from public.protocolos_puesto;
select 'RR. HH. sin escritura (debe 1): ' || pg_temp.protocolo303(3,'{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería sin lectura (debe 0): ' || count(*) from public.protocolos_puesto;
select 'Enfermería sin escritura (debe 1): ' || pg_temp.protocolo303(3,'{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Administrador sin rol médico (debe 0): ' || count(*) from public.protocolos_puesto;
select 'Sin edición ni borrado (debe 0): ' || has_table_privilege('authenticated','public.protocolos_puesto','UPDATE,DELETE,TRUNCATE')::int;
select 'Sin acceso anónimo (debe 0): ' || has_table_privilege('anon','public.protocolos_puesto','SELECT,INSERT')::int;
rollback;
