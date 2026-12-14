-- Actuaciones clínicas ficticias de dos empresas. La prueba no modifica atenciones reales.
begin;
set local "request.jwt.claim.sub" = '';
insert into auth.users (id,email) values ('30100000-0000-0000-0000-0000000000b1','medico-b@prueba.invalid');
insert into public.miembros (org_id,usuario_id,rol,empresas_permitidas) values
  ('10000000-0000-0000-0000-000000000001','30100000-0000-0000-0000-0000000000b1','gerente_medico','{20000000-0000-0000-0000-00000000000b}');
insert into public.trabajadores (id,org_id,empresa_id,cedula,nombres,apellidos) values
 ('30100000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','301001','Ficticio','A'),
 ('30100000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000b','301002','Ficticio','B');
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,estado,fecha) values
 ('30100000-0000-0000-0000-00000000000c','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a',
  '30100000-0000-0000-0000-00000000000a','borrador',public.hoy_caracas()-7);
update clinico.consultas set estado='firmada', firmada_en=public.ahora() where id='30100000-0000-0000-0000-00000000000c';

create function pg_temp.acto301(v integer, paso text, cambios jsonb default '{}', rechazo text default '')
returns integer language plpgsql security invoker as $$
declare
  f public.restricciones_laborales;
  hoy date := public.hoy_caracas();
begin
  f.empresa_id := '20000000-0000-0000-0000-00000000000a';
  f.trabajador_id := '30100000-0000-0000-0000-00000000000a';
  f.version := v;
  f.etapa := paso;
  f.fecha := hoy-5;
  f.medida := case when paso='cierre' then '' else 'Ajuste de actividad acordado en la consulta' end;
  f.evolucion := 'Revisión de las tareas reales en el puesto';
  f.participacion := 'El trabajador comenta los cambios';
  f.plazo := case when paso <> 'cierre' then hoy-1 end;
  f.proxima_revision := case when paso <> 'cierre' then hoy-2 end;
  f.verificacion_medica := paso='cierre';
  f := jsonb_populate_record(f, cambios);
  begin
    insert into public.restricciones_laborales
      (org_id,empresa_id,trabajador_id,version,etapa,fecha,plazo,proxima_revision,medida,evolucion,
       participacion,verificacion_medica,consulta_id,consulta_revision,autor,creado_en)
    values
      (f.org_id,f.empresa_id,f.trabajador_id,f.version,f.etapa,f.fecha,f.plazo,f.proxima_revision,f.medida,f.evolucion,
       f.participacion,f.verificacion_medica,f.consulta_id,f.consulta_revision,f.autor,f.creado_en);
  exception when others then
    if rechazo = sqlstate then return 1; end if;
    raise;
  end;
  if rechazo <> '' then raise exception 'Se aceptó una actuación no válida. Paso %, versión %', paso, v; end if;
  return 1;
end $$;

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
set local "zamorapp.local" = 'on';
select 'Sin confirmación en copia local (debe 1): ' || pg_temp.acto301(1,'inicio','{}','42501');
set local "zamorapp.local" = 'off';
select 'Sin cierre inicial (debe 1): ' || pg_temp.acto301(1,'cierre','{}','23514');
select 'Sin empresa ajena (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"trabajador_id":"30100000-0000-0000-0000-00000000000b","empresa_id":"20000000-0000-0000-0000-00000000000b"}','42501');
select 'No se mezcla empresa y trabajador (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"trabajador_id":"30100000-0000-0000-0000-00000000000b"}','42501');
select 'Actuación futura denegada (debe 1): ' || pg_temp.acto301(1,'inicio',
 jsonb_build_object('fecha',public.hoy_caracas()+1,'plazo',public.hoy_caracas()+3,'proxima_revision',public.hoy_caracas()+2),'23514');
select 'Medida obligatoria (debe 1): ' || pg_temp.acto301(1,'inicio','{"medida":"  "}','23514');
select 'Plazo obligatorio (debe 1): ' || pg_temp.acto301(1,'inicio','{"plazo":null}','23514');
select 'Revisión obligatoria (debe 1): ' || pg_temp.acto301(1,'inicio','{"proxima_revision":null}','23514');
select 'Revisión posterior al plazo (debe 1): ' || pg_temp.acto301(1,'inicio',jsonb_build_object('proxima_revision',public.hoy_caracas()),'23514');
select 'Revisión anterior a la actuación (debe 1): ' || pg_temp.acto301(1,'inicio',jsonb_build_object('proxima_revision',public.hoy_caracas()-6),'23514');
select 'Consulta desactualizada (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"consulta_id":"30100000-0000-0000-0000-00000000000c","consulta_revision":2}','23514');
select 'Inicio con consulta firmada (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"consulta_id":"30100000-0000-0000-0000-00000000000c","consulta_revision":1,"autor":"00000000-0000-0000-0000-0000000000a1","creado_en":"1990-01-01"}');
select 'Revisión vencida permanece abierta con autor y hora de servidor (debe 1): ' || count(*) from public.restricciones_laborales
 where trabajador_id='30100000-0000-0000-0000-00000000000a' and org_id='10000000-0000-0000-0000-000000000001'
 and etapa='inicio' and not verificacion_medica and plazo < public.hoy_caracas() and autor=auth.uid() and creado_en > '1990-01-01';
