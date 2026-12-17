# Reglas fijas y errores que ya pasaron

## Ensayos aislados de permisos en Windows · 17 de diciembre de 2026

El primer banco local de permisos heredó anotaciones del banco web. Faltaron las rutas relativas de las migraciones y la salida de psql apuntó a un dispositivo de Unix. En un nuevo ensayo se confundieron tres descripciones de fallos esperados con el marcador literal `FALLA`.

Partir de una base sintética limpia por conjunto. Resolver las inclusiones desde la raíz, adaptar únicamente las redirecciones en copias desechables y comprobar los errores del cliente, los códigos de salida y cada «debe N» según `supabase/pruebas/correr.sh`. En Windows conservar el acceso a PowerShell en la ruta de las pruebas de puertos. Comprobar que el servidor y los temporales se cierren al terminar.

## Fichas con el mismo comienzo de clave · 17 de diciembre de 2026

La clave de una hoja de seguimiento era el prefijo de otra más específica. El filtro por prefijo corto podía incorporar cambios del segundo tema al guardar una versión del primero. Identificar la hoja por el prefijo de catálogo más largo terminado en guion y comprobarlo al guardar y al leer. Mantener separadas las ediciones del paciente. Probar todos los pares de claves solapadas del catálogo, las señales de alarma y los datos de prueba con versiones guardadas anteriormente.

## Relaciones del historial y lista de pacientes · 13 de diciembre de 2026

La prueba instalada detectó PGRST201 al abrir Pacientes. Una clave primaria compuesta de una bitácora incluía las referencias a trabajador y empresa y PostgREST la interpretó como otra relación entre ambas tablas. Conservar las referencias y la unicidad de cada versión mediante UNIQUE, con un identificador propio como clave primaria. Comprobar las consultas anidadas en ambos sentidos con PostgREST, la prueba 305 y las aperturas en Windows.

## Reglas fijas de Cesar
- **SAME** solo lectura absoluta (programa, accesos, registro, base «Integral», SQL Server, fecha de Windows). Consultas pequeñas, una a la vez, con ≥ 1 GB de RAM libre. Si algo del SAME falla: diagnosticar solo leyendo y pedir su sí.
- **winspiroPRO**: no instalar, mover ni modificar; no usar el CD. Solo archivos GDT.
- **PC de Cesar**: nunca editar en vivo; probar aparte y publicar completo.
- Solo planes gratuitos hasta que Cesar decida cobrar/pagar. Si se agotan los minutos de Actions, trasladar el repo a la otra cuenta (avisar antes).
- RR. HH. no ve diagnósticos, grupo sanguíneo ni discapacidad. Documentos para empresa se revisan por diagnóstico. Bitácora sin datos de salud. Firma y sello solo de Cesar.
- Enfermería solo lee las consultas del médico; sus signos van en su propia atención; ve solo su empresa.
- Todo aviso tiene «Ignorar». Toda espera tiene salida. Ningún paso bloquea por datos faltantes.
- Funciones siempre con botón visible (lo escondido no existe para Cesar). Listas con filtro Desde/Hasta, no límite de días.
- Todo lo que se acumula se autolimpia; listas con «Quitar» (≠ borrar del sistema).
- Cambios visuales grandes: vista previa antes del sí.
- Hojas de imprimir: tema claro; `@page` general con casillas de margen vacías (si no, Chrome mete la fecha en el PDF). Fecha de impresión: hoy por defecto, editable; en el PDF no sale ninguna otra fecha.
- Datos de la organización (RIF, dirección, teléfono, cuentas) en Configuración › Organización, nunca en el código.
- Cobros: tasa BCV del día del pago.
- Médicos del SAME solo como «Nombre (histórico)». Órdenes de laboratorio e imagen separadas.
- Cesar habla por voz: interpretar («casa blanca» = tasa BCV; «Sub Base» = Supabase; «NIH» = NIOSH; «sanción» = sesión; «imposible» = «¿es posible?»). Preguntas sin «?» = pregunta de estado.
- **Puerta para agentes (18-nov)**: ningún correo ni archivo sale sin la aprobación de Cesar, uno por uno. Las notas de cobro del agente usan la tasa BCV del día de la factura y llevan siempre el texto «Pagos a la tasa del BCV de la fecha de pago». Un trabajador solo se mueve de empresa si Cesar lo pide y lo aprueba. Historias y diagnósticos: solo en borrador y bajo su tutela (él emite, firma y sella cuando decida; si no pide ayuda, él evalúa solo). Los informes de vigilancia llevan un análisis natural, al estilo de Cesar, y él siempre los firma.

