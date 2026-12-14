-- Seguimiento privado por médico y PREV. Solo datos de ensayo, sin cambios persistentes.
begin;
set local "request.jwt.claim.sub" = '';
insert into clinico.consultas(id, org_id, empresa_id, trabajador_id, estado, fecha, medico_id, motivo_id)
select p.id::uuid, t.org_id, t.empresa_id, t.id, 'borrador', public.hoy_caracas() - 2,
       '00000000-0000-0000-0000-0000000000a2', m.id
from (values
  ('30600000-0000-0000-0000-000000000001', 'a', 'PREV'),
  ('30600000-0000-0000-0000-000000000002', 'a', 'POSV'),
  ('30600000-0000-0000-0000-000000000003', 'a', 'PREV'),
  ('30600000-0000-0000-0000-000000000004', 'b', 'PREV')
) p(id, trabajador, motivo)
join public.trabajadores t on t.id = ('30000000-0000-0000-0000-00000000000' || p.trabajador)::uuid
join public.lista_items m on m.lista = 'motivo_consulta' and m.codigo = p.motivo and m.org_id is null;

update clinico.consultas set estado = 'firmada', firmada_en = public.ahora()
where id in ('30600000-0000-0000-0000-000000000001', '30600000-0000-0000-0000-000000000002',
             '30600000-0000-0000-0000-000000000004');

create function pg_temp.guardar306(cambios jsonb default '{}', rechazo text default '')
returns int language plpgsql security invoker as $$
declare f public.seguimientos_postvacacionales;
begin
  f.org_id := '10000000-0000-0000-0000-000000000001';
  f.empresa_id := '20000000-0000-0000-0000-00000000000a';
  f.trabajador_id := '30000000-0000-0000-0000-00000000000a';
  f.consulta_id := '30600000-0000-0000-0000-000000000001';
  f.usuario_id := auth.uid();
  f.fecha_manual := public.hoy_caracas() + 30;
  f := jsonb_populate_record(f, cambios);
  begin
    insert into public.seguimientos_postvacacionales
      (org_id, empresa_id, trabajador_id, consulta_id, usuario_id, fecha_manual)
    values (f.org_id, f.empresa_id, f.trabajador_id, f.consulta_id, f.usuario_id, f.fecha_manual);
  exception when others then
    if sqlstate = rechazo then return 1; end if;
    raise;
  end;
  if rechazo <> '' then raise exception 'Se aceptó un seguimiento inválido.'; end if;
  return 1;
end $$;

select 'Réplica clínica de lectura y escritura (debe 1): ' || count(*) from sync.tablas
where nombre = 'clinico.seguimientos_postvacacionales' and clinica and subible and clave_natural = array['consulta_id','usuario_id'];
select 'Sin lectura anónima ni borrado por la aplicación (debe 0): ' || count(*) from pg_class
where relname = 'seguimientos_postvacacionales' and (has_table_privilege('anon', oid, 'select') or has_table_privilege('authenticated', oid, 'delete'));

set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
select 'Otra organización (debe 1): ' || pg_temp.guardar306('{"org_id":"10000000-0000-0000-0000-000000000002"}','42501');
select 'Otra empresa (debe 1): ' || pg_temp.guardar306('{"empresa_id":"20000000-0000-0000-0000-00000000000b"}','42501');
select 'Otro trabajador (debe 1): ' || pg_temp.guardar306('{"trabajador_id":"30000000-0000-0000-0000-00000000000b"}','42501');
select 'Otro titular (debe 1): ' || pg_temp.guardar306('{"usuario_id":"00000000-0000-0000-0000-0000000000a4"}','42501');
select 'POSV firmada (debe 1): ' || pg_temp.guardar306('{"consulta_id":"30600000-0000-0000-0000-000000000002"}','42501');
select 'PREV en borrador (debe 1): ' || pg_temp.guardar306('{"consulta_id":"30600000-0000-0000-0000-000000000003"}','42501');
select 'PREV correcta de empresa no autorizada (debe 1): ' || pg_temp.guardar306('{
  "empresa_id":"20000000-0000-0000-0000-00000000000b","trabajador_id":"30000000-0000-0000-0000-00000000000b",
  "consulta_id":"30600000-0000-0000-0000-000000000004"}','42501');
