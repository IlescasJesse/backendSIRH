# Changelog

Versiones generadas automáticamente al hacer push (ver VERSIONADO.md). Las entradas anteriores al versionado automático (hasta la primera versión de abajo) son un resumen.

## v2.18.0 — 2026-12-30 · MENOR

- Registrar N/A como ocupante anterior en las plazas de nueva creación — Jesse Ilescas (`8d2f54c`)
- Agregar Estatus por vencer y la consulta de quincenas del año anterior en incidencias y permisos — Jesse Ilescas (`d6661fc`)
- Aplicar las bajas programadas al día siguiente de su fecha — Jesse Ilescas (`f7fb62b`)
- Separar por año incidencias, permisos, justificantes y respaldos para el cierre 2026 — Jesse Ilescas (`ba5f2c3`)

## v2.17.0 — 2026-12-30 · MENOR

- Agregar script para cargar el CALENDARIO del año nuevo (cierre 2026) — Jesse Ilescas (`54f4758`)

## v2.16.0 — 2026-12-29 · MENOR

- Validar CP fiscal contra catálogo SAT y actualizar catálogos de CP desde administración — Jesse Ilescas (`51b69da`)

## v2.15.0 — 2026-12-22 · MENOR

- Nuevo tipo de permiso extraordinario para la generación de reportes, conforme al ticket #TEC-SIS-0053 — Isidro Noé Salvador Jiménez (`ea9b8fd`)

## v2.14.2 — 2026-12-15 · ARREGLO

- Correción a la función de generación del reporte de cumpleaños, para que el reporte ahora se genere en archivo word y ya no en archivo excel — Isidro Noé Salvador Jiménez (`b7dd34a`)

## v2.14.1 — 2026-12-14 · ARREGLO

- Correción en el formato del reporte de cumpleaños, relacionado con el ticket #TEC-SIS-0042 — Isidro Noé Salvador Jiménez (`445c213`)

## v2.14.0 — 2026-12-14 · MENOR

- Nueva función para generar el reporte en excel de cumpleaños de acuerdo si es para estructura con excepción de ICEO o para la subsecretaría de planeación conforme a los solicitado en el ticket #TEC-SIS-0042 — Isidro Noé Salvador Jiménez (`3a3b651`)

## v2.13.8 — 2026-12-10 · ARREGLO

- Correción para que al generar el reporte personalizado de la plantilla obtenga datos de acuerdo a la fecha de nacimiento sin importar el año, es decir, que busque por meses o días de acuerdo al ticket #TEC-SIS-0042 — Isidro Noé Salvador Jiménez (`06de83a`)

## v2.13.7 — 2026-12-08 · ARREGLO

- Correción en la impresión de gafetes ya que al momento de generar los gafetes y la información del campo de alergías es extensa solo se mostraba en una sola linea y no es multiples, conforme al ticket #TEC-SIS-0036 — Isidro Noé Salvador Jiménez (`2e343de`)

## v2.13.6 — 2026-12-08 · ARREGLO

- Cambios realizados para obtener las adscripciones superiores de la adscripcion del empleado y devolver dicha información cuando se consulte el perfil de incidencias, conforme a lo solicitado en el ticket #TEC-SIS-0033 — Isidro Noé Salvador Jiménez (`eda3e11`)

## v2.13.5 — 2026-12-07 · ARREGLO

- Cambios realizados para que no muestre la percepción de API tanto al consultar el perfil como al generar los reportes si el empleado se encuentra dentro de la colección PERSONAL_SIN_API — Isidro Noé Salvador Jiménez (`c3ebbc8`)

## v2.13.4 — 2026-11-18 · ARREGLO

- Correción para que cuando se generen las tarjetas de asistencia se muestre correctamente el área conforme al ticket solicitado #TEC-SIS-0024, y se añadio el nuevo permiso en las rutas para que usuarios de personal puedan modificar el estatus laboral del empleado — Isidro Noé Salvador Jiménez (`6d35962`)

## v2.13.3 — 2026-11-13 · ARREGLO

- Crear los talones de la primera quincena el día 13 a las 06:00 — Jesse Ilescas (`d266ce3`)

## v2.13.2 — 2026-11-12 · ARREGLO

- Dejar trabajar a los administradores durante el mantenimiento — Jesse Ilescas (`4a1e0b6`)

## v2.13.1 — 2026-11-12 · ARREGLO

