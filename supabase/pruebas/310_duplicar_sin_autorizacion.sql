-- Solo datos sintéticos. Reproducir la llamada directa de clientes anteriores
-- sin pasar por el editor ni por la acción web de limpieza del borrador.
\pset tuples_only on
begin;
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
insert into public.trabajadores (id,org_id,empresa_id,cedula,nombres,apellidos)
values ('31000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-00000000000a','310001','Ensayo','Duplicación');
insert into clinico.consultas
 (id,org_id,empresa_id,trabajador_id,medico_id,estado,fecha,autoriza_paciente,conclusiones,signos_vitales)
values
 ('31000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','31000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-0000000000a2','cerrada',public.hoy_caracas()-3,true,'Texto de prueba','{"ta":"prueba"}');

-- Un permiso incluido en el INSERT haría fallar el ensayo aunque alguien lo
-- borrara después. La restricción solo rige en la transacción de prueba.
alter table clinico.consultas add constraint sin_permiso_al_duplicar_310
  check (duplicada_de is distinct from '31000000-0000-0000-0000-000000000002'::uuid or not autoriza_paciente) not valid;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true) \g /dev/null
select public.duplicar_consulta('31000000-0000-0000-0000-000000000002') as copia \gset
select '310 nueva sin permiso desde la inserción (debe 1): ' || count(*) from public.consultas
 where id=:'copia' and duplicada_de='31000000-0000-0000-0000-000000000002'
 and autoriza_paciente is false and estado='borrador' and fecha=public.hoy_caracas()
 and medico_id='00000000-0000-0000-0000-0000000000a2' and trabajador_id='31000000-0000-0000-0000-000000000001'
 and conclusiones='Texto de prueba' and signos_vitales='{}'::jsonb;
select '310 el original conserva su decisión (debe 1): ' || count(*) from public.consultas
 where id='31000000-0000-0000-0000-000000000002' and autoriza_paciente is true and estado='cerrada';
select '310 mantiene control por invocador (debe 1): ' || count(*) from pg_proc
 where oid='public.duplicar_consulta(uuid)'::regprocedure and not prosecdef
 and not has_function_privilege('anon',oid,'EXECUTE') and has_function_privilege('authenticated',oid,'EXECUTE');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true) \g /dev/null
do $$
begin
  begin
    perform public.duplicar_consulta('31000000-0000-0000-0000-000000000002');
  exception
    when insufficient_privilege then return;
    when raise_exception then
      if sqlerrm = 'Consulta no encontrada o sin acceso.' then return; end if;
      raise;
  end;
  raise exception 'FALLA 310 RRHH duplicó una consulta clínica';
end $$;
reset role;
select '310 solo se creó el borrador autorizado (debe 1): ' || count(*) from clinico.consultas
 where duplicada_de='31000000-0000-0000-0000-000000000002';
rollback;
