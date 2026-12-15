-- Cuenta ficticia de Enfermería limitada a A, administración en otra organización.
-- Toda la prueba revierte sus datos. No se envían avisos ni documentos.
\pset tuples_only on
begin;
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
\set org '10000000-0000-0000-0000-000000000001'
\set a '20000000-0000-0000-0000-00000000000a'
\set b '20000000-0000-0000-0000-00000000000b'
\set paciente '30000000-0000-0000-0000-00000000000a'
\set adm '00000000-0000-0000-0000-0000000000a1'
\set enf '30700000-0000-0000-0000-000000000001'
\set otra '30700000-0000-0000-0000-000000000002'
\set servicio '30700000-0000-0000-0000-000000000003'
\set cobro '30700000-0000-0000-0000-000000000004'
\set consulta '30700000-0000-0000-0000-000000000005'
\set externa '30700000-0000-0000-0000-000000000006'
\set contacto '30700000-0000-0000-0000-000000000007'
\set horario '30700000-0000-0000-0000-000000000008'
insert into auth.users(id,email) values (:'enf','rol307@example.invalid');
insert into public.organizaciones(id,nombre,titular_administrativo_id) values (:'otra','Otra de prueba',:'enf');
insert into public.miembros(org_id,usuario_id,rol,empresas_permitidas)
values (:'org',:'enf','enfermeria',array[:'a'::uuid]),(:'otra',:'enf','administrador',null);
insert into public.servicios(id,org_id,nombre,precio_usd) values (:'servicio',:'org','Servicio de ensayo',1);
insert into public.servicios(org_id,nombre,precio_usd) values (:'otra','Servicio de ensayo 307',1);
insert into public.precios_empresa(org_id,empresa_id,servicio_id,precio_usd) values (:'org',:'a',:'servicio',1);
insert into public.tasas_bcv(org_id,fecha,tasa) values (:'org','2003-01-04',2);
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,fecha,estado)
values (:'consulta',:'org',:'a',:'paciente',public.hoy_caracas(),'cerrada');
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,fecha,estado,profesional_externo,precio_externo_usd)
values (:'externa',:'org',:'a',:'paciente',public.hoy_caracas(),'borrador','Profesional de ensayo',7);
insert into public.accesos(org_id,trabajador_id,consulta_id,usuario_id)
values (:'org',:'paciente',:'consulta',:'enf');
insert into public.cobros(id,org_id,empresa_id,estado,numero_factura_fiscal)
values (:'cobro',:'org',:'a','emitida','307');
insert into public.cobro_items(cobro_id,org_id,servicio_id,consulta_id,descripcion,precio_usd)
values (:'cobro',:'org',:'servicio',:'consulta','Prueba',1);
insert into public.empresa_contactos(id,org_id,empresa_id,nombre,telefono)
values (:'contacto',:'org',:'a','Contacto de ensayo','0000000');
insert into public.horario_atencion(id,org_id,dia,desde,hasta) values (:'horario',:'org',2,'09:00','11:00');
insert into public.notificaciones(org_id,usuario_id,empresa_id,titulo,enlace)
select :'org',:'enf',:'a','QA307',r from unnest(array['/facturacion','/portal/facturas','/configuracion/equipo','/envios',
  '/solicitudes','/empresas','/actividad-rrhh','/pacientes/importar','/atencion?dia=2026-12-14','/pacientes/ejemplo']) r;

insert into public.perfiles(id,nombre_completo,correo)
values ('00000000-0000-0000-0000-0000000000a2','Profesional de ensayo','profesional307@example.invalid')
on conflict(id) do update set correo=excluded.correo;
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,medico_id,estado,fecha)
values ('30700000-0000-0000-0000-000000000032',:'org',:'a',:'paciente','00000000-0000-0000-0000-0000000000a2','firmada',public.hoy_caracas()-1);

set local role authenticated;
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'Enfermería no ve la ficha ni el correo del firmante (debe 0): ' || count(*) from public.perfiles
  where id='00000000-0000-0000-0000-0000000000a2';
select 'Enfermería identifica al profesional de su ámbito (debe 1): ' || count(*) from public.firmantes_consultas
  where id='00000000-0000-0000-0000-0000000000a2' and nombre_completo is not null;
select 'los nombres clínicos no exponen otras columnas (debe 0): ' || count(*) from information_schema.columns
  where table_schema='public' and table_name='firmantes_consultas' and column_name not in ('id','nombre_completo');
