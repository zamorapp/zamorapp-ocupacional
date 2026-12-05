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
do $$
begin
  begin
    perform public.compartir_factura_fiscal('60000000-0000-4000-8000-0000000000fb', array['00000000-0000-0000-0000-0000000000a3'::uuid]);
    raise exception 'FALLA: acceso de otra empresa permitido';
  exception when raise_exception then
    if sqlerrm <> 'Uno de los destinatarios no tiene una sesión activa en esta empresa.' then raise; end if;
  end;
end $$;
select public.compartir_factura_fiscal('60000000-0000-4000-8000-0000000000fa',array['00000000-0000-0000-0000-0000000000a3'::uuid]);
select public.compartir_factura_fiscal('60000000-0000-4000-8000-0000000000fa',array['00000000-0000-0000-0000-0000000000a3'::uuid]);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true);
select 'Solo factura compartida (debe 1)',count(*) from public.facturas_fiscales;
select 'Solo archivo compartido (debe 1)',count(*) from storage.objects where bucket_id='facturas-fiscales';
select 'Aviso único (debe 1)',count(*) from public.notificaciones where enlace='/portal/facturas';
reset role;
update fiscal_privado.destinatarios set autorizado_en=public.ahora()-interval '13 months';
set local role authenticated;
select 'Acceso vencido (debe 0)',count(*) from public.facturas_fiscales;
select 'Descarga vencida (debe 0)',count(*) from storage.objects where bucket_id='facturas-fiscales';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select 'Respaldos internos conservados (debe 2)',count(*) from public.facturas_fiscales;
rollback;