select 'Versión repetida (debe 1): ' || pg_temp.acto301(1,'revision','{}','40001');
select 'Salto de versión (debe 1): ' || pg_temp.acto301(3,'revision','{}','40001');
select 'Sin dos inicios activos (debe 1): ' || pg_temp.acto301(2,'inicio','{}','23514');
select 'No retrocede en el tiempo (debe 1): ' || pg_temp.acto301(2,'revision',jsonb_build_object('fecha',public.hoy_caracas()-6),'23514');
select 'Observación del trabajador obligatoria (debe 1): ' || pg_temp.acto301(2,'revision','{"participacion":" \t "}','23514');
select 'Revisión médica (debe 1): ' || pg_temp.acto301(2,'revision');
select 'Reincorporación con seguimiento (debe 1): ' || pg_temp.acto301(3,'reincorporacion');
select 'Sin cierre por vencimiento (debe 0): ' || count(*) from public.restricciones_laborales where etapa='cierre';
select 'Sin verificación explícita no cierra (debe 1): ' || pg_temp.acto301(4,'cierre','{"verificacion_medica":false}','23514');
select 'Sin evolución no cierra (debe 1): ' || pg_temp.acto301(4,'cierre','{"evolucion":""}','23514');
select 'Sin plazos pendientes al cerrar (debe 1): ' || pg_temp.acto301(4,'cierre',jsonb_build_object('plazo',public.hoy_caracas()),'23514');
select 'Cierre verificado (debe 1): ' || pg_temp.acto301(4,'cierre');
select 'El cierre mantiene la consulta firmada (debe 1): ' || count(*) from public.consultas
 where id='30100000-0000-0000-0000-00000000000c' and estado='firmada' and revision=1;
select 'No se revisa un seguimiento cerrado (debe 1): ' || pg_temp.acto301(5,'revision','{}','23514');
select 'Nuevo ciclo conserva versiones anteriores (debe 1): ' || pg_temp.acto301(5,'inicio');

set local "request.jwt.claim.sub" = '30100000-0000-0000-0000-0000000000b1';
select 'Gerencia médica B no lee A (debe 0): ' || count(*) from public.restricciones_laborales;
select 'Consulta de otra empresa denegada (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"trabajador_id":"30100000-0000-0000-0000-00000000000b","empresa_id":"20000000-0000-0000-0000-00000000000b",
   "consulta_id":"30100000-0000-0000-0000-00000000000c","consulta_revision":1}','23514');
select 'Gerencia médica de B registra su seguimiento (debe 1): ' || pg_temp.acto301(1,'inicio',
 '{"trabajador_id":"30100000-0000-0000-0000-00000000000b","empresa_id":"20000000-0000-0000-0000-00000000000b"}');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'El médico A solo lee sus cinco actuaciones (debe 5): ' || count(*) from public.restricciones_laborales;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'RR. HH. sin lectura (debe 0): ' || count(*) from public.restricciones_laborales;
select 'RR. HH. sin escritura (debe 1): ' || pg_temp.acto301(6,'revision','{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería sin lectura (debe 0): ' || count(*) from public.restricciones_laborales;
select 'Enfermería no puede cerrar (debe 1): ' || pg_temp.acto301(6,'cierre','{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Administración sin rol médico no lee (debe 0): ' || count(*) from public.restricciones_laborales;
select 'Administración sin rol médico no cierra (debe 1): ' || pg_temp.acto301(6,'cierre','{}','42501');
select 'Sin edición ni borrado en tabla o vista (debe 0): ' || (
  has_table_privilege('authenticated','clinico.restricciones_laborales','UPDATE,DELETE,TRUNCATE')
  or has_table_privilege('authenticated','public.restricciones_laborales','UPDATE,DELETE'))::int;
select 'Sin acceso anónimo (debe 0): ' || has_table_privilege('anon','public.restricciones_laborales','SELECT,INSERT')::int;
rollback;