select 'el impreso autorizado recupera los datos profesionales mínimos (debe 1): ' || count(*)
  from public.profesional_de_documento('consulta','30700000-0000-0000-0000-000000000032') p
 where p.nombre_completo is not null and not (to_jsonb(p) ?| array['correo','telefono','firma_url','sello_url']);
select 'recupera la firma del mismo documento (debe 1): ' || count(*)
  from public.firma_de_documento('consulta','30700000-0000-0000-0000-000000000032');
select 'Enfermería no lee el registro de accesos (debe 0): ' || count(*) from public.accesos where consulta_id=:'consulta';
select 'sin facturación ni envíos (debe 0): ' || (public.puede_facturar(:'org') or public.puede_enviar(:'org'))::int;
select 'sin baremo (debe 0): ' || count(*) from public.servicios where id=:'servicio';
select 'sin precios de la empresa (debe 0): ' || count(*) from public.precios_empresa where servicio_id=:'servicio';
select 'sin tasas BCV (debe 0): ' || count(*) from public.tasas_bcv where org_id=:'org';
select 'sin cobros (debe 0): ' || count(*) from public.cobros where org_id=:'org';
select 'sin renglones (debe 0): ' || count(*) from public.cobro_items where org_id=:'org';
select 'sin pagos (debe 0): ' || count(*) from public.cobro_pagos where org_id=:'org';
select 'sin archivos fiscales (debe 0): ' || count(*) from public.facturas_fiscales where org_id=:'org';
select 'sin enlaces de facturación (debe 0): ' || count(*) from public.atenciones where id=:'consulta' and cobro_id is not null;
select 'sin relación de facturación (debe 0): ' || count(*) from public.relacion_mensual(:'a',public.hoy_caracas(),public.hoy_caracas());
select 'sin contactos de facturación (debe 0): ' || count(*) from public.empresa_contactos where id=:'contacto';
select 'otras organizaciones conservan sus permisos (debe 1): ' || count(*) from public.servicios where org_id=:'otra' and nombre='Servicio de ensayo 307';
select 'solo avisos de atención (debe 2): ' || count(*) from public.notificaciones where titulo='QA307';
select 'lectura clínica intacta (debe 2): ' || count(*) from public.consultas where id in (:'consulta',:'externa') and precio_externo_usd is null;
select 'sin acceso a empresa B (debe 0): ' || count(*) from public.consultas where empresa_id=:'b';
select 'sin baremo en la réplica (debe 0): ' || (sync.filas_visibles('public.servicios',array[:'servicio'::uuid]) ? :'servicio')::int;
select 'sin importe externo en la réplica (debe 1): ' || ((sync.fila_visible('clinico.consultas',:'externa')->>'precio_externo_usd') is null)::int;
select 'horario visible (debe 1): ' || count(*) from public.horario_atencion where id=:'horario';
with cambios as (update public.horario_atencion set minutos=20 where id=:'horario' returning id)
select 'sin cambiar horario (debe 0): ' || count(*) from cambios;
with cambios as (update public.servicios set precio_usd=2 where id=:'servicio' returning id)
select 'sin cambiar tarifa (debe 0): ' || count(*) from cambios;
do $$ begin
  perform public.inactivar_trabajadores(array['30000000-0000-0000-0000-00000000000a'::uuid],public.hoy_caracas());
  raise notice 'FALLA: enfermería inactivó personal';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.aplicar_nomina(null,'20000000-0000-0000-0000-00000000000a','QA','[]','[]',array[]::uuid[],null);
  raise notice 'FALLA: enfermería actualizó una nómina';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update public.trabajadores set estado='inactivo' where id='30000000-0000-0000-0000-00000000000a';
  raise notice 'FALLA: enfermería cambió el estado administrativo de la ficha';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into public.cobros(org_id,empresa_id) values ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a');
  raise notice 'FALLA: enfermería emitió un cobro';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform precio_externo_usd from clinico.consultas where id='30700000-0000-0000-0000-000000000006';
  raise notice 'FALLA: enfermería pudo leer el precio sin pasar por la vista';
