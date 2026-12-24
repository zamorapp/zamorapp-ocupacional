begin;
reset role;
do $$
declare
 k text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 j uuid;
 t text;
 r jsonb;
 d jsonb:='{"nombres":"Prueba","apellidos":"Ejemplo","examenes":["Glicemia"]}';
begin
 insert into public.invitaciones_evaluacion(org_id,empresa,huella)
 values('10000000-0000-0000-0000-000000000001','Empresa ficticia',sha256(convert_to(k,'UTF8'))) returning id into j;
 assert public.pedido_invitado(k,'pedir',d) is null;
 assert public.pedido_invitado(k,'pedir',d||'{"tipo_evaluacion":"   "}') is null;
 d:=d||'{"tipo_evaluacion":"Preempleo","cargo":" Técnico ","departamento":"Taller"}';
 assert public.pedido_invitado(k,'pedir',d||jsonb_build_object('cargo',repeat('a',121))) is null;
 assert public.pedido_invitado(k,'pedir',d||'{"departamento":55}') is null;
 assert public.pedido_invitado(k,'pedir',d) is null;
 assert public.pedido_invitado(k,'pedir',d||'{"razon_social":"Prueba","rif":"incorrecto"}') is null;
 d:=d||'{"razon_social":"Empresa ficticia","rif":"J-00000000-0","telefono_empresa":"0000000000"}';
 t:=public.pedido_invitado(k,'pedir',d)->>'personal';
 assert t is not null;
 assert exists(select from public.invitaciones_evaluacion where id=j and rif='J-00000000-0');
 assert public.pedido_invitado(k,'ver','{}')=jsonb_build_object('empresa','Empresa ficticia','individual',false);
 assert public.pedido_invitado(k,'pedir',d||'{"razon_social":"Empresa ajena"}') is null;
 d:=d-'razon_social'-'rif'-'telefono_empresa';
 assert public.pedido_invitado(k,'pedir',d)->>'duplicado'='true';
 assert public.pedido_invitado(t,'ver','{}')=jsonb_build_object('empresa','Empresa ficticia','individual',true);
 assert public.pedido_invitado(t,'pedir',d) is null;
 r:=public.pedido_invitado(t,'completar',d||'{"cargo":"Otro","nacimiento":"1990-01-01","correo":"demo@example.invalid","cedula":"V0000000","direccion":"Ejemplo","telefono":"0000000000","acepto":true}');
 assert r->>'ok'='true';
 assert public.pedido_invitado(t,'ver','{}') is null;
 assert exists(select from public.pedidos_evaluacion where invitacion=j and tipo_evaluacion='Preempleo' and cargo='Técnico' and departamento='Taller' and datos is not null);
 foreach t in array array['Prevacacional','Postvacacional','Egreso','Otra evaluación de prueba'] loop
  assert public.pedido_invitado(k,'pedir',(d-'cargo'-'departamento')||jsonb_build_object('tipo_evaluacion',t,'nombres',t))->>'personal' is not null;
 end loop;
 update public.invitaciones_evaluacion set anulada=true where id=j;
 assert public.pedido_invitado(k,'ver','{}') is null;
end $$;
select '312 invitaciones y datos laborales (debe 1): 1';
rollback;