- Pedir PIN de administrador para generar los talones del retroactivo — Jesse Ilescas (`2233853`)

## v2.13.0 — 2026-11-12 · MENOR

- Agregar generación de talones del retroactivo y mejorar la identificación del empleado en talones — Jesse Ilescas (`cb17ab6`)

## v2.12.4 — 2026-11-12 · ARREGLO

- Identificar al empleado por su nombre cuando no se lee el número del talón — Jesse Ilescas (`3c925c6`)

## v2.12.3 — 2026-11-12 · ARREGLO

- Avisar en la entrega rápida cuando el talón es de un empleado dado de baja — Jesse Ilescas (`0b8b752`)

## v2.12.2 — 2026-11-12 · ARREGLO

- Correción para a función de modificar la fecha de vacaciones para que ahora se pueda modificar el total de días de vacaciones del empleado — Isidro Noé Salvador Jiménez (`e75e6dc`)

## v2.12.1 — 2026-11-11 · ARREGLO

- Mejorar la lectura de talones con impresión tenue y la verificación de quincena por periodo — Jesse Ilescas (`b99b5fa`)

## v2.12.0 — 2026-11-11 · MENOR

- Agregar entrega de talones por escaneo de varias hojas con verificación de quincena — Jesse Ilescas (`444e395`)

## v2.11.4 — 2026-11-11 · ARREGLO

- Guarda las imágenes de talones en GridFS en lugar de base64 dentro del documento — Jesse Ilescas (`ce0c8e7`)

## v2.11.3 — 2026-11-10 · ARREGLO

- Alinea los estados de talones con el front y regresa campos del perfil — Jesse Ilescas (`0e762cf`)

## v2.11.2 — 2026-11-10 · ARREGLO

- Renumera los talones viejos del cron en vincular_persona.js — Jesse Ilescas (`ebb24aa`)

## v2.11.1 — 2026-11-10 · ARREGLO

- Separa $set y $push en la carga del Excel de talones — Jesse Ilescas (`a740160`)

## v2.11.0 — 2026-11-10 · MENOR

- Agrega préstamo y regreso por lote y corrige seguridad en talones de pago — Jesse Ilescas (`f000442`)
- Restringe CORS al origen HTTPS del servidor en app.js — Jesse Ilescas (`c5a31ae`)

## v2.10.3 — 2026-11-10 · ARREGLO

- Correción a funciones para entregar los talones de pago — Isidro Noé Salvador Jiménez (`0b2d858`)

## v2.10.2 — 2026-11-09 · ARREGLO

- Solución a detalle para no hacer requerido las observaciones al momento de agregar un segundo empleo al empleado — Isidro Noé Salvador Jiménez (`4e0e725`)

## v2.10.1 — 2026-11-09 · ARREGLO

- Agregación de validaciones para añadir un segundo empleo y comentar los códigos relacionados al módulo de talón de pago — Isidro Noé Salvador Jiménez (`8906d4d`)

## v2.10.0 — 2026-11-09 · MENOR

- Nuevas funciones para guardar la información de un segundo empleo al empleado, así como la función para generar el reporte de empleados que tienen ese segundo empleo conforme a lo requerido en el ticket #TEC-SIS-0022 — Isidro Noé Salvador Jiménez (`631750b`)

## v2.9.2 — 2026-11-05 · ARREGLO

- Cambios realizados para mostrar la delegación a la que se encuentra afiliado el empleado, nombre de su delegado y la fecha de afiliación en el reporte de la plantilla xlsx conforme a lo solicitado en el ticket #TEC-SIS-0021 — Isidro Noé Salvador Jiménez (`5fc38f4`)

## v2.9.1 — 2026-10-29 · ARREGLO

- Cambios para que en el reporte de licencias activas se muestren nuevos campos, como lo son: proyecto, descripción del puesto y nombre de quien se encuentra cubriendo la licencia actualmente — Isidro Noé Salvador Jiménez (`432f157`)

## v2.9.0 — 2026-10-29 · MENOR

- Nueva función para realizar la entrega de talones de pago, así como realizar el prestamo del talón de pago — Isidro Noé Salvador Jiménez (`9053b23`)

## v2.8.0 — 2026-10-28 · MENOR

- Agrega poner plaza en litigio y nombre limpio del ocupante anterior en personal — Jesse Ilescas (`0fcedbe`)

## v2.7.1 — 2026-10-28 · ARREGLO

