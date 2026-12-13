-- Ejercicio íntegramente ficticio. Se revierte la prueba y se conservan las reglas reales.
begin;
set local "request.jwt.claim.sub" = '';
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,estado,fecha,medico_id)
select '30200000-0000-0000-0000-00000000000c',org_id,empresa_id,id,'borrador',public.hoy_caracas()-2,'00000000-0000-0000-0000-0000000000a2'
from public.trabajadores where id='30000000-0000-0000-0000-00000000000a';

create function pg_temp.entrega302(paso text, cambios jsonb default '{}', rechazo text default '')
returns integer language plpgsql security invoker as $$
declare f public.entrega_resultados;
begin
  f.consulta_id := '30200000-0000-0000-0000-00000000000c';
  f.empresa_id := '20000000-0000-0000-0000-00000000000a';
  f.trabajador_id := '30000000-0000-0000-0000-00000000000a';
  f.revision := 1;
  f.etapa := paso;
  f.ocurrido_en := public.ahora() - interval '1 hour';
  f.autor := '00000000-0000-0000-0000-0000000000a1';
  f.registrado_en := public.ahora() - interval '1 day';
  f.canal := case paso when 'disponible' then 'interno' when 'envio' then 'portal' else 'presencial' end;
  f.evidencia := case paso when 'disponible' then 'resultado_validado' when 'envio' then 'registro_envio' else 'acuse_firmado' end;
  f.confirmacion_trabajador := paso = 'comunicado';
  f := jsonb_populate_record(f,cambios);
  begin
    insert into public.entrega_resultados select (f).*;
  exception when others then
    if sqlstate = rechazo then return 1; end if;
    raise;
  end;
  if rechazo <> '' then raise exception 'Se aceptó una entrega inválida.'; end if;
  return 1;
end $$;

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Borrador bloqueado (debe 1): ' || pg_temp.entrega302('disponible','{}','23514');
reset role;
set local "request.jwt.claim.sub" = '';
update clinico.consultas set estado='firmada', firmada_en=public.ahora() where id='30200000-0000-0000-0000-00000000000c';
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Empresa ajena (debe 1): ' || pg_temp.entrega302('disponible','{"empresa_id":"20000000-0000-0000-0000-00000000000b"}','42501');
select 'Otro trabajador (debe 1): ' || pg_temp.entrega302('disponible','{"trabajador_id":"30000000-0000-0000-0000-00000000000b"}','42501');
select 'Otra revisión (debe 1): ' || pg_temp.entrega302('disponible','{"revision":2}','23514');
select 'Futuro rechazado (debe 1): ' || pg_temp.entrega302('disponible',jsonb_build_object('ocurrido_en', public.ahora()+interval '1 hour'),'23514');
select 'Antes de medianoche en Caracas (debe 1): ' || pg_temp.entrega302('disponible',
  jsonb_build_object('ocurrido_en',((public.hoy_caracas()-2)::timestamp at time zone 'America/Caracas')-interval '1 second'),'23514');
select 'Sin disponibilidad (debe 1): ' || pg_temp.entrega302('comunicado','{}','23514');
select 'Disponibilidad (debe 1): ' || pg_temp.entrega302('disponible');
select 'Autor y hora del servidor (debe 1): ' || count(*) from public.entrega_resultados
  where consulta_id='30200000-0000-0000-0000-00000000000c' and autor=auth.uid() and registrado_en>ocurrido_en;
select 'Reintento sin duplicar (debe 1): ' || pg_temp.entrega302('disponible','{}','23505');
select 'Hechos en orden (debe 1): ' || pg_temp.entrega302('envio',jsonb_build_object('ocurrido_en',public.ahora()-interval '2 hours'),'23514');
select 'Sin envío digital no hay acuse (debe 1): ' || pg_temp.entrega302('comunicado','{"canal":"portal","evidencia":"respuesta_personal"}','23514');
select 'Envío registrado (debe 1): ' || pg_temp.entrega302('envio');
select 'Envío no demuestra comunicación (debe 0): ' || count(*) from public.entrega_resultados
  where consulta_id='30200000-0000-0000-0000-00000000000c' and confirmacion_trabajador;
select 'Exige confirmación directa (debe 1): ' || pg_temp.entrega302('comunicado','{"confirmacion_trabajador":false}','23514');
select 'Rechaza acuse automático (debe 1): ' || pg_temp.entrega302('comunicado','{"canal":"correo","evidencia":"registro_envio"}','23514');
select 'No admite acuse de otro canal (debe 1): ' || pg_temp.entrega302('comunicado','{"canal":"mensajeria","evidencia":"respuesta_personal"}','23514');
select 'Comunicación efectiva (debe 1): ' || pg_temp.entrega302('comunicado','{"canal":"portal","evidencia":"respuesta_personal"}');
select 'Comunicación única (debe 1): ' || pg_temp.entrega302('comunicado','{}','23505');
select 'Bitácora inmutable (debe 1): ' || (not has_table_privilege('authenticated','public.entrega_resultados','UPDATE,DELETE'))::int;
select 'Corrección abre una nueva revisión (debe 2): ' || public.reabrir_consulta('30200000-0000-0000-0000-00000000000c','Corrección ficticia de ensayo');
select 'Corrección aún sin firma (debe 1): ' || pg_temp.entrega302('disponible','{"revision":2}','23514');
reset role;
set local "request.jwt.claim.sub" = '';
update clinico.consultas set estado='firmada', firmada_en=public.ahora() - interval '30 minutes' where id='30200000-0000-0000-0000-00000000000c';
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Anterior a la firma corregida (debe 1): ' || pg_temp.entrega302('disponible','{"revision":2}','23514');
select 'En la nueva firma (debe 1): ' || pg_temp.entrega302('disponible',
  jsonb_build_object('revision',2,'ocurrido_en',(select firmada_en from public.consultas where id='30200000-0000-0000-0000-00000000000c')));
select 'Envío anterior no acredita la revisión nueva (debe 1): ' || pg_temp.entrega302('comunicado',
  jsonb_build_object('revision',2,'ocurrido_en',public.ahora(),'canal','portal','evidencia','respuesta_personal'),'23514');
select 'Comunicación presencial sin envío digital (debe 1): ' || pg_temp.entrega302('comunicado',
  jsonb_build_object('revision',2,'ocurrido_en',public.ahora()));
select 'Se conservan los hechos de ambas revisiones (debe 5): ' || count(*) from public.entrega_resultados
  where consulta_id='30200000-0000-0000-0000-00000000000c';
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'RRHH sin lectura (debe 0): ' || count(*) from public.entrega_resultados;
select 'RRHH sin alta (debe 1): ' || pg_temp.entrega302('disponible','{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería sin lectura (debe 0): ' || count(*) from public.entrega_resultados;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Administrador sin lectura (debe 0): ' || count(*) from public.entrega_resultados;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
set local "zamorapp.local" = 'on';
select 'Escritorio sin nube rechaza alta (debe 1): ' || pg_temp.entrega302('disponible','{}','42501');
rollback;
