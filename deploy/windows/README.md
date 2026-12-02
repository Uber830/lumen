# Despliegue en Windows Server + IIS

La aplicacion corre en un solo servidor de Windows, sin contenedores:

| Pieza | Como corre | Puerto |
| --- | --- | --- |
| IIS | TLS, proxy inverso y punto de entrada | 443 |
| Backend (FastAPI) | Servicio de Windows con WinSW, `uvicorn` | 127.0.0.1:8010 |
| Frontend (TanStack Start + Nitro) | Servicio de Windows con WinSW, Node | 127.0.0.1:3000 |
| PostgreSQL 16 | Servicio nativo de Windows | 127.0.0.1:5432 |

El navegador habla siempre con el mismo origen (`https://<dominio>`): las
cookies de sesion son `httpOnly` y `Secure`, y una cookie de primer nivel
solo viaja si la pagina y la API comparten host.

## Como se reparte el trafico

IIS recibe la peticion y la manda a un servicio u otro:

- `/v1/*`, `/health`, `/ready` -> FastAPI (la API y los archivos que sirve).
- todo lo demas -> el servidor SSR de Node.

El frontend y la API comparten origen, asi que no hay CORS ni problemas de
cookie. El SSR del servidor llama a la API con la misma URL publica; en el
servidor esa URL se resuelve en local (ver "El dominio dentro del servidor").

## Requisitos

- Windows Server 2022 (o 2025) con IIS ya instalado.
- IIS: ARR (Application Request Routing) y URL Rewrite.
- Node.js 24 LTS.
- PostgreSQL 16 (el instalador de PostgreSQL para Windows).
- Python 3.12: lo instala `uv` en el servidor, no hace falta a mano.
- WinSW v2.12.0 (un ejecutable y un XML por servicio).
- Un dominio con DNS apuntando al servidor y un certificado en el binding.

## Puesta en marcha

1. Instalar los roles de Windows:

   ~~~powershell
   Install-WindowsFeature Web-Server, Web-Static-Content, Web-Request-Filtering
   ~~~

2. Instalar ARR y URL Rewrite (el instalador de ARR habilita el proxy):

   ~~~powershell
   appcmd add module "Application Request Routing" *
   appcmd set config /section:system.webServer/proxy /enabled:"True" /commit:apphost
   ~~~

   URL Rewrite no viene con Windows: se instala desde
   `https://www.iis.net/downloads/microsoft/url-rewrite` y se reinicia el
   servidor (`iisreset`).

3. Crear la base de datos y su usuario:

   ~~~sql
   CREATE ROLE lumen_app LOGIN PASSWORD '<secreto>';
   CREATE DATABASE lumen_prod OWNER lumen_app;
   ~~~

4. Copiar el `.env` de ejemplo y completar los valores:

   ~~~powershell
   Copy-Item deploy/windows/env.production.example C:\Lumen\.env
   ~~~

   Lo importante: `ENVIRONMENT=production` (hace que las cookies sean
   `Secure` y que el arranque rechace el secreto de desarrollo),
   `DATABASE_URL`, `JWT_SECRET` (al azar: `python -c "import secrets;
   print(secrets.token_urlsafe(48))"`) y las rutas absolutas de los
   archivos.

5. Instalar los servicios y el sitio de IIS:

   ~~~powershell
   powershell -ExecutionPolicy Bypass -File deploy/windows/install.ps1
   ~~~

   El script deja listo: los directorios, los dos servicios de WinSW, el
   App Pool y el sitio de IIS con el `web.config` de este directorio, la
   tarea programada de las copias de seguridad y el enlace en `hosts` (con
   `-AddHostsEntry`).

## Los archivos multimedia

Las filas de la base de datos guardan la ruta relativa del archivo
(`avatars/<usuario>/avatar.png`), nunca su direccion: el backend arma la
URL contra `/v1/files/...`. Por eso **la base de datos no se toca al
migrar**.

Lo que hay que mover es el contenido de las carpetas:

~~~
backend/var/archivos     ->  C:\Lumen\data\archivos     (UPLOADS_DIR)
backend/var/materiales   ->  C:\Lumen\data\materiales   (PLATFORM_STORAGE_DIR)
~~~

~~~powershell
robocopy "\\server-viejo\backend\var\archivos" "C:\Lumen\data\archivos" /MIR /R:2 /W:2
robocopy "\\server-viejo\backend\var\materiales" "C:\Lumen\data\materiales" /MIR /R:2 /W:2
~~~

Las carpetas quedan **fuera** del directorio de la release: un despliegue no
las toca y un rollback no las borra. El servicio necesita permiso de
escritura sobre ellas:

