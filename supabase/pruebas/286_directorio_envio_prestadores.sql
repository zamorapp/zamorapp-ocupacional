\pset tuples_only on
begin;

insert into clinico.clave_correo_remisiones(huella) values (sha256(convert_to(repeat('a', 64), 'UTF8')));

insert into public.prestadores_examenes (id,org_id,nombre,correo) values
('28600000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Laboratorio ficticio','ordenes@example.invalid');

update clinico.consultas set estado='firmada',
  paraclinicos='[{"id":"hb","nombre":"Hemoglobina","resultado":""},{"id":"otro","nombre":"Examen ajeno","resultado":""}]'
where id in ('40000000-0000-0000-0000-00000000000a','40000000-0000-0000-0000-00000000000b');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true) \gset
do $$
begin
  perform public.preparar_remision_directorio('28600000-0000-0000-0000-00000000000a',
    '40000000-0000-0000-0000-00000000000a','28600000-0000-0000-0000-000000000001',array['hb']);
  perform public.preparar_remision_directorio('28600000-0000-0000-0000-00000000000b',
    '40000000-0000-0000-0000-00000000000b','28600000-0000-0000-0000-000000000001',array['hb']);
  if has_function_privilege('anon','public.tomar_correo_remision(uuid,text,uuid,text)','execute')
    or has_table_privilege('authenticated','clinico.clave_correo_remisiones','select') then
    raise exception 'La clave de envío o la función están expuestas';
  end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true) \gset
do $$ begin
  if exists(select from public.prestadores_examenes) then raise exception 'El portal vio el directorio'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true) \gset
do $$
declare
  orden jsonb;
  a constant uuid := '28600000-0000-0000-0000-00000000000a';
  b constant uuid := '28600000-0000-0000-0000-00000000000b';
  intento constant uuid := '28600000-0000-0000-0000-00000000000c';
  llave constant text := repeat('a', 64);
  destino constant text := 'ordenes@example.invalid';
begin
  begin
    perform public.tomar_correo_remision(a,destino,intento,repeat('b', 64));
    raise exception 'Una sesión clínica pudo tomar la orden con una clave incorrecta';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.tomar_correo_remision(b,destino,intento,llave);
    raise exception 'El médico obtuvo la orden de otra empresa';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.tomar_correo_remision(a,'otro@example.invalid',intento,llave);
    raise exception 'El correo cambió y la orden salió';
  exception when raise_exception then
    if sqlerrm not like 'Cambió el prestador%' then raise; end if;
  end;
  orden := public.tomar_correo_remision(a,destino,intento,llave);
  if orden->>'destino' is distinct from destino or orden->'examenes' is distinct from '["Hemoglobina"]'::jsonb
     or orden ?| array['resultado','diagnosticos','conclusiones'] then
    raise exception 'La orden no conservó el destino y la selección';
  end if;
  begin
    perform public.tomar_correo_remision(a,destino,gen_random_uuid(),llave);
    raise exception 'Se pudo reclamar la misma orden dos veces';
  exception when raise_exception then
    if sqlerrm not like 'Esta orden ya%' then raise; end if;
  end;
  if public.cerrar_correo_remision(a,intento,'enviado',repeat('b', 64))
    or public.cerrar_correo_remision(a,gen_random_uuid(),'enviado',llave)
    or not public.cerrar_correo_remision(a,intento,'enviado',llave) then
    raise exception 'El cierre no exigió el intento vigente';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
  perform public.tomar_correo_remision(b,destino,intento,llave);
  if not public.cerrar_correo_remision(b,intento,'por_confirmar',llave) then
    raise exception 'No quedó en revisión la entrega incierta';
  end if;
end $$;

reset role;
do $$ begin
  if not exists (select from clinico.remisiones_examenes
    where id='28600000-0000-0000-0000-00000000000a' and estado_correo='enviado' and enviada_en is not null
      and enviada_por='00000000-0000-0000-0000-0000000000a2' and correo_envio='ordenes@example.invalid')
  or not exists (select from clinico.remisiones_examenes
    where id='28600000-0000-0000-0000-00000000000b' and estado_correo='por_confirmar' and enviada_en is null) then
    raise exception 'Los envíos no reflejan lo que confirmó el servicio de correo';
  end if;
end $$;
select 'directorio, destinatario, envío sin duplicado y entrega por confirmar (debe 1): 1';
rollback;
