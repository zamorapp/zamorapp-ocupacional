-- Aislada incluso al ejecutar la serie completa.
begin;
reset role;
select set_config('request.jwt.claim.sub','',true);
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos)
select ('30000000-0000-0000-0000-00000000029'||i)::uuid,'10000000-0000-0000-0000-000000000001',
  ('20000000-0000-0000-0000-00000000000'||case when i=3 then 'b' else 'a' end)::uuid,
  'V-72970'||i,case when i=1 then 'Prueba' else 'Otro' end,'Ejemplo'
from generate_series(1,3) i;
insert into public.citas(id,org_id,empresa_id,trabajador_id,fecha,hora,estado,origen,solicitada_por,telemedicina)
select ('6c000000-0000-0000-0000-00000000029'||i)::uuid,t.org_id,t.empresa_id,t.id,public.hoy_caracas()+3,
  time '07:00'+i*interval '1 hour','solicitada','portal','00000000-0000-0000-0000-0000000000a3',i=1
from generate_series(1,3) i join public.trabajadores t on t.id=('30000000-0000-0000-0000-00000000029'||i)::uuid;
insert into public.empresa_contactos(org_id,empresa_id,nombre,cargo,telefono,correo,recibe_consulta) values
('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Contacto de prueba','RR. HH.','04141234567',null,false),
('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Salud de prueba','Talento Humano','04241234567','salud@example.invalid',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true);
select public.crear_orden_evaluacion(array['6c000000-0000-0000-0000-000000000291','6c000000-0000-0000-0000-000000000292']::uuid[],false);
do $$
declare a text; b text; j jsonb; c uuid:='6c000000-0000-0000-0000-000000000291';
begin
  begin
    perform public.preparar_orden_individual('6c000000-0000-0000-0000-000000000293',false);
    raise exception 'FALLA acceso cruzado';
  exception when insufficient_privilege then null; end;
  begin
    perform public.preparar_orden_individual(c,true);
    raise exception 'FALLA RR. HH. con registro';
  exception when insufficient_privilege then null; end;
  a:=public.preparar_orden_individual(c,false)->>'token';
  perform set_config('prueba.enlace',a,true);
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
  j:=public.preparar_orden_individual(c,true);
  if not coalesce(j->'contactos' @> '[{"telefono":"04141234567"}]'::jsonb,false) or j::text like '%04241234567%' then raise exception 'FALLA contacto RRHH'; end if;
  b:=j->>'token';
  perform set_config('prueba.registro',b,true);
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare a text:=current_setting('prueba.enlace'); b text:=current_setting('prueba.registro'); j jsonb;
begin
  j:=public.ver_orden_individual(a);
  if j is null or j->>'nombre'<>'Prueba' or j->>'hora'<>'08:00:00' or j->>'empresa'<>'A' or j->>'confirmada'<>'false' or j->>'telemedicina'<>'true'
    or j::text like '%Otro%' or j ?| array['cedula','telefono','diagnostico','citas'] or j->>'faltan' is not null
    then raise exception 'FALLA datos del pase'; end if;
  if public.ver_orden_individual(repeat('x',64)) is not null then raise exception 'FALLA token'; end if;
  if public.completar_orden_individual(a,'{}')='ok' then raise exception 'FALLA escritura portal'; end if;
  if public.completar_orden_individual(b,'{"ultimos4":"0000"}')='ok' then raise exception 'FALLA identificación'; end if;
  if public.completar_orden_individual(b,'{"ultimos4":"9701","fecha_nacimiento":"2000-01-01","sexo":"F","direccion":"Calle ficticia","telefono":"04141234567","empresa":"B","tipo":"particular"}') is distinct from 'ok'
    then raise exception 'FALLA completar registro'; end if;
  if (public.ver_orden_individual(b)->>'completado') is distinct from 'true' then raise exception 'FALLA acuse'; end if;
  if public.completar_orden_individual(b,'{}')='ok' then raise exception 'FALLA segundo envío'; end if;
end $$;
reset role;
update public.citas set estado='citado',hora='11:30' where id='6c000000-0000-0000-0000-000000000291';
do $$ declare j jsonb:=public.ver_orden_individual(current_setting('prueba.enlace')); begin
  if j is null or j->>'hora'<>'11:30:00' or j->>'confirmada'<>'true' or j->>'empresa'<>'A' or
    (select count(*) from public.citas where trabajador_id='30000000-0000-0000-0000-000000000291')<>1 then raise exception 'FALLA confirmación'; end if;
end $$;
update public.citas set estado='cancelada' where id='6c000000-0000-0000-0000-000000000291';
do $$ begin
  if public.ver_orden_individual(current_setting('prueba.enlace')) is not null then raise exception 'FALLA cancelación'; end if;
end $$;
select 'Orden individual, privacidad, registro y reprogramación (debe 1): 1';
rollback;