- Permite asignar tarjeta a personal con LISTA DE ASISTENCIA en control de asistencia — Jesse Ilescas (`985393d`)

## v2.7.0 — 2026-10-28 · MENOR

- Agrega estatus LISTA DE ASISTENCIA sin tarjeta en control de asistencia — Jesse Ilescas (`9b37cb2`)

## v2.6.0 — 2026-10-28 · MENOR

- Agrega opción de reincorporar al ocupante anterior en término de litigio — Jesse Ilescas (`b710a40`)

## v2.5.0 — 2026-10-28 · MENOR

- Permite apagar Agenda y separar bases temporales por ambiente en configuración — Jesse Ilescas (`e3445e0`)
- Agrega término de litigio para reactivar plazas con clave 105 en personal — Jesse Ilescas (`4b06f1e`)
- Agrega avisos globales y modo mantenimiento controlados desde el monitor — Jesse Ilescas (`0e2955c`)

## v2.4.1 — 2026-10-19 · ARREGLO

- Correción para que al momento de modificar la información de un empleado si no viene la fecha de nacimiento, fecha de ingreso o fecha de nombramiento no guarde como valor null y elimine el valor que ya se tiene en la BD — Isidro Noé Salvador Jiménez (`e0c5120`)

## v2.4.0 — 2026-10-16 · MENOR

- Nueva función para generar el reporte de la plantilla con los campos solicitados para los usuarios del módulo de recepción de permisos económicos — Isidro Noé Salvador Jiménez (`3b205f8`)

## v2.3.1 — 2026-10-16 · ARREGLO

- Correción de error al consultar el perfil unificado de los empleados de nombramiento tanto central como foráneo — Isidro Noé Salvador Jiménez (`7283921`)

## v2.3.0 — 2026-10-16 · MENOR

- Agregar función para comparar el excel de nómina con la información de la BD y encontrar las diferencias que existan para generar un excel con dicha información — Isidro Noé Salvador Jiménez (`7f5d1ef`)

## v2.2.0 — 2026-10-15 · MENOR

- Agregar función para la impresión de la ficha técnica del empleado — Isidro Noé Salvador Jiménez (`53c6a6d`)

## v2.1.2 — 2026-10-12 · ARREGLO

- Cambios para generar el reporte perzonalizado de acuerdo a nuevos filtros y mostrar ciertos campos en el excel generado — Isidro Noé Salvador Jiménez (`8ae9372`)

## v2.1.1 — 2026-10-12

- Restaurar `/api/personal/getEmployees` para la sincronización de SIAST, protegida con el permiso `SVC-SIAST` (también en `/getinternalInformation`) — Jesse Ilescas (`aa738cd`)

## v2.1.0 — 2026-10-12

- Portal de Documentos Digitales: constancias CAD/CNI, firmantes, destinatarios, delegaciones sindicales, perfil de firmante y verificación pública por folio — Jesse Ilescas
- Login con Cloudflare Turnstile opcional (`TURNSTILE_ACTIVO`) y modo sin internet; `JWT_SECRET` obligatorio; CORS acepta `FRONTEND_URL` — Jesse Ilescas
- Respaldos: rutas configurables de mysqldump/mongodump y no se borran respaldos si uno falla; `GET /api/version` — Jesse Ilescas

## v2.0.0 — 2026-10-08 (en producción hasta el 2026-10-12)

Resumen desde v1.0.0 (detalle completo en `git log v1.0.0..v2.0.0`):

- Migración al servidor dev-finanzas (julio 2026) e implementación de seguridad por permisos en todas las rutas (septiembre 2026) — Isidro Noé Salvador Jiménez, Jesse Ilescas
- Usuarios de incidencias pueden ver permisos extraordinarios (TEC-SIS-0011); número exterior con `#`; baja inmediata cuando la fecha ya pasó — Isidro Noé Salvador Jiménez
- Reporte de plantilla por área retroactivo desde respaldos diarios — Jesse Ilescas
- Reportes de personal con vacaciones, vacantes con propuestas pendientes y permisos extraordinarios — Isidro Noé Salvador Jiménez
- Cálculo de vacaciones e ISR, cuota sindical, tarjetas y gafetes de comisionados, historial de plazas — Isidro Noé Salvador Jiménez

## v1.0.0 — 2024-12-27

- Primer back de SIRH en servidor: consulta, altas, bajas y plazas — Jesse Ilescas, Isidro Noé Salvador Jiménez
