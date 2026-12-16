-- El permiso de entrega es específico de cada atención. El permiso del
-- original nunca debe llegar a existir en la fila nueva, ni durante el INSERT.
-- Conservar el propietario, los permisos, el reloj anclado y las comprobaciones
-- de acceso de la RPC ya instalada. No cambiar consultas existentes.
do $migracion$
declare
  objeto regprocedure := 'public.duplicar_consulta(uuid)'::regprocedure;
  definicion text := pg_get_functiondef(objeto);
  anterior constant text := 'o.autoriza_paciente, o.sano, o.informe_libre, o.potencial_discapacidad, o.discapacidad_nota, o.id)';
  nuevo constant text := 'false, o.sano, o.informe_libre, o.potencial_discapacidad, o.discapacidad_nota, o.id)';
begin
  if (select prosecdef from pg_proc where oid = objeto)
     or strpos(definicion, 'select * into o from public.consultas') = 0
     or strpos(definicion, 'public.hoy_caracas()') = 0
     or strpos(definicion, 'autoriza_paciente, sano, informe_libre, potencial_discapacidad, discapacidad_nota, duplicada_de)') = 0 then
    raise exception 'Revisar la definición y el acceso de duplicar_consulta antes de aplicar este cambio.';
  end if;
  if strpos(definicion, nuevo) > 0 and strpos(definicion, 'o.autoriza_paciente') = 0 then
    return;
  end if;
  if strpos(definicion, anterior) = 0
     or strpos(replace(definicion, anterior, ''), 'o.autoriza_paciente') <> 0
     or length(definicion) - length(replace(definicion, anterior, '')) <> length(anterior) then
    raise exception 'La cláusula de duplicación del permiso no coincide con la esperada.';
  end if;
  execute replace(definicion, anterior, nuevo);
end
$migracion$;
