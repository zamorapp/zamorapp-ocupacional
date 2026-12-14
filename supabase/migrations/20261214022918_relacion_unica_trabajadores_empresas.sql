-- Si ambas referencias son parte de la clave primaria, PostgREST interpreta esta
-- bitácora como otra relación entre trabajadores y empresas (PGRST201).
-- Se mantienen las dos referencias y la unicidad clínica del historial.
alter table clinico.restricciones_laborales
  add column id uuid not null default gen_random_uuid(),
  drop constraint restricciones_laborales_pkey,
  add constraint restricciones_laborales_pkey primary key (id),
  add constraint restricciones_laborales_version_unica unique (trabajador_id,empresa_id,version);

select public.vistas_al_dia();
notify pgrst, 'reload schema';
