# AGENTS.md — puerta de entrada para cualquier agente (Claude, Codex, Cursor, Copilot…)

Lee este archivo completo antes de tocar nada. Después lee, en este orden, lo que necesites de `docs/`.

## Orientación por diagnóstico y evaluación · 17 de diciembre de 2026

Distingue buscar un tema y activar una recomendación. Revisa los títulos completos del catálogo, la vigencia, la edad, el ámbito, los motivos y las alarmas en `src/lib/recomendaciones-diagnostico.ts`. Mantén el criterio médico separado del texto seleccionable en `src/lib/orientaciones-contextuales.ts`. Las hojas para la persona o su representante y las medidas funcionales de empresa tienen destinos diferentes. No deduzcas autorización de envío ni ajustes historias cerradas al cambiar una plantilla.

Verifica que las ediciones se aíslen por clave completa al guardar y al leer versiones. Prueba los contraejemplos de `scripts/pruebas/orientaciones-contextuales.test.mjs` y el banco de `scripts/verificar-prevencion.mjs` con datos sintéticos. Revisa las pantallas en tamaños pequeños y grandes y cada PDF final, incluidas las referencias. Mantén la ruta de ensayo deshabilitada en producción.

## Firma, próxima evaluación y teléfono de envío · 14 de diciembre de 2026

Para el flujo local lee [la guía de cierre y seguimiento](docs/cierre-y-seguimiento.md). La firma nueva se limita a la selección revisada de una consulta. Nunca copies un trazo previo. Comprueba aparte la voluntad de compartir resultados, la copia de asistencia sin datos clínicos, la fecha del control y el número de envío. Distingue un enlace preparado de la entrega efectiva.

## Continuidad y control de entrega · 13 de diciembre de 2026

Para alertas, protocolos de exposición, seguimiento laboral, mediciones y entrega al trabajador, consulta [Vigilancia preventiva](docs/vigilancia-preventiva.md). Conserva el alcance médico por empresa, la distinción entre envío y comunicación y el vínculo con la revisión firmada. Verifica 301–304 con datos sintéticos. Los umbrales del piloto siguen en evaluación.

Verifica el árbol de la rama frente al canal publicado. El acceso de desarrollo puede apuntar a otra rama. Trabaja en segundo plano y con datos de ensayo. Al cambiar el portal, prueba los filtros con más de 300 órdenes, el último segundo, dos empresas, permisos revocados y la recuperación de una copia pendiente. Contrasta el inventario fiscal y los hashes en ambos destinos. Registra versión, comprobaciones y pendientes en la bitácora privada.

## Firma presencial · 12 de diciembre de 2026

En /firma-presencial, comprueba el lienzo en vertical y horizontal, el giro con tinta, los controles y las tres solicitudes independientes. Conserva el formato del QR, la confirmación voluntaria, el borrado y el uso sin red. La ampliación se publicó en la integración 447. Verifica el archivo privado después de firmar y distingue la copia de impresión del envío automático. Consulta el estado en [pendientes](docs/pendientes.md).

## Interfaz y verificación · 11 de diciembre de 2026

La identidad de ZamorApp se comparte entre el navegador, la instalación móvil y Escritorio. Conserva el nombre técnico de la aplicación y su identificador de actualización. Al cambiar la marca comprueba el icono, el arranque de Windows, el acceso, la vista de botones, los portales, la agenda, los tres temas y una hoja de impresión. El tema automático se observa en la raíz. La preferencia es local por dispositivo.

## Evaluaciones de puesto · 12 de diciembre de 2026

Consulta [la guía de estudios](docs/estudios-preventivos.md) y prueba con datos sintéticos. Separa la matriz general de la NTP 330 y el cribado interno de los métodos publicados. Mantén los resultados psicosociales agregados y las imágenes fuera de los cuestionarios anónimos. Antes de cambiar un método, coteja versión, licencia, aplicación y pruebas de límites.

## Qué es esto
**zamorApp Ocupacional**: software de salud ocupacional multiempresa de **OcupaVida Salud Ocupacional** (Dr. Cesar Enrique Zamora, médico ocupacional en libre ejercicio, Maturín, Venezuela). Reemplaza al programa anterior «SAME» (Sistema Médico Integral, SQL Server). Cumple LOPCYMAT / INPSASEL.

- **Web** (Next.js 15 + Supabase) en Vercel: https://zamorapp-ocupacional.vercel.app — también es la app del **celular** (PWA).
- **Escritorio** «zamorApp Escritorio» (Tauri 2 + PostgreSQL portátil) para Windows: **local primero**, la nube respalda y sincroniza. Para Cesar, «la aplicación» = la de escritorio.
- **Base en la nube**: Supabase, proyecto `xgsoryzvyrsddgkxkzeb`.