~~~powershell
icacls "C:\Lumen\data" /grant "IIS AppPool\lumen" /grant "NT SERVICE\lumen-api" /T
~~~

## El dominio dentro del servidor

El SSR llama a la API con la URL publica (`VITE_API_URL`). En el servidor
esa URL tiene que resolverse en local, si no depende de que el servidor
se alcance a si mismo por su IP publica (NAT hairpin, que no siempre
funciona). El `install.ps1` resuelve esto con `-AddHostsEntry`:

~~~
127.0.0.1  lumen.example.edu.co
~~~

El certificado del binding se emite para ese mismo nombre, asi que el TLS
del servidor contra si mismo es valido.

## Despliegue

~~~powershell
./deploy/windows/deploy.ps1 -Version <sha> -SourceRoot <checkout> -DatabaseUrl <url>
~~~

El script, en orden:

1. Copia el backend, el build del frontend y las migraciones a
   `C:\Lumen\releases\<version>`.
2. Sincroniza las dependencias en el venv compartido (`C:\Lumen\venv`).
3. Aplica las migraciones pendientes (con `psql`) y las anota en
   `lumen_schema_migrations`.
4. Cambia el enlace `C:\Lumen\current` a la release nueva.
5. Reinicia los dos servicios.
6. Espera a que `/health`, `/ready` y el frontend respondan.

Si el chequeo falla, devuelve el enlace `current` a la release anterior,
reinicia los servicios y sale con error: el sitio sigue en pie con la
version anterior.

La primera vez, si la base de datos ya tiene el esquema aplicado a mano,
`-Baseline` marca las migraciones como aplicadas sin ejecutarlas.

## El pipeline

`.github/workflows/deploy-windows.yml` corre en cada `push` a `main` y en
`workflow_dispatch`. Usa un runner self-hosted de Windows **en el mismo
servidor** (etiquetas: `self-hosted`, `windows`, `lumen-prod`):

- compila el frontend con `NITRO_PRESET=node-server` y `VITE_API_URL`
  tomado de la variable de repositorio `PUBLIC_BASE_URL`;
- compila y copia el backend;
- llama a `deploy.ps1`.

La cookie de sesion viaja por HTTPS, asi que el binding 443 con el
certificado es obligatorio: el sitio responde en 80 con una redireccion
301 al 443.

## Copias de seguridad

`backup.ps1` respalda la base con `pg_dump` y rota los archivos. El
`install.ps1` deja la tarea programada corriendo a las 3:00:

~~~powershell
Get-ScheduledTask -TaskName "Lumen-Backup" | Get-ScheduledTaskInfo
~~~

Lo que hay que respaldar y probar de vuelta:

- la base de datos (`pg_dump -Fc`): el sitio sin ella no arranca;
- `C:\Lumen\data\archivos` y `C:\Lumen\data\materiales`;
- el `.env` de `C:\Lumen` (en el gestor de secretos de la institucion, no
  en el repositorio).

## Mantenimiento

~~~powershell
Get-Service lumen-api, lumen-web          # estado de los servicios
Get-Content C:\Lumen\logs\lumen-api.err.log -Tail 50
Invoke-WebRequest http://127.0.0.1:8010/ready    # base y esquema
~~~

- Los logs de los dos servicios estan en `C:\Lumen\logs`.
- `/ready` responde 503 cuando el esquema no esta al dia: el mensaje
  dice que falta.
- Las releases viejas se pueden borrar: `C:\Lumen\releases` guarda las
  ultimas tres.
- Para un parche de Windows o de Postgres, primero en otro servidor o en
  una copia de la base.

## Problemas frecuentes

**El navegador se queda cargando.** El SSR no llega a la API: el nombre
público no resuelve dentro del servidor. Revisa la entrada de `hosts` y
que `VITE_API_URL` sea el nombre del sitio.

**Las subidas de mas de 30 MB fallan.** IIS limita el tamano de la peticion
por defecto. El `web.config` de este directorio lo sube a 100 MB, pero el
tiempo de espera del proxy se amplia aparte:

~~~powershell
appcmd set config /section:system.webServer/proxy /timeout:300 /commit:apphost
~~~

**Los eventos en vivo no llegan.** Si el stream se queda parado, el modulo
de buffering de la respuesta de IIS se traga el stream:

~~~powershell
Get-WebModule -List *ResponseBuffering*
~~~

Si aparece, se quita en el `web.config` del sitio con
`<modules><remove name="ResponseBufferingModule" /></modules>`.