exception when insufficient_privilege then null; end $$;
select 'sin obtener la tarifa desde la función (debe 1): ' || (clinico.importe_autorizado(:'externa') is null)::int;
insert into public.atenciones_enfermeria(org_id,empresa_id,trabajador_id,tipo,motivo)
values (:'org',:'a',:'paciente','otro','Atención de prueba 307');
select 'atención de enfermería disponible (debe 1): ' || count(*) from public.atenciones_enfermeria
 where org_id=:'org' and empresa_id=:'a' and motivo='Atención de prueba 307';

select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select 'administración conserva el servicio (debe 1): ' || count(*) from public.servicios where id=:'servicio';
select 'administración conserva cobro y relación (debe 1): ' || count(*) from public.relacion_mensual(:'a',public.hoy_caracas(),public.hoy_caracas())
 where consulta_id=:'consulta' and factura='307';
select 'administración conserva el enlace de cobro (debe 1): ' || count(*) from public.atenciones where id=:'consulta' and cobro_id=:'cobro';
select 'administración conserva contactos (debe 1): ' || count(*) from public.empresa_contactos where id=:'contacto';
select 'el titular ve el importe (debe 1): ' || count(*) from public.consultas where id=:'externa' and precio_externo_usd=7;
select 'réplica del titular conserva importe (debe 1): ' || ((sync.fila_visible('clinico.consultas',:'externa')->>'precio_externo_usd')::numeric=7)::int;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true) \g /dev/null
do $$ begin
  update clinico.consultas set precio_externo_usd=45 where id='30700000-0000-0000-0000-000000000006';
  raise notice 'FALLA: médico cambió el importe externo';
exception when insufficient_privilege then null; end $$;
select 'médico ve la consulta sin el importe (debe 1): ' || count(*) from public.consultas where id=:'externa' and precio_externo_usd is null;
select 'réplica del médico sin importe (debe 1): ' || ((sync.fila_visible('clinico.consultas',:'externa')->>'precio_externo_usd') is null)::int;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',true) \g /dev/null
select 'RR. HH. no accede a firmantes clínicos (debe 0): ' || count(*) from public.firmantes_consultas;
select 'RR. HH. no obtiene el perfil del documento (debe 0): ' || count(*)
  from public.profesional_de_documento('consulta','30700000-0000-0000-0000-000000000032');
select 'RR. HH. sin baremo (debe 0): ' || count(*) from public.servicios where org_id=:'org';
select 'RR. HH. sin precios (debe 0): ' || count(*) from public.precios_empresa where org_id=:'org';
select 'RR. HH. sin tasas BCV (debe 0): ' || count(*) from public.tasas_bcv where org_id=:'org';
select 'RR. HH. sin archivo fiscal (debe 0): ' || count(*) from public.facturas_fiscales where org_id=:'org';
select 'RR. HH. con orden laboral sin factura ni cobro (debe 1): ' || count(*)
 from public.relacion_mensual(:'a',public.hoy_caracas(),public.hoy_caracas())
 where consulta_id=:'consulta' and factura is null and nota_cobro is null and estado_cobro is null;
-- Un usuario antes autorizado conserva únicamente los avisos permitidos por su rol actual.
reset role;
insert into public.notificaciones(org_id,usuario_id,empresa_id,titulo,enlace)
select :'org','00000000-0000-0000-0000-0000000000a3',:'a','Portal QA 307',r
 from unnest(array['/portal/facturas','/facturacion','/actividad-rrhh','/portal/ordenes','/configuracion/usuarios','/solicitudes']) r;
set local role authenticated;
select 'RR. HH. conserva las órdenes y descarta avisos internos (debe 1): ' || count(*) from public.notificaciones
 where titulo='Portal QA 307';
reset role;
insert into public.avisos_push_clave(org_id,clave_hash)
 values(:'org',sha256(convert_to(repeat('t',40),'UTF8')))
 on conflict (org_id) do update set clave_hash=excluded.clave_hash;
insert into public.suscripciones_push(org_id,usuario_id,endpoint,p256dh,auth)
 values (:'org',:'enf','https://push.example.invalid/307',repeat('p',87),repeat('a',22));
set local role authenticated;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select 'aviso de cita en A (debe 1): ' || count(*) from public.suscripciones_para_aviso(:'a',repeat('t',40),'/atencion')
 where endpoint='https://push.example.invalid/307';
select 'sin aviso de otra empresa (debe 0): ' || count(*) from public.suscripciones_para_aviso(:'b',repeat('t',40),'/atencion')
 where endpoint='https://push.example.invalid/307';