## Errores → regla
| Error | Regla |
|---|---|
| Se adivinó la causa («fue el internet» y era caché) | Decir «lo reviso» y confirmar con datos |
| Explicar botones de memoria («Gestión» era un título, no botón) | Verificar en el código o la web real, con la ruta exacta |
| Código publicado antes de su migración (#310) | Migración aplicada y verificada ANTES de fusionar |
| Migración entregada fuera de orden (922 antes de 919–921) | Confirmar el orden frente a las pendientes |
| `.sql` sin insert en `schema_migrations` (922/927) | Todo `.sql` para pegar: `begin`/`commit`, insert `on conflict do nothing`, `select 'LISTO'`; verificar también `schema_migrations` |
| Parche por texto no encontró la función (CRLF) | Quitar `chr(13)` de ambos lados y probar el `.sql` en CRLF |
| «Publicado» antes de Vercel verde | Esperar el despliegue verde |
| Pedir la frase antes del SÍ de Analizar (#323) | Primero Analizar, luego la frase |
| Frase de Cesar no llegó al que fusiona | Adjuntar siempre la frase original al paso de fusión |
| Shas mal reportados | Solo `git rev-parse HEAD` comprobado con `git ls-remote` |
| update/delete «guardó» pero RLS lo bloqueó | `.update()`/`.delete()` con `.select("id")` y error visible si vuelve vacío |
| `DELETE requires a WHERE clause` (pg_safeupdate) | Nunca DELETE/UPDATE sin WHERE en funciones |
| Choques de numeración entre PR | Reservar número antes de crear archivos; el guardián `cambios` rechaza números menores que el máximo de main |
| Vista pública congelada tras columna nueva | `select public.vistas_al_dia();` + prueba 163 |
| Unión con `--ours` borró pruebas | Unir hunk por hunk y comparar con la rama del autor |
| `current_user` en SECURITY DEFINER | Usar `auth.uid()` / `auth.role()` / `session_user` |
| Dato editado en la nube que la PC no refresca | Todo dato que lea el escritorio necesita refresco |
| `git stash` entre `add` y `commit` perdió cambios (#335) | No usar stash ahí; `git status` vacío y `git show --stat HEAD` antes de empujar |
| Impresión distinta en CI (Chromium 141) y local (153) | Dejar ≥ 20 % de hoja libre en local; nunca `page: nombre` |
| `Date.now()` / fechas UTC | Fechas de negocio en America/Caracas |
| RPC de lectura `volatile` tumbó el escritorio sin internet | Lecturas `stable`/`immutable`; una carga nunca lanza por un dato de apoyo |
| Descarga larga sin avance visible | Toda acción larga muestra avance y anota resultado en `arranque.log` |
| Pruebas de la puerta en paralelo se pisaron | `node --test --test-concurrency=1` |
| Diálogo nuevo al cerrar rompió la prueba de humo | Actualizar `PulsarSalida` (UI Automation) en la prueba de humo |
| Enlaces públicos sin aviso; push «enviado» que nadie vio (12-nov) | Todo enlace público avisa al abrir (sin vistas previas: `es_vista_previa`) y al completar con `public.avisar_enlace()`; cada aparato confirma con `/api/avisos/acuse` y la campana avisa si deja de confirmar; el escritorio repite cada aviso nuevo como aviso de Windows |
| Un clic afuera cerraba la ventana y se perdía lo escrito; tras otra ventana (WhatsApp, vista previa) la app quedaba sin clics | Base `components/ui/dialog.tsx`: ninguna ventana se cierra al tocar afuera; X, «Cancelar» y Escape preguntan «¿Desea cerrar?» si queda algo escrito; guardián que devuelve los clics a la página. «Cancelar» siempre con `<DialogClose asChild>` (nunca `setAbierto(false)` directo) |
| Llave de la puerta «pegada» dos veces y el archivo seguía vacío (18-nov) | La llave solo se muestra una vez al crearla; antes de crear otra, leer el portapapeles con PowerShell (`Get-Clipboard`), escribir el archivo **sin BOM** y comprobar solo la cola contra la tarjeta. La llave nunca se muestra en el chat |
| Confirmar una depuración de 76 personas se quedó «dando vueltas» en el celular (18-nov) | La acción aplicaba por grupos en serie y moría por el límite de la nube (~8 s): los lotes grandes van en **una sola llamada** a la base. Se aplicó a mano por SQL (`aplicar_nomina` + `cerrar_depuracion_nomina` con el JWT del dueño en la sesión). Arreglo de raíz: `aplicar_depuracion_nomina` (migración 970000, PR #395) |
| El globo de aviso de Windows no abría nada al tocarlo (18-nov) | tauri-plugin-notification en Windows solo reporta el clic mientras el globo está visible: cada aviso del escritorio se repite como **tarjeta fija dentro de la app** con «Revisar» (navega al enlace del aviso) e «Ignorar» (PR #396) |
| CI Linux falló de golpe en `npm ci`: onnxruntime-node 1.21.0 pide un binario CUDA que ya no existe (404) (17-nov) | `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` en el paso `npm ci` de los workflows Linux (escritorio-linux.yml, impresion.yml) |
| psql en Windows rechazaba la URL si las opciones iban detrás; `\g /dev/null` mostraba error pero sí ejecutaba (18-nov) | psql: las opciones (`-v ON_ERROR_STOP=1 -1 -f archivo.sql`) van ANTES de la URL; el error cosmético de `\g` no anula la ejecución. Aplicar SQL a producción con la clave cifrada del respaldo (ver docs/credenciales.md), descifrándola dentro del proceso, sin imprimirla nunca |
| Las pruebas de migraciones fallaban en Windows por archivos `.sql` guardados en CRLF (18-nov) | `scripts/migraciones/aprobadas.mjs` normaliza CRLF→LF al leer (`leerMigracion`); todo script que compare texto de un `.sql` hace lo mismo |
| El CI de Windows de main cayó por una prueba que afirmaba sobre una re-comprobación en vuelo (19-nov) | Si el código dispara algo sin `await` (lecturas de la puerta no bloquean), la prueba espera la promesa (`nubeObj.comprobando`) antes de afirmar; una prueba que falla a mitad deja estado sucio y tumban las siguientes en cascada |
| Al reimprimir después de corregir la consulta se podía abrir una hoja sin la firma original | Presentar el PDF de la revisión firmada, comprobar titularidad y alcance al abrir y rotular por separado los anexos posteriores. No trasladar una firma entre revisiones o pacientes. |
| Una lista parcial podía parecer la historia entera | Comprobar total exacto, ids únicos, empresa y período. Excluir borradores y bloquear la emisión si un anexo elegido falla. Distinguir un diagnóstico ausente de una evaluación revisada como sana. |
| Una columna nueva de consultas no se podía leer al volver a guardar | Actualizar explícitamente la vista clínica protegida y probar guardar, reabrir y quitar la nota sin ampliar los permisos de lectura económica o de los portales. |