## Mapa de documentos
| Archivo | Para qué |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Piezas, carpetas, base de datos, roles, escritorio local primero |
| [docs/flujo-de-trabajo.md](docs/flujo-de-trabajo.md) | Cómo se lleva un cambio de la idea a producción (revisiones, frase de aprobación, tandas) |
| [docs/despliegue.md](docs/despliegue.md) | Canales: Vercel (web), Supabase (migraciones), GitHub Actions (CI), publicación del escritorio |
| [docs/credenciales.md](docs/credenciales.md) | Dónde vive cada clave (sin valores), vencimientos, cuentas |
| [docs/reglas-y-errores.md](docs/reglas-y-errores.md) | Reglas fijas del dueño y errores que ya pasaron con su regla |
| [docs/pendientes.md](docs/pendientes.md) | Lo abierto a la fecha del último corte |
| [docs/punto-de-partida.md](docs/punto-de-partida.md) | Estado actual verificado y recetas de cada procedimiento (leer después de este archivo; se actualiza con cada tanda) |
| [docs/migrar-de-agente.md](docs/migrar-de-agente.md) | Cómo retoma el trabajo un agente nuevo en otro sistema |

## Reglas que no se negocian (resumen; detalle en docs/reglas-y-errores.md)
1. **SAME: solo lectura absoluta.** Nunca modificar, mover, borrar ni reconfigurar el programa `C:\Program Files (x86)\MediSoftware\Integral`, su base «Integral», SQL Server, sus accesos directos ni la fecha de Windows. Ningún script de este repo lo toca.
2. **winspiroPRO** (espirómetro, `C:\ERGOSPIR\winspiroPRO`): no instalar, mover ni modificar. Solo se intercambian archivos GDT.
3. **Nada se publica sin el «sí» de Cesar**, dado con una **frase propia de ese cambio** (p. ej. «sí firma»); un «sí» suelto no aprueba. Antes de pedirlo: revisión de seguridad y, si hay pantalla, revisión de diseño.
4. **Migración en producción ANTES de fusionar el código que la usa.** Verificarla en Supabase (incluida `supabase_migrations.schema_migrations`); un «listo» no prueba nada.
5. **Cada tanda que llega a `main` sale también en una versión nueva del escritorio.**
6. **Privacidad clínica**: RR. HH. nunca ve diagnósticos, grupo sanguíneo ni discapacidad. Cada rol ve solo lo suyo (RLS).
7. **Secretos nunca** en el código, el chat ni los documentos. El repo es **público**: en `docs/` nunca nombres de empresas cliente, trabajadores, montos ni datos de contacto.
8. **Solo planes gratuitos** (Vercel Hobby, Supabase Free, GitHub org gratis). Windows CI una vez por PR; agrupar fusiones (Vercel: 100 despliegues/día).
9. **Fechas**: zona `America/Caracas`; nunca `Date.now()` / `current_date` para fechas de negocio (usar `hoy_caracas()` / `ahora()`).
10. **Con Cesar**: español, frases cortas, sin jerga técnica, preguntas sí/no, pasos numerados (doble clic, frase exacta). Avisar ANTES lo que una versión todavía NO hace. Todo aviso tiene «Ignorar»; ninguna espera bloquea.

## Comprobaciones antes de empujar
```bash
npm ci && npx tsc --noEmit && npx eslint && npm run build          # web
PGHOST=... PGPORT=... PGUSER=postgres bash supabase/pruebas/correr.sh  # reglas de acceso (RLS) en un PostgreSQL local
node --test scripts/pruebas/*.test.mjs                               # pruebas de scripts
(cd escritorio && node --test --test-concurrency=1 pruebas/*.test.mjs) # puerta del escritorio (ver escritorio-linux.yml)
```
No ocultes el código de salida con `| tail`. Antes de empujar: `git status` vacío y `git show --stat HEAD`.

## Ramas y PR
- Una rama por cambio; PR contra `main`. `main` despliega solo la web (Vercel) y dispara el CI de Windows si toca `escritorio/` o migraciones.
- Las fusiones a `main` van en **tandas** (`union/tanda-N`) para gastar un solo despliegue.
- Migraciones: `supabase/migrations/AAAAMMDDNNNNNN_nombre.sql`, número mayor que la última aplicada en producción; cada una con su prueba en `supabase/pruebas/NNN_*.sql`.

## Norma permanente de acceso · 14 de diciembre de 2026

En web, móvil y Windows, incluida la base local, solo la cuenta titular verificada de cada organización puede ver o gestionar administración, cobros, archivos fiscales, usuarios, roles, invitaciones y permisos. Exigir la identidad autenticada, la organización, la membresía activa y el rol habilitado. Un cargo por sí solo nunca transfiere la titularidad. Ante datos incompletos, denegar el acceso administrativo. Conservar las funciones asistenciales de Enfermería por empresa. Los perfiles del portal acceden solo a la información laboral autorizada. No exponer historias clínicas ni diagnósticos por permisos de empresa o de descarga. Cualquier entrega excepcional requiere autorización específica del titular, alcance individual y un canal permitido.

Probar los controles en navegación, búsquedas, avisos, acciones, consultas, réplicas, archivos y exportaciones con datos sintéticos. Comprobar también otra organización, una cuenta del mismo cargo sin titularidad y la revocación. No incorporar identificadores de producción al código ni a las pruebas.