select 'sin aviso de gestión al celular (debe 0): ' || count(*) from public.suscripciones_para_aviso(:'a',repeat('t',40),'/solicitudes')
 where endpoint='https://push.example.invalid/307';
select 'cliente anterior sin envíos ambiguos (debe 0): ' || count(*) from public.suscripciones_para_aviso(:'a',repeat('t',40))
 where endpoint='https://push.example.invalid/307';
-- Se ensaya cada rol sin la identidad titular, incluidos dos roles elevados.
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
select set_config('request.jwt.claims','{"aal":"aal2"}',true) \g /dev/null
create temp table perfiles307 on commit drop as
select gen_random_uuid() id, rol from unnest(enum_range(null::public.rol_usuario)) rol;
grant select on perfiles307 to authenticated;
insert into auth.users(id,email) select id, rol::text || '307@example.invalid' from perfiles307;
insert into public.miembros(org_id,usuario_id,rol,empresas_permitidas)
select :'org',id,rol,case when rol in ('gerente_empresa','trabajador','supervisor','delegado_prevencion','auditor','enfermeria')
                         then array[:'a'::uuid] end
from perfiles307;

set local role authenticated;
do $roles$
declare
  p record;
  org uuid := '10000000-0000-0000-0000-000000000001';
  admin uuid := '00000000-0000-0000-0000-0000000000a1';
begin
  for p in select * from perfiles307 loop
    perform set_config('request.jwt.claim.sub',p.id::text,true);
    if public.es_titular_administrativo(org) or public.es_admin(org) or public.puede_facturar(org)
      or public.puede_enviar(org) or public.puede_gestionar_especialistas(org)
      or exists (select from public.miembros where org_id=org and usuario_id<>p.id)
      or exists (select from public.miembros_con_correo())
      or exists (select from public.servicios where org_id=org)
      or exists (select from public.empresa_contactos where org_id=org)
      or exists (select from public.cobros where org_id=org)
      or exists (select from public.atenciones where org_id=org)
      or exists (select from public.invitaciones where org_id=org) then
      raise exception 'FALLA acceso administrativo para %',p.rol;
    end if;
    if exists (select from public.accesos where org_id=org) then
      raise exception 'FALLA % lee la auditoría de accesos',p.rol;
    end if;
    if not exists (select from public.miembros where org_id=org and usuario_id=p.id) then
      raise exception 'FALLA el usuario % no conserva su propia sesión',p.rol;
    end if;
    update public.miembros set activo=false where org_id=org and usuario_id=admin;
    if found then raise exception 'FALLA % desactiva a otra persona',p.rol; end if;
    update public.miembros set activo=false where org_id=org and usuario_id=p.id;
    if found then raise exception 'FALLA % se concede edición de roles',p.rol; end if;
    begin
      perform public.agregar_miembro('admin@x','medico',null);
      raise exception 'FALLA % pudo agregar miembros',p.rol;
    exception when insufficient_privilege then null; end;
  end loop;
end $roles$;
select 'todos los roles conservan solo su propia cuenta sin titularidad (debe 1): 1';

select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select 'el titular sí ve el acceso registrado (debe 1): ' || count(*) from public.accesos where consulta_id=:'consulta';
do $titular$
declare
  org uuid := '10000000-0000-0000-0000-000000000001';
  medico uuid := '00000000-0000-0000-0000-0000000000a2';
begin
  begin
    update public.organizaciones set titular_administrativo_id=medico where id=org;
    raise exception 'FALLA cambio de titular desde la app';
  exception when insufficient_privilege then null; end;
  begin
    update public.miembros set rol='administrador' where org_id=org and usuario_id=medico;
    raise exception 'FALLA otro administrador por ascenso';
  exception when insufficient_privilege then null; end;
  begin
    perform public.agregar_miembro('medA@x','administrador',null);
    raise exception 'FALLA otro administrador desde RPC';
  exception when insufficient_privilege then null; end;
  begin
    update public.miembros set activo=false where org_id=org and usuario_id=auth.uid();
    raise exception 'FALLA desactivación del titular';
  exception when insufficient_privilege then null; end;
end $titular$;
with desactivado as (
  update public.miembros set activo=false
  where org_id=:'org' and usuario_id in (select id from perfiles307 where rol='administrador') returning id
)
select 'el titular desactiva otras cuentas administrativas (debe 1): ' || count(*) from desactivado;
reset role;
rollback;
