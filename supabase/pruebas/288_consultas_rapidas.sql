-- Una consulta rápida cuenta en salud y queda fuera de cobro y de la relación administrativa.
begin;
set local "request.jwt.claims" = '{"aal":"aal2"}';
set local "request.jwt.claim.sub" = '';
insert into auth.users (id,email) values ('28800000-0000-0000-0000-000000000001','medico-288@prueba.invalid');
insert into public.organizaciones(id,nombre,titular_administrativo_id) values ('28800000-0000-0000-0000-000000000100','Servicio ficticio','28800000-0000-0000-0000-000000000001');
insert into public.empresas(id,org_id,razon_social,rif) values
 ('28800000-0000-0000-0000-000000000110','28800000-0000-0000-0000-000000000100','Empresa ficticia','J-28801');
insert into public.miembros(org_id,usuario_id,rol,acceso_clinico) values
 ('28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000001','administrador',true);
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos,estado) values
 ('28800000-0000-0000-0000-000000000200','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000110',
  'V-2887410','Paciente','Ficticio','activo');
insert into clinico.consultas (id,org_id,empresa_id,trabajador_id,medico_id,estado,fecha,consulta_rapida) values
 ('28800000-0000-0000-0000-000000000301','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000110','28800000-0000-0000-0000-000000000200','28800000-0000-0000-0000-000000000001','cerrada',public.hoy_caracas(),true),
 ('28800000-0000-0000-0000-000000000302','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000110','28800000-0000-0000-0000-000000000200','28800000-0000-0000-0000-000000000001','cerrada',public.hoy_caracas(),false);
insert into clinico.diagnosticos (org_id,consulta_id,cie10,descripcion,origen,principal) values
 ('28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000301','Z71.1','Diagnóstico ficticio','comun',true);
insert into public.cobros (id,org_id,empresa_id) values
 ('28800000-0000-0000-0000-000000000500','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000110');
insert into public.cobro_items (cobro_id,org_id,consulta_id,descripcion) values
 ('28800000-0000-0000-0000-000000000500','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000302','Consulta ordinaria');
do $prueba$
begin
  begin
    update clinico.consultas set consulta_rapida=true where id='28800000-0000-0000-0000-000000000302';
    raise exception 'FALLA: cambió de categoría una consulta ya registrada en un cobro';
  exception when raise_exception then
    if sqlerrm not like 'Esta consulta ya forma parte%' then raise; end if;
  end;
end $prueba$;
set local role authenticated;
set local "request.jwt.claim.sub" = '28800000-0000-0000-0000-000000000001';
select 'la historia conserva ambas consultas (debe 2): ' || count(*) from public.consultas
 where trabajador_id='28800000-0000-0000-0000-000000000200';
select 'hay una consulta rápida en clínica (debe 1): ' || count(*) from public.consultas
 where trabajador_id='28800000-0000-0000-0000-000000000200' and consulta_rapida;
select 'administración lista solo la consulta ordinaria (debe 1): ' || count(*) from public.atenciones
 where trabajador_id='28800000-0000-0000-0000-000000000200' and id='28800000-0000-0000-0000-000000000302';
select 'administración omite la rápida (debe 0): ' || count(*) from public.atenciones
 where trabajador_id='28800000-0000-0000-0000-000000000200' and id='28800000-0000-0000-0000-000000000301';
select 'la morbilidad cuenta el diagnóstico de la rápida (debe 1): ' ||
  coalesce((select (x ->> 'casos')::integer from jsonb_array_elements(public.reporte_listado(
    'morbilidad','28800000-0000-0000-0000-000000000110',public.hoy_caracas(),public.hoy_caracas())) x
  where x ->> 'cie10'='Z71.1'),0);
select 'la vigilancia cuenta el diagnóstico de la rápida (debe 1): ' ||
  coalesce((public.reporte_vigilancia('28800000-0000-0000-0000-000000000110',public.hoy_caracas(),public.hoy_caracas())#>>'{morbilidad,total}')::integer,0);
do $prueba$
begin
  begin
    insert into public.cobro_items (cobro_id,org_id,consulta_id,descripcion) values
      ('28800000-0000-0000-0000-000000000500','28800000-0000-0000-0000-000000000100','28800000-0000-0000-0000-000000000301','Consulta rápida');
    raise exception 'FALLA: entró al cobro una consulta rápida';
  exception when raise_exception then
    if sqlerrm not like 'Esta consulta está marcada como rápida%' then raise; end if;
  end;
end $prueba$;
rollback;
