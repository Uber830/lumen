# Lumen backend (FastAPI)

La API de Lumen. Es la dueña de la autenticación, la autorización y de cada
regla de negocio: el navegador solo habla con este servicio.

Postgres es el almacén de datos y el backend se conecta a él directamente con
asyncpg. El material del catálogo y los archivos de la aplicación (avatares,
escudos, contenido de curso y entregas de tareas) se guardan en el disco del
servidor: el backend los sube y los sirve, y el chat y las notificaciones se
actualizan con un flujo de eventos (SSE) en `GET /v1/events`.

- [Arranque rápido](#arranque-rápido)
- [Layout](#layout)
- [Endpoints](#endpoints)
- [Autenticación](#autenticación)
- [Esquema y migraciones](#esquema-y-migraciones)
- [Pruebas](#pruebas)
- [Convenciones](#convenciones)

---

## Arranque rápido

```sh
# 1. La base de datos, desde la raíz del repositorio
./scripts/dev-db.sh up
#    imprime: postgresql://postgres:postgres@127.0.0.1:55440/lumen_dev

# 2. La configuración
cp .env.example .env
#    pega la DATABASE_URL que imprimió el paso anterior y rellena
#    JWT_SECRET:  python -c "import secrets; print(secrets.token_urlsafe(48))"

# 3. Las dependencias y el servidor
uv sync --extra dev
uv run lumen-api            # http://localhost:8010
```

`lumen-api` es el script de `pyproject.toml`; arranca en el puerto **8010**
(8000 lo usa la pila de EduSuite en esta máquina) y acepta `--reload`:

```sh
uv run uvicorn app.main:app --reload --port 8010
```

Comprobación de que está vivo:

```sh
curl http://localhost:8010/ready
```

`/ready` devuelve 503 si a la base le falta el esquema: es la forma rápida de
ver que las migraciones no se aplicaron.

### Variables de entorno

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | la cadena de conexión de Postgres (obligatoria) |
| `JWT_SECRET` | firma los tokens de acceso (obligatoria) |
| `CORS_ALLOWED_ORIGINS` | orígenes permitidos, separados por comas |
| `COOKIE_DOMAIN` | solo si el frontend y la API viven en subdominios distintos |
| `PLATFORM_STORAGE_DIR` | la carpeta del material del catálogo (por defecto `backend/var/materiales`), cuando el destino es el disco |
| `UPLOADS_DIR` | la carpeta de los archivos de la aplicación (por defecto `backend/var/archivos`), cuando el destino es el disco |
| `STORAGE_PROVIDER` | dónde viven los archivos: `local` (el disco) o `azure` (un contenedor de Blob Storage) |
| `AZURE_STORAGE_ACCOUNT` | la cuenta del almacén de blobs |
| `AZURE_STORAGE_CONTAINER` | el contenedor (por defecto `lumen`) |
| `AZURE_STORAGE_CONNECTION_STRING` | las credenciales; vacío usa la identidad del proceso |
| `LOGIN_RATE_LIMIT_ATTEMPTS`, `LOGIN_RATE_LIMIT_WINDOW_SECONDS` | la puerta del login (5 por minuto) |
| `LOGIN_LOCK_THRESHOLD`, `LOGIN_LOCK_MINUTES` | el bloqueo de la cuenta (10 fallos, 15 min) |

El resto está en `.env.example`, comentado.

---

## Layout

```
app/
  main.py            FastAPI app, middleware, manejadores de errores
  config.py          Pydantic settings (env)
  deps.py            dependencias de FastAPI (sesión, contexto, roles)
  academics/         períodos, cursos, materias, asignaciones, matrículas
  auth/
    dependencies.py  verificación del JWT y dependencia del usuario actual
    operations.py    cuentas, autenticación, sesiones, contraseñas
    router.py        los endpoints de acceso
    schemas.py       modelos de petición y respuesta
    attempts.py      la traza de intentos: rate limit y bloqueo
  chat/              conversaciones, miembros, mensajes
  content/           el material que un docente publica en un curso
  core/
    access.py        los permisos por curso-materia
    context.py       el RequestContext: quién llama y qué puede hacer
    pagination.py    el sobre de las listas
    permissions.py   los permisos (puerto de los helpers SQL)
    security.py      hash de contraseñas Argon2id
    storage.py       el almacén de archivos en disco (bucket y ruta)
    tokens.py        emisión de tokens de acceso y de refresco
    errors.py        excepciones del dominio y su mapeo HTTP
    events.py        el hub de eventos: quién está suscrito a qué
  db/
    base.py          DeclarativeBase y helpers de columnas
    enums.py         enums que reflejan los tipos enum de Postgres
    models/          un módulo por dominio
    session.py       engine async, session factory, dependencia get_db
    schema_check.py  la verificación del esquema al arrancar
  evaluations/       las evaluaciones escritas y sus intentos
  events/            el flujo de eventos del usuario (SSE)
  files/             la subida y la descarga de los archivos de la aplicación
  grades/            las notas que registra un docente
  health.py          las sondas /health y /ready
  icfes/             el ciclo de intento del banco y la autoría
  notifications/     las notificaciones dentro de la app
  platform/          lo que hace el equipo de plataforma (dar de alta colegios)
  plans/             el catálogo de planes
  school/            la API del administrador de colegio
  schools/           el perfil de cada colegio
  site/              el contenido editable del sitio público
  subscriptions/     el plan del colegio y sus entitlements
  tasks/             las tareas y sus entregas
  users/             invitaciones y operaciones de identidad
migrations/          migraciones SQL de este proyecto
seeds/               datos semilla de este proyecto
alembic/             andamiaje para el diff de esquema (el esquema vive en SQL)
tests/               la suite de pytest (support/, unit/ y api/)
Dockerfile           imagen de producción multi-etapa
```

---

## Endpoints

### Salud

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | sonda de vida |
| GET | `/ready` | sonda de disponibilidad (base de datos + esquema) |

### Acceso

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/auth/login` | cambiar el usuario y el PIN por una sesión |
| POST | `/v1/auth/refresh` | cambiar un refresh token por un par nuevo |
| POST | `/v1/auth/logout` | revocar un refresh token |
| GET | `/v1/auth/me` | el contexto de sesión del llamador |
| PATCH | `/v1/auth/me` | actualizar el perfil |
| POST | `/v1/auth/me/avatar` | cambiar el avatar |
| POST | `/v1/auth/forgot-password` | iniciar el flujo de restablecimiento |
| POST | `/v1/auth/reset-password` | poner una contraseña nueva con un token |

**No hay registro público.** Quien quiera usar Lumen habla con el equipo de
plataforma; el alta la hace `POST /v1/platform/schools` (solo `platform_admin`),
que devuelve el colegio con los datos de acceso de su administrador cuando el
equipo ya sabe quién lo va a manejar.

### Sitio público

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/public/site` | el copy, las cifras y el catálogo de la landing |

### Plataforma

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/platform/schools` | crear un colegio, con su administrador si el equipo ya lo conoce (solo plataforma) |
| POST | `/v1/platform/schools/{id}/admin` | darle un administrador a un colegio y sus datos de acceso (solo plataforma) |
| GET | `/v1/platform/metrics` | las cifras del panel global: red, comunidad y catálogo |
| GET | `/v1/platform/catalog-options` | los catálogos cerrados: tipos, áreas, grados y planes |
| GET | `/v1/platform/catalog` | el catálogo editorial, con filtros y paginación |
| GET | `/v1/platform/catalog/{id}` | un material con sus archivos, su acceso y su historial |
| POST | `/v1/platform/catalog` | crear un material en borrador |
| PATCH | `/v1/platform/catalog/{id}` | editar los metadatos (no el estado ni el acceso) |
| DELETE | `/v1/platform/catalog/{id}` | borrar un material (solo en borrador) |
| POST | `/v1/platform/catalog/{id}/status` | publicar, archivar o desarchivar |
| PUT | `/v1/platform/catalog/{id}/schools` | reemplazar los colegios con acceso |
| POST | `/v1/platform/catalog/{id}/schools` | darle acceso a más colegios, sin quitarlo a nadie |
| POST | `/v1/platform/uploads` | subir un archivo del catálogo |
| GET | `/v1/platform/files/{file_id}` | descargar un archivo del catálogo |
| DELETE | `/v1/platform/uploads/{file_id}` | quitar un archivo subido y no usado |
| GET | `/v1/platform/schools` | los colegios de la red, con su cobertura |
| GET | `/v1/platform/schools/{id}` | un colegio y su cobertura, pieza por pieza |
| PUT | `/v1/platform/schools/{id}/materials/{material_id}` | encender o apagar una pieza para un colegio |
| GET | `/v1/platform/case-options` | los catálogos cerrados del escritorio: niveles, estados y canales |
| GET | `/v1/platform/cases` | los casos de soporte, con filtros y paginación |
| GET | `/v1/platform/cases/{id}` | un caso con su conversación y los movimientos de la plataforma |
| POST | `/v1/platform/cases/{id}/messages` | responder un caso |
| POST | `/v1/platform/cases/{id}/resolve` | cerrar un caso |
| GET | `/v1/platform/audit` | la traza de los eventos críticos |

### Académico

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/v1/academics/periods` | los períodos académicos del colegio |
| PATCH/DELETE | `/v1/academics/periods/{id}` | actualizar o borrar un período |
| GET/POST | `/v1/academics/courses` | los cursos del colegio, con sus conteos |
| PATCH/DELETE | `/v1/academics/courses/{id}` | actualizar o borrar un curso |
| GET/POST | `/v1/academics/subjects` | las materias del colegio |
| PATCH/DELETE | `/v1/academics/subjects/{id}` | actualizar o borrar una materia |
| GET/POST | `/v1/academics/course-subjects` | las materias que se ofrecen en un curso |
| PATCH/DELETE | `/v1/academics/course-subjects/{id}` | actualizar o quitar una materia de un curso |
| GET/POST | `/v1/academics/teacher-assignments` | las asignaciones de docentes |
| PATCH/DELETE | `/v1/academics/teacher-assignments/{id}` | actualizar o quitar una asignación |
| GET/POST | `/v1/academics/student-enrollments` | las matrículas de estudiantes |
| PATCH/DELETE | `/v1/academics/student-enrollments/{id}` | actualizar o quitar una matrícula |
| GET | `/v1/academics/members` | los miembros del colegio, con su perfil |

### Usuarios, colegios y planes

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/users/invitations` | crear un usuario + perfil + membresía |
| POST | `/v1/users/bulk-upload` | hasta 500 invitaciones en una llamada |
| GET | `/v1/users/memberships` | las membresías activas del llamador |
| PATCH | `/v1/users/memberships/{id}` | cambiar el rol o revocar una membresía |
| POST | `/v1/users/memberships/{id}/activation-link` | un enlace nuevo para un miembro sin activar |
| GET | `/v1/schools/me` | el colegio del llamador, con su marca |
| PATCH | `/v1/schools/me` | actualizar la marca del colegio |
| POST | `/v1/schools/me/logo` | subir el escudo del colegio |
| GET | `/v1/plans` | el catálogo de planes |

### Suscripciones, contenido y evaluación

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/subscriptions` | el plan del colegio y sus entitlements |
| POST | `/v1/icfes/simulations/{id}/attempts` | empezar un intento (sin respuestas) |
| POST | `/v1/icfes/attempts/{id}/finalize` | entregar, calificar y guardar |
| GET | `/v1/icfes/comparisons` | los agregados por simulación (docente) |
| GET/POST/PATCH/DELETE | `/v1/content/items` | el material de un curso-materia |
| GET/POST/PATCH/DELETE | `/v1/tasks` | las tareas y sus entregas |
| GET/POST/PATCH/DELETE | `/v1/grades` | las notas |
| GET/POST/PATCH/DELETE | `/v1/evaluations` | las evaluaciones y sus intentos |
| GET/POST/PATCH/DELETE | `/v1/chat/conversations` | el chat |

### Eventos

Un solo flujo por navegador: el backend avisa lo que le pasa al usuario y el
cliente vuelve a pedir a la API lo que cambió. El evento dice **qué pasó**,
no qué es, así que lo que se muestra siempre viene de la API.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/events` | el flujo `text/event-stream` de lo que le pasa al llamador |
| GET | `/v1/events/status` | cuántas conexiones tiene abiertas el llamador |

Los eventos se publican **después del commit** de la transacción que los
origina, así que el cliente nunca pide una fila que todavía no existe.

### Archivos

Los archivos viven detrás de un adaptador (`app/storage`): el disco del
servidor (`local`) o un contenedor de Azure Blob Storage (`azure`). El backend
los guarda, los sirve y es el único que decide quién puede verlos: los avatares
y los escudos son públicos, el material de una materia y las entregas de una
tarea son de su colegio.

El destino lo dice `STORAGE_PROVIDER`. El disco de un App Service es efímero
(lo que se sube se pierde al reiniciar la instancia), así que un despliegue en
la nube usa el almacén de blobs. El camino es siempre el mismo: la interfaz
de `app/storage` (escribir, leer, borrar, mover) y una implementación por
destino, así que cambiar de proveedor no toca ni a los routers ni al catálogo
ni a las claves que ya están guardadas.

Con `azure`, las credenciales son las del proceso: la identidad gestionada del
App Service (con el rol *Storage Blob Data Contributor* sobre la cuenta) o una
cadena de conexión, si se define `AZURE_STORAGE_CONNECTION_STRING`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/files/task-submissions/{task_id}` | subir la entrega de una tarea |
| POST | `/v1/files/class-content/{course_subject_id}` | subir el material de una materia |
| GET | `/v1/files/{bucket}/{path}` | descargar un archivo |

En la base se guarda **una ruta relativa** (`avatars/<usuario>/avatar-123.png`),
nunca una dirección: el frontend la resuelve contra el API. El avatar y el
escudo entran por sus propios endpoints (`POST /v1/auth/me/avatar` y
`POST /v1/schools/me/logo`) y acaban en el mismo almacén.

### Colegio

La API del administrador de colegio. El prefijo es el del proyecto
(`/v1/...`), no el `/api/school` del documento de diseño. **El colegio
del llamador se deduce siempre de la sesión**: el cliente nunca envía
un `school_id`, y un llamador de otro colegio recibe un 404.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/school/me` | el contexto del administrador: su colegio, su rango y sus permisos |

`GET /v1/school/me` devuelve `permissions: string[]`: la lista de lo que
el rango del administrador puede hacer. **El frontend no decide
permisos: los recibe.** Un administrador principal tiene la lista
completa; uno secundario no tiene `periods.close`, `admins.manage`,
`customization.write` ni `reports.read`.

La marca del colegio es solo lo visible: el nombre, el escudo y el
color. La misión, la visión, la portada y la galería se eliminaron del
producto (y del esquema).

### Notificaciones

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/notifications` | las notificaciones del llamador, más recientes primero |
| GET | `/v1/notifications/unread-count` | cuántas hay sin leer |
| POST | `/v1/notifications/{id}/read` | marcar una como leída |
| POST | `/v1/notifications/read-all` | marcar todas como leídas |
| DELETE | `/v1/notifications/{id}` | descartar una |
| GET/PATCH | `/v1/notifications/preferences` | qué se le quiere contar |

---

## El catálogo editorial

El catálogo que carga el equipo de plataforma vive en `public.materials` y sus
tablas hijas: `material_files` (los archivos), `material_schools` (qué colegio
ve cada pieza), `material_history` (qué pasó y quién lo hizo) y `audit_log`
(la traza de los eventos críticos).

El ciclo de vida, el vocabulario (`ref`, `kind`, `state`) y las decisiones de
producto están en [docs/catalogo.md](../docs/catalogo.md).

## Autenticación

El backend es el dueño de la autenticación.

- **PIN**: Argon2id. El PIN se muestra una sola vez, cuando se emite: la
  base solo guarda su hash.
- **Tokens de acceso**: JWT HS256 firmados con `JWT_SECRET`. Duran 15 minutos
  y solo llevan el id del usuario y su nombre de usuario.
- **Tokens de refresco**: cadenas opacas. Solo se guarda su hash SHA-256, así
  que una fuga de la base no entrega sesiones válidas.

**La sesión del navegador vive en cookies httpOnly.** El JavaScript de la
página no puede leerlas, así que un XSS no puede robarse la sesión. El
navegador las manda con `credentials: "include"`; la API acepta además la
cabecera `Authorization: Bearer`, que es lo que usan las llamadas desde el
servidor.

Dos propiedades que los tests imponen:

- **Un refresh token es de un solo uso.** Al rotarlo se revoca el anterior.
  Presentar uno ya usado revoca *todas* las sesiones de ese usuario.
- **Un restablecimiento de contraseña revoca todas las sesiones.**

El login no revela si una cuenta existe: la respuesta es idéntica en los
dos casos.

### La puerta del login

`POST /v1/auth/login` pide **dos credenciales**: el usuario (único en toda la
plataforma) y el PIN. El colegio no se pregunta: el alcance de la sesión sale
de las membresías de la persona —la principal, o la primera— y el equipo de
plataforma entra con su propio rol. Responde siempre `El usuario o el PIN no
coinciden.` cuando las credenciales no cuadran. Además:

- **5 intentos por minuto** y por par (usuario, dirección) → `429` con
  `Retry-After`;
- **10 fallos** bloquean la cuenta 15 minutos → `423`;
- cada intento queda en `login_attempts`, con el usuario hasheado (HMAC),
  nunca en claro.

El bloqueo se responde **después** de validar el PIN, para no confirmar que la
cuenta existe.

### El alta de los colegios

Nadie se registra solo. El equipo de plataforma da de alta el colegio con
`POST /v1/platform/schools`, y son **dos pasos** porque el equipo no siempre
sabe, en el momento del alta, quién lo va a manejar:

1. **El colegio.** Con los datos que el equipo tiene en ese momento. Si ya
   conoce al administrador, los manda también y todo queda en un paso.
2. **El administrador.** Con `POST /v1/platform/schools/{id}/admin`, que puede
   ser en otro momento: el panel del colegio lo ofrece siempre.

El usuario del administrador es opcional: cuando el equipo no lo escribe, la
API lo arma a partir del nombre (`lucia.ferreyra`), y si ese ya está tomado lo
numera (`lucia.ferreyra2`), porque el usuario es único en toda la plataforma.

Mientras el colegio no tenga administrador **está cerrado**: la membresía es lo
que abre la puerta, así que nadie entra a un colegio sin ella. El PIN se
devuelve una sola vez y el equipo lo entrega en persona; nadie tiene que
llevar una contraseña escrita de un sitio a otro.

---

## Esquema y migraciones

**Las migraciones SQL son la única dueña del esquema**: las heredadas en
`db/migrations/` y las de este proyecto en `backend/migrations/`, que se
aplican en ese orden. Eso incluye la tabla de identidad que usa el backend
(`public.users`, que sustituye a `auth.users`) y sus tablas de sesión.

El backend comprueba el esquema al arrancar y se niega a levantar si falta
una migración. La comprobación mira **tablas y columnas**: una base que tiene
la tabla `schools` pero no la columna `city` es una base desfasada, y antes
solo se enteraba la API cuando una consulta fallaba con un 500:

```
The database is missing 1 column(s): schools.city.
The SQL migrations have not been applied. Apply them with psql (see
scripts/dev-db.sh) or with the migration tool of your database.
```

`GET /ready` informa de lo mismo, así que un despliegue que se saltó las
migraciones aparece como no disponible en vez de responder 500 a todo.

### Actualizar una base que ya existe

`./scripts/dev-db.sh reset` reconstruye la base desde cero y **borra los
datos**. Cuando la base ya tiene lo que importa y solo le falta una
migración nueva, el comando es `migrate`:

```sh
./scripts/dev-db.sh migrate
```

Aplica únicamente las migraciones pendientes y conserva las filas. El
script lleva su propio registro (`lumen_schema_migrations`) en la base, así
que no vuelve a aplicar lo que ya está.

Para escribir una migración nueva:

1. se escribe el SQL en `backend/migrations/<fecha>_<qué>.sql`;
2. se corre `./scripts/dev-db.sh migrate` desde la raíz (o `reset` si la
   base de desarrollo se puede perder);
3. `backend/tests/unit/db/test_schema_drift.py` compara los modelos con
   las migraciones y `backend/tests/api/db/test_migrations.py` las aplica en
   una base limpia: un desajuste rompe el build en vez de aparecer en runtime.

Alembic no es una segunda fuente de migraciones. `backend/alembic/` es
andamiaje para `alembic revision --autogenerate`, que contrasta los modelos
SQLAlchemy con una base viva; la revisión generada se traduce a SQL y se
borra. Ver `alembic/versions/README.md`.

`db/platform-shim.sql` crea los objetos de plataforma que las migraciones
heredadas declaran (el schema `auth`, el `storage`, el rol `authenticated`)
para que también se puedan aplicar en un Postgres normal.

---

## Pruebas

La suite necesita un Postgres. Usa `TEST_DATABASE_URL`, o `DATABASE_URL` si no
está definida. La base de pruebas es **otra** que la de desarrollo, en el
puerto **55441** (55440 es la de desarrollo, 55432 la de EduSuite):

```sh
docker run -d --name lumen-test-db \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=lumen_test \
  -p 55441:5432 postgres:16-alpine

cd backend
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55441/lumen_test" \
  uv run pytest
```

Sin base de datos, las pruebas de lógica pura corren igual y el resto se
saltan.

```sh
uv run pytest                          # la suite
uv run ruff check app tests            # lint
uv run ruff format --check app tests   # formato
uv run mypy                            # tipos
```

Los correos de las pruebas usan el dominio `@example.com`: el fixture
`cleanup_users` borra esas filas entre pruebas.

### Layout

Las pruebas espejean `app/`: cada módulo tiene su carpeta, y el nivel
superior dice qué necesita la prueba.

```
tests/
  conftest.py        los fixtures (sesión, engine, cliente, limpieza)
  support/           lo compartido: academics.py (colegios de prueba) y
                     users.py (cuentas y sign-in)
  unit/<módulo>/     sin app ni base de datos: lógica pura y chequeos
                     estáticos (core/, db/, icfes/)
  api/<módulo>/      con la app y un Postgres real; los archivos sueltos
                     de `api/` son los que cruzan varios módulos
```

---

## Permisos

Con la CRUD dentro del backend, la RLS ya no está en el camino, así que sus
comprobaciones viven en Python. `app/core/permissions.py` es el puerto de los
siete helpers `SECURITY DEFINER` que declaraban las migraciones, y
`app/core/context.py` lleva el `RequestContext`: la identidad del llamador,
sus membresías activas y su rol de plataforma, cargados una vez por petición.

Dos reglas que sigue el código:

- **El `school_id` del cuerpo de la petición solo sirve para buscar una
  membresía.** Nunca da acceso por sí mismo.
- **Un llamador que no pertenece a un colegio recibe un 404, no un 403.** Un
  403 confirmaría que el colegio existe, y el endpoint serviría para
  sondear los ids de otros tenants. Si sí pertenece pero con otro rol, ahí
  sí es un 403: ya sabe que existe.

`tests/api/test_tenant_isolation.py` cubre los escenarios entre tenants.

---

## Convenciones

- Estilo funcional puro: los routers se quedan finos y la lógica vive en
  `operations.py`. Que el cálculo de notas sea determinista, para que las
  pruebas puedan usar fixtures.
- **Aislamiento por tenant**: `school_id` nunca se toma del cuerpo de la
  petición, sale de las membresías del llamador y del recurso que se
  direcciona.
- **Los archivos se guardan con una ruta relativa** al almacén (`UPLOADS_DIR`),
  nunca con una dirección absoluta: el que lea la fila arma la URL contra el
  API.
- Los secretos vienen de `pydantic-settings` (`SecretStr` para los tokens).
  Nunca se registran ni se trazan.
- Las pruebas son pytest. Las que tocan la base corren contra un Postgres
  real; las de lógica pura no necesitan uno.
- El comentario de código va en español y solo cuando explica un *por qué*,
  nunca un *qué*.
