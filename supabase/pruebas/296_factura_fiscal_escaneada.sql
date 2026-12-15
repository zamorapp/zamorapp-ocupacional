\set ON_ERROR_STOP on
begin;
insert into public.cobros(id,org_id,empresa_id,estado,numero_factura_fiscal)
values
 ('60000000-0000-4000-8000-0000000000fa','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','emitida','F100'),
 ('60000000-0000-4000-8000-0000000000fb','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000b','emitida','F101');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
insert into storage.objects(bucket_id,name) values
 ('facturas-fiscales','10000000-0000-0000-0000-000000000001/60000000-0000-4000-8000-0000000000fa/60000000-0000-4000-8000-000000000010.pdf'),
 ('facturas-fiscales','10000000-0000-0000-0000-000000000001/60000000-0000-4000-8000-0000000000fb/60000000-0000-4000-8000-000000000011.pdf');
select public.registrar_factura_fiscal('60000000-0000-4000-8000-0000000000fa',
 '10000000-0000-0000-0000-000000000001/60000000-0000-4000-8000-0000000000fa/60000000-0000-4000-8000-000000000010.pdf');
select public.registrar_factura_fiscal('60000000-0000-4000-8000-0000000000fb',
 '10000000-0000-0000-0000-000000000001/60000000-0000-4000-8000-0000000000fb/60000000-0000-4000-8000-000000000011.pdf');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true);
select 'Respaldo fiscal privado (debe 0)',count(*) from public.facturas_fiscales;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select 'Sin destinatarios fiscales en el portal (debe 0)',count(*)
  from public.destinatarios_factura_fiscal('60000000-0000-4000-8000-0000000000fa');
do $$
declare
  factura uuid;
begin
  foreach factura in array array['60000000-0000-4000-8000-0000000000fa'::uuid,'60000000-0000-4000-8000-0000000000fb'::uuid] loop
    begin
      perform public.compartir_factura_fiscal(factura,array['00000000-0000-0000-0000-0000000000a3'::uuid]);
      raise exception 'FALLA: se compartió una factura con el portal';
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
-- Simular un permiso y un aviso guardados antes de restringir las facturas al equipo interno.
reset role;
insert into fiscal_privado.destinatarios(cobro_id,usuario_id) values
  ('60000000-0000-4000-8000-0000000000fa','00000000-0000-0000-0000-0000000000a3');
insert into public.notificaciones(org_id,usuario_id,empresa_id,titulo,enlace) values
  ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a3',
    '20000000-0000-0000-0000-00000000000a','Aviso anterior','/portal/facturas');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true);
select 'Permiso histórico sin acceso al respaldo (debe 0)',count(*) from public.facturas_fiscales;
select 'Permiso histórico sin acceso al archivo (debe 0)',count(*) from storage.objects where bucket_id='facturas-fiscales';
select 'Aviso histórico no visible (debe 0)',count(*) from public.notificaciones where enlace='/portal/facturas';
reset role;
update fiscal_privado.destinatarios set autorizado_en=public.ahora()-interval '13 months';
set local role authenticated;
select 'Acceso vencido (debe 0)',count(*) from public.facturas_fiscales;
select 'Descarga vencida (debe 0)',count(*) from storage.objects where bucket_id='facturas-fiscales';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select 'Respaldos internos conservados (debe 2)',count(*) from public.facturas_fiscales;
rollback;