select 'Fecha infinita (debe 1): ' || pg_temp.guardar306('{"fecha_manual":"infinity"}','23514');
select 'Mismo día que la PREV (debe 1): ' || pg_temp.guardar306(jsonb_build_object('fecha_manual',public.hoy_caracas()-2),'23514');
select 'Fecha manual válida (debe 1): ' || pg_temp.guardar306();
select 'No duplica la PREV del mismo médico (debe 1): ' || pg_temp.guardar306('{}','23505');
select 'Fecha y aviso activo (debe 1): ' || count(*) from public.seguimientos_postvacacionales
where fecha_manual = public.hoy_caracas() + 30 and not apagada and version = 1;

do $$ begin
  update public.seguimientos_postvacacionales set usuario_id = '00000000-0000-0000-0000-0000000000a4';
  raise exception 'Se reasignó el seguimiento.';
exception when check_violation then null; end $$;
do $$ begin
  update public.seguimientos_postvacacionales set fecha_manual = public.hoy_caracas() - 3;
  raise exception 'Se retrocedió la fecha antes de la PREV.';
exception when check_violation then null; end $$;

insert into public.seguimientos_postvacacionales (org_id, empresa_id, trabajador_id, consulta_id, usuario_id, apagada)
select org_id, empresa_id, trabajador_id, consulta_id, usuario_id, true from public.seguimientos_postvacacionales
on conflict (consulta_id, usuario_id) do update set apagada = excluded.apagada;
select 'Apagar mantiene la fecha y la fila (debe 1): ' || count(*) from public.seguimientos_postvacacionales
where apagada and version = 2 and fecha_manual = public.hoy_caracas() + 30;
do $$ begin
  perform set_config('test306.id', id::text, true) from public.seguimientos_postvacacionales;
end $$;

set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a4';
select 'Otro médico no lee la fecha (debe 0): ' || count(*) from public.seguimientos_postvacacionales;
select 'La réplica no entrega datos de otro médico (debe 0): ' || count(*)
from jsonb_each(sync.filas_visibles('clinico.seguimientos_postvacacionales', array[current_setting('test306.id')::uuid]));
with modificados as (update public.seguimientos_postvacacionales set apagada = false returning id)
select 'Otro médico no reactiva el aviso (debe 0): ' || count(*) from modificados;
insert into public.seguimientos_postvacacionales (org_id, empresa_id, trabajador_id, consulta_id, usuario_id, apagada)
select org_id, empresa_id, trabajador_id, id, auth.uid(), true from public.consultas
where id = '30600000-0000-0000-0000-000000000001';
select 'Solo apaga su propio aviso, sin fecha ni id enviados (debe 1): ' || count(*)
from public.seguimientos_postvacacionales where usuario_id = auth.uid() and apagada and fecha_manual is null and version = 1;

set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a3';
select 'La empresa no lee seguimientos (debe 0): ' || count(*) from public.seguimientos_postvacacionales;
select 'La empresa no los crea (debe 1): ' || pg_temp.guardar306('{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a5';
select 'Enfermería no lee seguimientos (debe 0): ' || count(*) from public.seguimientos_postvacacionales;
select 'Enfermería no los crea (debe 1): ' || pg_temp.guardar306('{}','42501');
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Administrador clínico no lee los ajenos (debe 0): ' || count(*) from public.seguimientos_postvacacionales;
select 'Administrador clínico guarda el propio (debe 1): ' || pg_temp.guardar306();
reset role;
set local "request.jwt.claim.sub" = '';
update public.miembros set acceso_clinico = false where usuario_id = '00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a1';
select 'Sin acceso clínico pierde la lectura (debe 0): ' || count(*) from public.seguimientos_postvacacionales;
set local "request.jwt.claim.sub" = '00000000-0000-0000-0000-0000000000a2';
update public.seguimientos_postvacacionales set apagada = false, fecha_manual = null;
select 'Solo el titular recupera su aviso automático (debe 1): ' || count(*) from public.seguimientos_postvacacionales
where not apagada and fecha_manual is null and version = 3;
rollback;
