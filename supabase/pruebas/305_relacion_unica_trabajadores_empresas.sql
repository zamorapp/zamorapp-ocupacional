-- Evitar que una bitácora cree otra vía de relación trabajador-empresa en PostgREST.
begin;
select 'Identificador propio para las restricciones (debe 1): ' || count(*)
from pg_constraint c where c.conrelid='clinico.restricciones_laborales'::regclass and c.contype='p'
  and pg_get_constraintdef(c.oid)='PRIMARY KEY (id)';
select 'Un solo evento por trabajador, empresa y versión (debe 1): ' || count(*)
from pg_constraint c where c.conrelid='clinico.restricciones_laborales'::regclass and c.contype='u'
  and pg_get_constraintdef(c.oid)='UNIQUE (trabajador_id, empresa_id, version)';
select 'Las dos claves externas siguen vigentes (debe 2): ' || count(*)
from pg_constraint c where c.conrelid='clinico.restricciones_laborales'::regclass and c.contype='f'
  and c.confrelid in ('public.empresas'::regclass,'public.trabajadores'::regclass) and c.convalidated;
select 'Sin tabla intermedia de PostgREST entre trabajadores y empresas (debe 0): ' || count(*)
from pg_constraint pk
join pg_constraint t on t.conrelid=pk.conrelid and t.contype='f' and t.confrelid='public.trabajadores'::regclass
join pg_constraint e on e.conrelid=pk.conrelid and e.contype='f' and e.confrelid='public.empresas'::regclass
where pk.contype='p' and pk.connamespace in ('public'::regnamespace,'clinico'::regnamespace)
  and pk.conkey @> t.conkey and pk.conkey @> e.conkey;
select 'La vista conserva los permisos del usuario y el identificador (debe 1): ' || count(*)
from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attname='id'
where c.oid='public.restricciones_laborales'::regclass and 'security_invoker=true'=any(c.reloptions)
  and not has_table_privilege('anon',c.oid,'select');
rollback;
