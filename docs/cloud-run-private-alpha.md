# Propuesta de alfa privada en Cloud Run

**Preparación GCP; Cloud Run aún no desplegado.** Proyecto `PROYECTO_GCP`, región `us-central1`. La propiedad account persistida vuelve a la empresa entre terminales; todos los comandos remotos se deben fijar con `CLOUDSDK_CORE_ACCOUNT=correo@example.com` (lectura local confirmó la identidad personal disponible). Billing ya estaba habilitado y no se modificó. Cloud Run, Artifact Registry y Secret Manager APIs están habilitadas; repo `nullcity` está vacío y se creó `nullcity-run` sin permisos adicionales. No hay presupuesto/alertas, secretos, imagen subida ni servicio. Una consulta de estado con la cuenta equivocada fue rechazada sin cambios y no se hicieron mutaciones remotas con esa identidad. El proyecto fue creado por el usuario antes de esta fase. La branch Neon `nullcity-alpha` ya existía; solo se usó esa branch para recuperar su DSN en memoria y validar host/base/modo TLS, sin imprimir ni guardar el secreto, abrir conexión SQL ni migrar. Neon `production` no se modificó.

## Diseño preparado

El repositorio privado `DARKTOTEM2703/null-city` está publicado en GitHub, rama `main`. El commit inicial excluyó `.env.local`, `.neon`, capturas de pruebas y artefactos generados; `gitleaks` reportó `no leaks found`. Cloud Run, Artifact Registry y Secret Manager están habilitados; el repo `nullcity` está vacío y la service account `nullcity-run` no tiene bindings añadidos. Aún no hay secreto, imagen subida, presupuesto ni servicio Cloud Run.

- Un contenedor `nullcity` multi-stage: Node 24 + pnpm 11.29.1 compila React/Phaser/TypeScript; Go 1.27 compila el servidor con los archivos Vite embebidos en el binario. El runtime es Distroless Debian 12 `nonroot`. Las cuatro imágenes base están fijadas por digest y `pnpm-lock.yaml`/`go.sum` se respetan.
- `evaluator-java/`, JDK, `javac` y herramientas de Bubblewrap quedan fuera del build context y de la imagen. El evaluador se mantiene cerrado y separado.
- Producción usa API relativa (`/api/...`) y WebSocket `wss://<mismo-host>/ws`. Desarrollo usa el puerto del servidor separado. El servidor atiende `PORT` o `ADDR`; en Cloud Run `PORT=8080` escucha en `:8080` (todas las interfaces del contenedor).
- Cloud Run termina HTTPS. Same-origin no requiere CORS; WebSocket valida `Origin` contra el host y `X-Forwarded-Proto` del proxy. La allowlist de orígenes de desarrollo sigue exacta y separada.
- El contenedor usa la cuenta no root `65532`, verifica TLS completo en el DSN de producción (`sslmode=verify-full`) y limita su pool pgx/stdlib a 5 conexiones máximo, 2 idle, 5 minutos idle y 30 minutos de vida.
- Para producción, Go falla al arrancar si no hay `DATABASE_URL` TLS verificado o dos invitaciones Alfa distintas de al menos 32 bytes. Cada código reclama exactamente un slot persistido (1 o 2), se compara en tiempo constante y se guarda solo el slot. `revoked_alpha_invites` contiene hashes SHA-256; el comando explícito `revoke-alpha-invite` revoca un código y la ruta de registro vuelve a comprobarlo bajo advisory lock transaccional. Distribuir un secreto diferente a cada participante por canal privado. El endpoint sigue alcanzable públicamente, pero no crea sesión sin uno de esos códigos.
- Cada alta emite un código de recuperación aleatorio de 256 bits, muestra el secreto una sola vez y guarda solo el hash. Dura un año o hasta uso; al usarlo se revocan sesiones y sockets existentes, se crea sesión nueva y se rota el código. La persona debe guardar el nuevo código fuera del navegador. No existe comprobación nominal por email/SSO: quien tenga ese secreto puede recuperar la cuenta.
- WebSocket limita el frame a 4096 bytes y cierra la conexión al pasar 60 mensajes/segundo por socket. HTTP limita 120 requests/minuto por sesión válida y 120/minuto para bucket anónimo, además de un techo global de 600/minuto. El limiter elimina entradas vencidas y admite máximo 4096 buckets. No usa `X-Forwarded-For`; las solicitudes anónimas comparten bucket, evitando spoofing y el bucket compartido de la IP proxy.
- El HTML del juego incluye CSP sin `unsafe-inline` de scripts ni `unsafe-eval` de JS, con `wasm-unsafe-eval` solo para PGlite; bloquea objetos, framing externo, formularios externos y conexiones fuera de same-origin/ws/wss. Incluye `nosniff`, `DENY`, `Referrer-Policy` y `Permissions-Policy`. El iframe de práctica de JS mantiene sandbox sin `allow-same-origin`.
- La configuración propuesta publica el URL de Cloud Run (`--allow-unauthenticated`) para que dos navegadores normales puedan usar el cliente, pero limita la creación de cuentas por código de invitación y protege las API por sesión. Por tanto, “privada” aquí significa acceso a cuentas/salas invitadas, no endpoint de red restringido a dos IP o identidades IAM. El frontend y `/health` quedarían accesibles a quien tenga el URL; si se requiere ocultamiento a nivel de red/Google identity, hay que elegir otro acceso antes de desplegar.
- Una sola instancia y 20 solicitudes concurrentes son suficientes para dos WebSockets más REST; `max=1` es el límite de escala, no un tope monetario. Cloud Run puede cerrar WebSockets al llegar a 3600 segundos; el cliente ya reconecta y recupera la sesión/progreso almacenados en PostgreSQL. Movimiento efímero se pierde al reiniciar y se resincroniza al reconectar.

