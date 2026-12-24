alter table public.invitaciones_evaluacion alter column vence set default (public.ahora()+interval '168 hours');
alter table public.pedidos_evaluacion alter column creado set default public.ahora();
