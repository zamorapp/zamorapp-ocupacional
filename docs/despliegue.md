# Despliegue y canales

## Web (Vercel)
- Proyecto `zamorapp-ocupacional` (plan Hobby). Solo `main` despliega (`vercel.json`: ramas sin vista previa). Límite: 100 despliegues/día → agrupar fusiones.
- Cada fusión a `main` despliega solo. Verificar que el despliegue quedó **verde** antes de decir «publicado».
- Manual alternativo desde la PC: `scripts/publicar-vercel.ps1` (requiere `npx vercel login`).
- Cron de Vercel: `/api/tasa-bcv` diario.
- Variables de entorno: en el panel de Vercel (ver credenciales.md).
- Para probar el correo a prestadores, configura el correo saliente y una clave aleatoria hexadecimal de 64 caracteres en `ZAMORAPP_PRESTADORES_LLAVE` en Vercel. Registra solo su huella SHA-256 en `clinico.clave_correo_remisiones`. Usa `ZAMORAPP_ENVIO_PRESTADORES=piloto` con `ZAMORAPP_PRESTADORES_ORG_PILOTO` y `ZAMORAPP_PRESTADORES_CORREO_PILOTO` para limitar las entregas a una organización ficticia y un buzón de prueba. Activa `ZAMORAPP_ENVIO_PRESTADORES=1` después de comprobar las entregas. Escritorio usa la nube con la sesión del usuario.

## Base (Supabase)
- Proyecto `xgsoryzvyrsddgkxkzeb`. Las migraciones de `supabase/migrations/` son la fuente de verdad.
- **Aplicar con PC**: PR «solo migración» → `main` → etiqueta `migraciones-AAAAMMDD-N` sobre ese commit (con `scripts/migraciones/preparar-etiqueta.mjs`, que llena `supabase/migraciones-aprobadas.json` con SHA-256) → Cesar ejecuta con doble clic el aplicador de la PC. El aplicador aborta si una pendiente es más vieja que la última aplicada.
- **Aplicar sin PC**: armar un `.sql` con `begin;` + migraciones exactas + `insert into supabase_migrations.schema_migrations (version, name) values (...) on conflict do nothing;` + `commit;` + `select 'LISTO';`. Cesar lo pega en el SQL Editor de Supabase y toca Run. Quitar `chr(13)` en parches por texto (el pegado llega con CRLF).
- Verificar después en solo lectura (lista de migraciones y objetos).
- Edge Function `respaldo-archivos`: se despliega una vez con la CLI de Supabase (`functions deploy --no-verify-jwt`).

## GitHub Actions (`.github/workflows/`)
| Workflow | Cuándo | Qué |
|---|---|---|
| `guardian.yml` | cada PR | Guardián de seguridad: `cambios` (numeración no menor que main), `cruces` (choques con otros PR), `catalogo` (base con todas las migraciones). No dar un `.sql` a Cesar hasta que «catalogo» esté verde |
| `impresion.yml` | cada PR | Pruebas de impresión (Chromium; las hojas salen más altas en CI que en local) |
| `escritorio-linux.yml` | cada push/PR | Pruebas baratas de base, puerta y compilación |
| `escritorio.yml` | a mano, al pedir revisión/«listo», y push a `main` con escritorio/migraciones | Prueba de humo Windows (~35 min): instala, abre, actualiza. Con `publicar=true` desde `main` publica la versión |
| `avisos-celular.yml` | cada hora | Respaldo de los latidos de pg_cron |
| `calentar.yml` | cada 5 min en horario laboral | Mantiene la web caliente |
| `mantenimiento.yml` | domingos | Borra ramas/artefactos/corridas viejas (opción «simular») |
| `vigilar-visitas.yml` | diario | Avisa quién visita el código público |

Lanzar Windows a mano: `gh workflow run escritorio.yml --ref <rama>`. Un push nuevo a un PR **no** lo relanza.

## Escritorio (Tauri)
1. Fusionar la tanda en `main`; esperar Windows verde si tocó escritorio/migraciones.
2. `gh workflow run escritorio.yml --ref main -f publicar=true`. La publicación tiene su propio grupo y no la cancelan los pushes.
3. El CI firma el instalador y sube la versión al repo público **`zamorapp/zamorapp-descargas`** (release + `latest.json`; actualización liviana si no cambian los componentes, `latest-completo.json` para autorreparar).
4. Verificar la release y `latest.json`. Escribir la nota de versión.
5. Cesar pulsa «Actualizar ahora» en el escritorio y confirma la versión en el título.

## Respaldos
- Diario desde la PC (`scripts/respaldo.ps1` → `respaldo.mjs`, tarea programada con `programar-respaldo.cmd`) a Documentos y Google Drive; resultado en la tabla `public.respaldos` (franja verde/amarilla/roja en Inicio).
- Restauración: `scripts/restaurar.mjs`; prueba semanal automática en un PostgreSQL temporal. En perfiles con verificación reforzada se prueba cada corte diario.

### Verificación reforzada de Windows

- Los dos instaladores incluyen los módulos de `escritorio/puerta`. Mantener fuera del instalador y del repositorio el perfil `%LOCALAPPDATA%\zamorApp\control-respaldo`, los datos, las claves y las copias. Una actualización o reinstalación en el mismo perfil conserva la vinculación si no se eliminan esos datos. La prueba de una copia no sustituye la prueba del respaldo siguiente.
- Para el alta en otro perfil, el titular debe configurar su tarea y la carpeta privada de Drive, comprobar sus permisos y seleccionar el mismo corte diario en Documentos y en `Mi unidad\<carpeta privada>\respaldos-zamorApp`. Desde la raíz, con su sesión de Windows, ejecutar `node scripts/indexar-referencias.mjs --activar "<ruta local al .json.gz>" "<ruta en Drive al mismo .json.gz>"`. No activar sobre un perfil existente. El alta coteja los dos archivos, registra las huellas de las carpetas y guarda el índice de las 16 relaciones. La marca del cliente de Drive no verifica los permisos de uso compartido.
- La tarea comprueba el destino, las dos copias, los adjuntos y la recuperación antes de renovar el índice. Si hay una discrepancia, poco espacio o memoria insuficiente, revisar el registro de la tarea y conservar las copias anteriores. En Escritorio, cada copia se restaura en aislamiento. Solo se completan referencias comprobables, sin credenciales, en el ensayo. Se verifican de nuevo estructura, filas, claves, adjuntos y archivos cifrados. La base activa no es destino de ninguna de estas restauraciones.

- En una operación dedicada (`zamorApp Respaldos/operacion-programada`), la carpeta de copias es la que contiene el repositorio de la tarea. Además de las dos carpetas, verificar la huella de la raíz de Drive, dos cortes históricos, el índice de archivos y el espacio antes de copiar. En perfiles antiguos completar la huella de la raíz solo tras comprobar la cuenta autorizada. Si falta, se conserva la copia local y no se elige otra cuenta.
- Un arreglo a un script de la PC no está hecho hasta que la PC corre esa versión.