## Región, WebSockets y latencia

`us-central1` (Iowa) es una región Cloud Run disponible y entra en Tier 1 de precio. La lectura de metadatos Neon confirmó que `ID_PRIVADO` / `null-city-game` está en `aws-us-east-2`, PostgreSQL 18. La rama independiente `nullcity-alpha` (`ID_PRIVADO`) está `ready`, con `init_source=parent-schema`, 0 bytes escritos y 0 segundos de compute al consultarla; no heredó filas de production. El CLI recuperó su DSN directo sin imprimirlo: host `ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech`, base `neondb`, `sslmode=verify-full`. No se abrió conexión SQL ni se ejecutaron migraciones. La rama se creó anteriormente con 0.25 CU y `--no-secrets`; su compute usa el suspend timeout global.

Cloud Run Iowa y Neon Ohio están en regiones distintas, por lo que falta medir RTT desde ambos jugadores. La región `aws-us-east-2` sí se confirmó por metadatos de solo lectura; no se ha medido latencia de aplicación ni probado el proxy Cloud Run. El timeout de 3600 s permite WebSockets largos, pero el cliente debe reconectar al reiniciar o expirar la solicitud. [Regiones/precios Cloud Run](https://cloud.google.com/run/pricing), [WebSockets Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets), [timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout).

## Costo mensual orientativo (USD)

Supuesto: horas de **instancia activa** con al menos una conexión WebSocket; dos sockets simultáneos comparten la misma instancia y no duplican horas. Cloud Run request-based, 1 vCPU, 0.5 GiB RAM, min 0, max 1. La página de precios vigente publica request-based CPU `$0.000024/vCPU-s`, RAM `$0.0000025/GiB-s`, 2 M requests, 180,000 vCPU-s (50 h) y 360,000 GiB-s (200 h) mensuales gratis en us-central1; la cuota gratis se comparte a nivel billing account. [Cloud Run pricing](https://cloud.google.com/run/pricing).

| Horas activas de instancia/mes | Cloud Run si queda cuota gratuita | Cloud Run si cuota agotada | Neon Free, supuesto 0.25 CU | Neon Launch compute, 0.25 CU |
| ---: | ---: | ---: | ---: | ---: |
| 20 | $0.00 | $1.82 | $0.00 | $0.53 |
| 40 | $0.00 | $3.64 | $0.00 | $1.06 |
| 60 | $0.86 | $5.45 | $0.00 | $1.59 |
| 100 | $4.32 | $9.09 | $0.00 | $2.65 |

Los valores Cloud Run aplican primero 50 vCPU-h y 200 RAM-h gratis. A 60 h solo se cobran 10 vCPU-h; a 100 h, 50 vCPU-h. Por eso 60 h = `$0.864` y 100 h = `$4.32` con cuota restante. Si la cuota ya está agotada, el coste aproximado es `$0.0909/h`.

Neon Free ofrece 100 CU-h/proyecto/mes y 10 branches por proyecto; Launch también incluye 10 branches, después `$1.50/branch-mes` prorrateado. Hoy hay dos branches (production + nullcity-alpha); no se conoce el plan, pero quedarían dentro de esas cuotas Free/Launch. La branch hija schema-only reportó 0 compute seconds al consultarla. Con 0.25 CU × 100 h son 25 CU-h; en Launch eso cuesta `$2.65`. Neon Free suspende compute al alcanzar los límites. Launch publica `$0.106/CU-h` y `$0.35/GB-mes` de Postgres storage. No se verificó el plan ni consumo compartido del proyecto. [Neon pricing](https://neon.com/pricing), [Neon plans](https://neon.com/docs/introduction/plans).

Costos adicionales y supuestos:

- Artifact Registry: 0.5 GiB-month globales gratis por billing account; después cerca de `$0.10/GiB-mes`. La imagen local medida es 34.9 MB sin comprimir Docker; conservar muchas revisiones puede consumir la cuota. [Artifact Registry pricing](https://cloud.google.com/artifact-registry/pricing).
- Secret Manager: 6 versiones activas y 10,000 accesos/mes gratis por billing account; después `$0.06` por versión activa/mes y `$0.03` por 10,000 accesos. Un secreto DB más uno de alta alfa quedarían dentro de cuota si no hay consumo previo. [Secret Manager pricing](https://cloud.google.com/secret-manager/pricing).
- Egreso hacia Norteamérica: 1 GiB/mes gratis; después `$0.12/GiB` para el siguiente tramo. Por ejemplo, 5 GiB total serían aproximadamente `$0.48`. [Network pricing](https://cloud.google.com/vpc/network-pricing).
- Las cifras no incluyen Neon storage pagado, consumo previo del billing account, Cloud Logging más allá de su cuota, transferencias fuera de Norteamérica, cambio de moneda/impuestos, consumo ajeno a esta alfa o costes de despliegue futuro. Cloud Build no se usa: imagen compilada localmente y subida a Artifact Registry.
- Con max 1, una persona podría mantener una conexión activa permanentemente; el máximo no detiene la facturación. A 730 h activas, con cuotas de Cloud Run ya agotadas, esta configuración sería aproximadamente `$61.14`/mes de CPU/RAM antes de tráfico. No prometer coste cero.

## Presupuesto y reducción de gasto

Después de una autorización, crear presupuesto de `$10` mensuales para el proyecto con umbrales 50/80/100. La ayuda local de `gcloud billing budgets create` confirma que, sin canales de Monitoring explícitos, las notificaciones por defecto van a usuarios con roles Billing Account Administrator/User. No se configuraron canales, alertas ni presupuesto. El comando requiere el ID real de billing account; no se consultó ni se inventó:

```sh
gcloud billing budgets create \
  --billing-account=BILLING_ACCOUNT_ID \
  --display-name='NULLCITY Cloud Run private alpha' \
  --budget-amount=10USD \
  --filter-projects=projects/PROYECTO_GCP \
  --threshold-rule=percent=0.50 \
  --threshold-rule=percent=0.80 \
  --threshold-rule=percent=1.00
```

Un presupuesto de alertas **no es un límite de gasto**; además la facturación puede retrasarse. La documentación actual ofrece spend caps para Cloud Run en proyectos/servicios elegibles, con pausas y umbrales estimados, pero no son instantáneos ni garantizan cero exceso. Confirmar elegibilidad desde Billing antes de depender de ellos. [Budgets y alertas](https://cloud.google.com/billing/docs/how-to/budgets), [spend caps](https://cloud.google.com/billing/docs/how-to/budgets-spend-caps). Mantener `max=1`, alertas, límites de red y revisar facturación con frecuencia.

La política preparada en [artifact-registry-cleanup.json](artifact-registry-cleanup.json) conserva cinco versiones recientes, elimina tags alpha de más de 30 días y artefactos sin tag de más de 7 días. Primero aplicar en dry-run y revisar el resultado; después cambiar a borrado real. Artifact Registry ejecuta la limpieza periódicamente, no inmediatamente.

```sh
# [MUTACIÓN GCP] Solo después de crear el repositorio y revisar el dry-run.
gcloud artifacts repositories set-cleanup-policies nullcity \
  --project=PROYECTO_GCP --location=us-central1 \
  --policy=docs/artifact-registry-cleanup.json --dry-run

# Tras inspeccionar resultados y autorizar borrado automático:
gcloud artifacts repositories set-cleanup-policies nullcity \
  --project=PROYECTO_GCP --location=us-central1 \
  --policy=docs/artifact-registry-cleanup.json --no-dry-run
```

## Preparación de Google Cloud (recursos base preparados; servicio no desplegado)

El usuario creó `PROYECTO_GCP`; `gcloud projects describe` confirmó el ID. La configuración `null-city` debe usar el proyecto `PROYECTO_GCP` y región `us-central1`. La propiedad de cuenta guardada no es estable en este entorno; fijar `CLOUDSDK_CORE_ACCOUNT=correo@example.com` en la terminal de despliegue y comprobar la cuenta antes de mutar. La lectura final de solo consulta indicó `billingEnabled=True`; no se vinculó Billing durante esta fase y no se crearon presupuesto, alertas ni servicios. Una consulta de estado anterior bajo la configuración equivocada de la empresa fue rechazada y no produjo cambios.

```sh
export PROJECT_ID='PROYECTO_GCP'
export REGION='us-central1'
export REPOSITORY='nullcity'
export SERVICE='null-city'
export IMAGE="$REGION-docker.pkg.dev/$PROJECT_ID/$REPOSITORY/nullcity:$(git rev-parse --short=12 HEAD)"
export RUN_IDENTITY="nullcity-run@$PROJECT_ID.iam.gserviceaccount.com"

# [CONFIGURACIÓN LOCAL] Cuenta explícita: no confiar en la propiedad mutable de gcloud.
export CLOUDSDK_CORE_ACCOUNT=correo@example.com
gcloud config configurations activate null-city
gcloud config set account correo@example.com --configuration=null-city
gcloud config set project PROYECTO_GCP --configuration=null-city
gcloud config set run/region us-central1 --configuration=null-city
gcloud config list --configuration=null-city

# [MUTACIÓN GCP] Habilitar APIs y crear Artifact Registry + identidad de runtime.
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --project="$PROJECT_ID"
gcloud artifacts repositories describe "$REPOSITORY" --project="$PROJECT_ID" --location="$REGION" >/dev/null 2>&1 || gcloud artifacts repositories create "$REPOSITORY" --repository-format=docker --location="$REGION" --description='NULL//CITY private alpha images' --project="$PROJECT_ID"
gcloud iam service-accounts describe "$RUN_IDENTITY" --project="$PROJECT_ID" >/dev/null 2>&1 || gcloud iam service-accounts create nullcity-run --display-name='NULL//CITY Cloud Run runtime' --project="$PROJECT_ID"

# Crear secretos en Secret Manager. Introducir valores por prompt oculto; no poner valores en argumentos, Git o logs.
# DATABASE_URL debe corresponder al endpoint de Neon branch nullcity-alpha, no production.
read -r -s -p 'DATABASE_URL de nullcity-alpha (debe usar sslmode=verify-full): ' DB_SECRET; printf '\n'
printf '%s' "$DB_SECRET" | gcloud secrets create nullcity-database-url --data-file=- --replication-policy=automatic --project="$PROJECT_ID"
unset DB_SECRET
read -r -s -p 'Invitación privada participante A (>=32 bytes): ' ALPHA_INVITE_A; printf '\n'
printf '%s' "$ALPHA_INVITE_A" | gcloud secrets create nullcity-alpha-invite-a --data-file=- --replication-policy=automatic --project="$PROJECT_ID"
unset ALPHA_INVITE_A
read -r -s -p 'Invitación privada participante B (>=32 bytes, distinta): ' ALPHA_INVITE_B; printf '\n'
printf '%s' "$ALPHA_INVITE_B" | gcloud secrets create nullcity-alpha-invite-b --data-file=- --replication-policy=automatic --project="$PROJECT_ID"
unset ALPHA_INVITE_B
gcloud secrets add-iam-policy-binding nullcity-database-url --member="serviceAccount:$RUN_IDENTITY" --role=roles/secretmanager.secretAccessor --project="$PROJECT_ID"
gcloud secrets add-iam-policy-binding nullcity-alpha-invite-a --member="serviceAccount:$RUN_IDENTITY" --role=roles/secretmanager.secretAccessor --project="$PROJECT_ID"
gcloud secrets add-iam-policy-binding nullcity-alpha-invite-b --member="serviceAccount:$RUN_IDENTITY" --role=roles/secretmanager.secretAccessor --project="$PROJECT_ID"

# Compilar localmente, autenticar Docker y subir una imagen inmutable/tagueada.
docker build --platform=linux/amd64 -t "$IMAGE" .
gcloud auth configure-docker "$REGION-docker.pkg.dev"
docker push "$IMAGE"

# [CREA SERVICIO PÚBLICO] el alta app exige código secreto; API/salas requieren sesión e invitación.
# Capturar la revisión previa antes del primer despliegue para poder revertir una actualización.
PREVIOUS_REVISION="$(gcloud run services describe "$SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='value(status.traffic[0].revisionName)' 2>/dev/null || true)"
gcloud run deploy "$SERVICE" \
  --project="$PROJECT_ID" --region="$REGION" --image="$IMAGE" \
  --platform=managed --allow-unauthenticated \
  --service-account="$RUN_IDENTITY" \
  --port=8080 --cpu=1 --memory=512Mi --min=0 --max=1 --concurrency=20 \
  --cpu-throttling \
  --timeout=3600 \
  --set-env-vars=APP_ENV=production,PORT=8080 \
  --set-secrets=DATABASE_URL=nullcity-database-url:latest,NULLCITY_ALPHA_INVITE_A=nullcity-alpha-invite-a:latest,NULLCITY_ALPHA_INVITE_B=nullcity-alpha-invite-b:latest
```

Después de una actualización, revertir tráfico a la revisión capturada con `gcloud run services update-traffic "$SERVICE" --project="$PROJECT_ID" --region="$REGION" --to-revisions="${PREVIOUS_REVISION}=100"`. Si es el primer despliegue no habrá revisión anterior; la reversión es borrar el servicio (detiene la alfa y desconecta sesiones). Ninguno de estos comandos se ejecutó.

No pasar `--use-http2`, no fijar min instances, no crear Load Balancer/VPC connector/Redis/Cloud SQL. `--allow-unauthenticated` publica archivos estáticos y `/health`; la creación de sesión requiere secreto de alta y las demás API/WebSockets requieren token de sesión. El enlace público no sustituye una revisión de seguridad.

La conexión de `nullcity-alpha` se obtuvo con `neon connection-string nullcity-alpha --project-id ID_PRIVADO --ssl verify-full` y se capturó solo en memoria; la salida visible se limitó a host/base/TLS. El DSN no se escribió en `.env`, Git, logs ni frontend. Falta crear/verificar el rol de aplicación de mínimo privilegio, aplicar migraciones con autorización y guardar el DSN TLS en Secret Manager. El runtime debe recibir `DATABASE_URL` solo desde Secret Manager y con identidad de ejecución de mínimos permisos; nunca pasarla como argumento o `--set-env-vars`.

## Migraciones Neon: paso manual, versionado y explícito

El arranque no migra. `go run . migrate` sigue aceptando solo PostgreSQL loopback con DB `test`. `go run . migrate-cloud` requiere `ALLOW_CLOUD_MIGRATIONS=YES`, DSN directo (rechaza `-pooler`) con `sslmode=verify-full`, host exacto de `nullcity-alpha` y DB `neondb`. El historial registra SHA-256 por archivo, rechaza checksum distinto y rechaza versiones registradas sin archivo correspondiente. Para filas antiguas con checksum `NULL`, la primera migración explícita agrega el checksum actual como baseline; eso no prueba el contenido histórico previo. La suite local comprobó migración 001–007, mismatch y versión huérfana. Neon remoto no se migró.

Antes de usarlo en `nullcity-alpha`: autorización explícita del dueño para la migración, revisar migración/diff SQL, confirmar que el endpoint y database sean de esa branch, probar la misma migración contra PostgreSQL disposable y pasar `go test -race`. Luego, desde `server-go`, hacer la operación manual en una terminal privada; el comando no se guarda en history y no imprime URL:

```sh
read -r -s -p 'Neon migration URL exacta: ' MIGRATION_DATABASE_URL; printf '\n'
ALLOW_CLOUD_MIGRATIONS=YES \
MIGRATION_DATABASE_URL="$MIGRATION_DATABASE_URL" \
MIGRATION_EXPECTED_HOST='ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech' \
MIGRATION_EXPECTED_DATABASE='neondb' \
go run . migrate-cloud
unset MIGRATION_DATABASE_URL
```

El host/base son identificadores no secretos y deben contrastarse con `nullcity-alpha`; la conexión va a una variable temporal. El comando codifica el host de alfa y rechaza producción, host distinto y pooler. No ejecutarlo antes de autorización explícita de migración. Después, verificar checksums y `/health/db` de la rama antes del despliegue. Nunca migrar desde el `ENTRYPOINT` normal.

### Revocar un código alfa

La revocación se ejecuta solo contra la misma rama alfa y requiere un segundo opt-in. Se agrega únicamente el hash del código a la lista de revocación; no se imprime ni guarda el código. Requiere migraciones 006–007 ya aplicadas y aprobación explícita antes de usarlo en Neon.

```sh
cd server-go
read -r -s -p 'DATABASE_URL directa de nullcity-alpha: ' DATABASE_URL; printf '\n'
read -r -s -p 'Código A de Secret Manager: ' NULLCITY_ALPHA_INVITE_A; printf '\n'
read -r -s -p 'Código B de Secret Manager: ' NULLCITY_ALPHA_INVITE_B; printf '\n'
read -r -s -p 'Código a revocar: ' NULLCITY_ALPHA_INVITE_TO_REVOKE; printf '\n'
APP_ENV=production ALLOW_ALPHA_INVITE_REVOCATION=YES \
DATABASE_URL="$DATABASE_URL" \
NULLCITY_ALPHA_INVITE_A="$NULLCITY_ALPHA_INVITE_A" \
NULLCITY_ALPHA_INVITE_B="$NULLCITY_ALPHA_INVITE_B" \
NULLCITY_ALPHA_INVITE_TO_REVOKE="$NULLCITY_ALPHA_INVITE_TO_REVOKE" \
MIGRATION_EXPECTED_HOST='ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech' \
MIGRATION_EXPECTED_DATABASE='neondb' \
go run . revoke-alpha-invite
unset DATABASE_URL NULLCITY_ALPHA_INVITE_A NULLCITY_ALPHA_INVITE_B NULLCITY_ALPHA_INVITE_TO_REVOKE
```

## Pruebas locales del artefacto de producción

El build pasó localmente con Docker y el contenedor servido estáticamente. Playwright puede apuntar al servicio empaquetado usando `PLAYWRIGHT_BASE_URL`, sin levantar Vite:

```sh
docker build --platform=linux/amd64 -t nullcity:local-alfa .
# Con PostgreSQL desechable, migrado explícitamente como se describe en README.
docker run --rm -d --name nullcity-local-app \
  -e APP_ENV=development -e PORT=8080 \
  -e DATABASE_URL='postgres://nullcity:LOCAL_ONLY@nullcity-db:5432/nullcity_test?sslmode=disable' \
  -e NULLCITY_ALLOWED_ORIGINS='http://127.0.0.1:18080' \
  --network nullcity-local-test -p 127.0.0.1:18080:8080 nullcity:local-alfa
curl --fail http://127.0.0.1:18080/health/db
PLAYWRIGHT_BASE_URL='http://127.0.0.1:18080' pnpm test:e2e
docker stop nullcity-local-app
```

Prueba previa: `pnpm test:e2e` 3/3. La imagen `APP_ENV=production` se probó con dos contextos, PostgreSQL local desechable TLS `verify-full`, códigos A/B, recuperación de cuenta, rotación, reinicio, reconexión y PGlite. En producción la CSP bloquea ejecución JavaScript/TypeScript en el editor; la interfaz explica que no se ejecutó y no registra aprobación. La sesión prolongada local de cinco minutos pasó en 5.4 min (1/1). Las migraciones 001–007 se aplicaron solo a PostgreSQL local. Esto no prueba Neon ni el proxy real de Cloud Run.

La imagen se limitó a `--cpus=1 --memory=512m`. En las muestras `docker stats` de la corrida E2E prolongada, el máximo observado fue 3.223 MiB (0.63%) y 0.00% CPU; `docker inspect` confirmó 512 MiB, 1 vCPU y UID 65532. Esto solo cubre cinco minutos en el host local: no certifica Cloud Run, conexiones reales al Neon remoto ni sesiones de horas.

La imagen es de 34,913,473 bytes, corre como UID 65532 y en el filesystem final no hay evaluador/JDK/javac, `.env`, Node/pnpm/npm, fuentes de Go ni dependencias de desarrollo. Las variables de imagen son `PATH`, `SSL_CERT_FILE`, `PORT` y `APP_ENV`; no incluyen credenciales. No aparecen referencias localhost en el bundle. REST y WebSocket (`/ws`) usan el origen del contenedor en el E2E; no se ejecutó HTTPS local.

La auditoría local de rutas comprobó que los IDs salen de sesiones bearer (hash de token almacenado, expiración de 30 días, revocación), que entrar a una sala requiere pertenencia y token de invitación, que el servidor limita una sala a dos conexiones y que reemplaza el ID del emisor WS. En producción el alta requiere dos códigos distintos, cada uno reclama un slot persistido A/B; reusar códigos y un tercero fueron rechazados. `/api/progress` y `/api/inventory` no aceptan escrituras del cliente: las falsificaciones recibieron 405 y no crearon filas. Enviar `coins:999` no alteró la recompensa fija; la recompensa cooperativa solo se concedió una vez tras contribuciones de ambos jugadores.

El cierre local implementa recuperación con código aleatorio de un solo uso almacenado como hash y rotación, cierre de sesiones y sockets anteriores, revocación de códigos en tabla, 4 KiB por frame WS y 60 mensajes/s por socket. HTTP usa 120 requests/minuto por sesión válida, 120 anónimos/minuto y techo global 600/minuto; poda buckets expirados y limita a 4096 entradas. Ignora `X-Forwarded-For` manipulable. CSP bloquea JS inline/eval general, permite WebAssembly para PGlite y pasó la consulta SQL en navegador. La ejecución manual de JavaScript/TypeScript está explícitamente bloqueada en producción por CSP; la UI explica que no se ejecutó y no registra el intento como correcto. SHA-256 se verifica por migración y se detectan versiones DB sin archivo. No hay identidad nominal detrás de códigos bearer. No se ejecutó aceptación hostil Java ni se desplegó.

## Eliminación futura

Tras una autorización, retirar el servicio, imagen y repositorio cuando ya no hagan falta; secretos solo tras confirmar que ninguna revisión/servicio los usa. Borrar Cloud Run detiene los requests, pero Artifact Registry, Secret Manager y Neon permanecen facturables o activos por separado.

```sh
gcloud run services delete null-city --region=us-central1 --project=PROYECTO_GCP
gcloud artifacts docker images delete 'us-central1-docker.pkg.dev/PROYECTO_GCP/nullcity/nullcity:alpha-2026-12-20' --delete-tags --quiet
gcloud artifacts repositories delete nullcity --location=us-central1 --project=PROYECTO_GCP
gcloud secrets delete nullcity-database-url --project=PROYECTO_GCP
gcloud secrets delete nullcity-alpha-invite-a --project=PROYECTO_GCP
gcloud secrets delete nullcity-alpha-invite-b --project=PROYECTO_GCP
```

Comprobar `gcloud run services list`, `gcloud artifacts repositories list`, `gcloud secrets list` y facturación antes/después. No borrar ni cambiar Neon como parte de la limpieza Cloud Run.

Parada rápida del servicio (destructiva para sesiones activas; requiere autorización; no elimina secretos/imagen):

```sh
gcloud run services delete null-city --region=us-central1 --project=PROYECTO_GCP --quiet
```

## Pendientes que impiden recomendar el despliegue inmediato

- El acceso al proyecto se comprobó con la identidad personal. Aunque el proyecto indicó `billingEnabled=True` en lectura de solo consulta, siguen pendientes autorización para presupuesto/alertas, Secret Manager/servicio, migrar Neon alpha y desplegar. No se realizaron mutaciones GCP con una identidad de la empresa; la consulta de estado fallida indicada arriba fue de solo lectura.
- Latencia real desde ambos jugadores y uso real del proyecto Neon no medidos.
- Los códigos de alta y recuperación son credenciales bearer, no identidad nominal. CSP/XSS y límites locales están implementados; falta validar el proxy real de Cloud Run y la experiencia organizativa de resguardo de recuperación.
- `migrate-cloud`/`revoke-alpha-invite` están preparados para la conexión directa de `nullcity-alpha` (`neondb`) con TLS `verify-full`, host fijado y opt-in; no se ejecutaron. Migraciones 001–007 y chequeos checksum se probaron en PostgreSQL local TLS.
- La prueba local prolongada de cinco minutos con dos sesiones pasó; el uso muestreado fue bajo. No se puede afirmar una prueba Cloud Run de horas sin desplegar; 512 MiB todavía no queda certificado para soak Cloud Run.
- Cloud Run max 1 implica interrupción posible durante reinicio/revisión; WebSockets reconectan, pero la sincronización transitoria se reconstruye tras el join.
- Las competencias/repasos educativos siguen locales y Java no está conectado/habilitado. La web y actividades sí funcionan sin evaluador ni servicios de IA.
