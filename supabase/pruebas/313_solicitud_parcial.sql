begin;
reset role;
do $$
declare
 k text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 j uuid;
 t text;
 d jsonb:='{"parcial":true,"nombres":"Prueba","examenes":[],"telefono":"0000000000"}';
begin
 insert into public.invitaciones_evaluacion(org_id,empresa,huella)
 values('10000000-0000-0000-0000-000000000001','Empresa ficticia',sha256(convert_to(k,'UTF8'))) returning id into j;
 assert public.pedido_invitado(k,'pedir','{"parcial":true,"examenes":[]}') is null;
 t:=public.pedido_invitado(k,'pedir',d)->>'personal';
 assert t is not null;
 assert public.pedido_invitado(t,'ver','{}')=jsonb_build_object('empresa','Empresa ficticia','individual',true);
 assert public.pedido_invitado(t,'completar',d) is null;
 assert public.pedido_invitado(t,'completar','{"parcial":true,"acepto":true,"apellidos":"Ejemplo"}')->>'ok'='true';
 assert public.pedido_invitado(t,'ver','{}') is null;
 assert exists(select from public.pedidos_evaluacion where invitacion=j and aportados->>'telefono'='0000000000' and datos->>'apellidos'='Ejemplo' and cardinality(examenes)=0);
 assert public.pedido_invitado(k,'pedir',d||'{"nombres":"Dos","razon_social":"Taller ejemplo","examenes":["Urea","Examen de orina"]}')->>'personal' is not null;
 assert exists(select from public.invitaciones_evaluacion where id=j and razon_social='Taller ejemplo' and rif is null);
end $$;
select '313 registros parciales (debe 1): 1';
rollback;
