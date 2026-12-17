-- Solo datos sintéticos, en la base de pruebas.
\pset tuples_only on
begin;
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
insert into public.trabajadores (id,org_id,empresa_id,cedula,nombres,apellidos)
select ('31100000-0000-0000-0000-00000000000'||i)::uuid,'10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a','31100'||i,'Prueba','Control' from generate_series(1,2) i;
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,medico_id,fecha,estado)
select ('31100000-0000-0000-0000-00000000001'||i)::uuid,'10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-00000000000a', ('31100000-0000-0000-0000-00000000000'||i)::uuid,
  '00000000-0000-0000-0000-0000000000a2',public.hoy_caracas()-2,'cerrada' from generate_series(1,2) i;
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,medico_id,fecha,estado)
values ('31100000-0000-0000-0000-000000000020','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a',
  '31100000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a2',public.hoy_caracas(),'borrador');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true) \g /dev/null
do $$
declare
  control uuid := '31100000-0000-0000-0000-000000000020';
  anterior uuid := '31100000-0000-0000-0000-000000000011';
  d jsonb := '[{"cie10":"Z00","descripcion":"Ensayo","principal":true,"origen":"comun"}]';
  datos jsonb := jsonb_build_object('tipo','sucesiva','seguimiento_dx',jsonb_build_object(
    'fuente',jsonb_build_object('id',anterior,'revision',1,'fecha',public.hoy_caracas()-2,'revisada',true),
    'notas','[{"clave":"[\"Z00\",\"Ensayo\"]","texto":"Evolución ficticia"}]'::jsonb));
begin
  perform public.guardar_consulta(control,datos,d,null,null,false);
  perform public.guardar_consulta(control,'{"tipo":"sucesiva"}',d,null,null,false);
  if (select seguimiento_dx from public.consultas where id=control) is distinct from datos->'seguimiento_dx' then
    raise exception 'FALLA 311 el guardado anterior alteró las notas';
  end if;
  begin
    perform public.guardar_consulta(control,jsonb_set(datos,'{seguimiento_dx,fuente,id}','"31100000-0000-0000-0000-000000000012"'),d,null,null,false);
    raise exception 'FALLA 311 se vinculó otra persona';
  exception when raise_exception then
    if sqlerrm not like 'Revisa la consulta de origen%' then raise; end if;
  end;
  begin
    perform public.guardar_consulta(control,jsonb_set(datos,'{seguimiento_dx,fuente,revision}','77'),d,null,null,false);
    raise exception 'FALLA 311 se aceptó una revisión que no existe';
  exception when raise_exception then
    if sqlerrm not like 'Revisa la consulta de origen%' then raise; end if;
  end;
  perform public.guardar_consulta(control,'{"tipo":"sucesiva","seguimiento_dx":null}',d,null,null,false);
  if (select seguimiento_dx from public.consultas where id=control) is not null then raise exception 'FALLA 311 no borra nota'; end if;
  perform public.guardar_consulta(control,datos,d,null,null,false);
end $$;
select '311 no cambia el origen (debe 1): '||count(*) from public.consultas
 where id='31100000-0000-0000-0000-000000000011' and seguimiento_dx is null and estado='cerrada';
select '311 mantiene un solo diagnóstico (debe 1): '||count(*) from public.diagnosticos where consulta_id='31100000-0000-0000-0000-000000000020';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true) \g /dev/null
select '311 sin acceso de RRHH a notas (debe 0): '||count(*) from public.consultas
 where id='31100000-0000-0000-0000-000000000020' and seguimiento_dx is not null;
rollback;
