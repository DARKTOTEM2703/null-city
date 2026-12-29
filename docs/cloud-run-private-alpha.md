# Alfa privada de NULL//CITY en Cloud Run

**Estado vigente (24-dic-2026):** revisión `null-city-00009-zer`, solo backend; detalles en [«Backend sin frontend»](#backend-sin-frontend-24-dic-2026). El resto de este apartado describe el primer despliegue.

**Primer despliegue.** Servicio `null-city`, revisión `null-city-00001-s87`, URL [https://null-city-fgb3wcbcda-uc.a.run.app](https://null-city-fgb3wcbcda-uc.a.run.app), proyecto `PROYECTO_GCP`, región `us-central1`. Las mutaciones GCP se hicieron fijando `CLOUDSDK_CORE_ACCOUNT=correo@example.com`; no se usó una identidad de la empresa. Billing ya estaba enlazado y no se alteró. Se creó un presupuesto mensual de alertas de **MXN 10**, umbrales 50/80/100%; no limita el gasto. `nullcity-alpha` se migró explícitamente (001–007 con checksum), se creó/verificó el rol `nullcity_app` y se guardó su DSN TLS en Secret Manager. Neon `production` no se modificó. La consulta de predeploy encontró 0 cuentas/slots reclamados/sesiones; los dos códigos de alta siguen reservados para los participantes.

La URL es públicamente alcanzable. El registro exige dos códigos bearer distintos y de un solo uso; solo quedan dos slots. Las salas requieren sesión autenticada e invitación. No se configuró acceso IAM nominal o restricción de red, así que “privada” significa registro restringido y acceso a partidas, no URL oculta. Distribuir cada código a una persona por canal privado; el código de recuperación se muestra una vez al crear cuenta y debe guardarse fuera del navegador.

Cloud Run sirve Phaser, REST y WebSocket bajo un origen HTTPS. La revisión activa informa 1 vCPU, 512 MiB, 20 concurrencias y timeout 3600 s. Aunque el despliegue anterior se documentó con min 0/max 1, la consulta de solo lectura del 21-dic-2026 no mostró configuración de escala en el spec; ese límite quedó sin confirmar entonces; el 24-dic-2026 se leyó `maxScale: 1` en el servicio y ningún mínimo fijado. Runtime: `nullcity-run@PROYECTO_GCP.iam.gserviceaccount.com`. Secretos enlazados por nombre: `nullcity-database-url`, `nullcity-alpha-invite-a`, `nullcity-alpha-invite-b` (los valores no se escriben aquí). Imagen activa `alpha-648b78f36cfb`, digest `sha256:6cc7b3b48cb7829dbf23bb5ce1d1481e4e567ac855211837115af6cee012be28`. No incluye JDK/evaluador Java; Java arbitrario permanece deshabilitado.

## Diseño preparado

El repositorio privado `DARKTOTEM2703/null-city` está publicado en GitHub, rama `main`. `.env.local`, `.neon`, capturas y artefactos no están versionados; `gitleaks` reportó `no leaks found`. Cloud Run, Artifact Registry y Secret Manager están habilitados. Artifact Registry contiene la imagen indicada arriba y la service account `nullcity-run` solo tiene acceso a los secretos necesarios.

- **Cambio del 24-dic-2026 (desplegado en `null-city-00009-zer`):** el `Dockerfile` compila solo `server-go/`, sin Node ni frontend; `/` responde 404 y los orígenes externos se autorizan con `NULLCITY_ALLOWED_ORIGINS` (además se acepta el propio host del backend). La URL de Cloud Run ya no muestra el juego; se usa solo Vercel. `e2e/production-alpha.spec.ts` necesita un frontend aparte cuyo origen esté en esa variable. Los puntos siguientes describen la imagen anterior, conservada para rollback.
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
- La configuración deseada limita a una instancia y 20 solicitudes concurrentes para dos WebSockets más REST; el límite de escala no es un tope monetario. La lectura del spec activo del 21-dic-2026 no mostró `max=1`, así que ese cap no se debe dar por aplicado. Cloud Run puede cerrar WebSockets al llegar a 3600 segundos; el cliente reconecta y recupera sesión/estado de cuenta en PostgreSQL. Movimiento efímero se pierde al reiniciar y se resincroniza al reconectar.

## Región, WebSockets y latencia

`us-central1` (Iowa) es una región Cloud Run disponible y entra en Tier 1 de precio. Neon `ID_PRIVADO` / `null-city-game` está en `aws-us-east-2`, PostgreSQL 18. La branch independiente `nullcity-alpha` (`ID_PRIVADO`) se confirmó lista y sin datos iniciales de production; después del despliegue tiene siete migraciones, 0 usuarios y 0 sesiones. El DSN directo se usó en memoria con `sslmode=verify-full`; nunca se imprimió. Neon `production` no se modificó.

Cloud Run Iowa y Neon Ohio están en regiones distintas. La app ya responde en Cloud Run y `/health/db` prueba la conexión, pero falta medir RTT desde ambos jugadores y realizar un soak Cloud Run de horas. El cliente reconecta al reiniciar o expirar la solicitud. [Regiones/precios Cloud Run](https://cloud.google.com/run/pricing), [WebSockets Cloud Run](https://docs.cloud.google.com/run/docs/triggering/websockets), [timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout).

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

Se creó un presupuesto mensual de **MXN 10** (la moneda de la cuenta) en Billing account `0121A8-3781AD-FE2E22`, filtrado al proyecto `PROYECTO_GCP`, con umbrales 50/80/100. ID: `45733a9f-3ad7-4228-b6fc-c3e987177fa8`. Sin canales explícitos, Billing notifica a los usuarios con roles Billing Account Administrator/User. Las alertas no limitan consumo y pueden retrasarse; MXN 10 es un umbral de alerta bajo, no se debe interpretar como límite mensual.

```sh
gcloud billing budgets create \
  --billing-account=BILLING_ACCOUNT_ID \
  --display-name='NULLCITY Cloud Run private alpha' \
  --budget-amount=10 \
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

## Google Cloud desplegado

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

# [MUTACIÓN GCP ya realizada] APIs, Artifact Registry e identidad de runtime.
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --project="$PROJECT_ID"
gcloud artifacts repositories describe "$REPOSITORY" --project="$PROJECT_ID" --location="$REGION" >/dev/null 2>&1 || gcloud artifacts repositories create "$REPOSITORY" --repository-format=docker --location="$REGION" --description='NULL//CITY private alpha images' --project="$PROJECT_ID"
gcloud iam service-accounts describe "$RUN_IDENTITY" --project="$PROJECT_ID" >/dev/null 2>&1 || gcloud iam service-accounts create nullcity-run --display-name='NULL//CITY Cloud Run runtime' --project="$PROJECT_ID"

# Los secretos ya existen y el runtime tiene acceso mediante bindings por recurso.
# Para una rotación futura, introducir valores por prompt oculto; no ponerlos en argumentos, Git o logs.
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

# [DESPLIEGUE YA REALIZADO] el alta exige código secreto; API/salas requieren sesión e invitación.
PREVIOUS_REVISION="$(gcloud run services describe "$SERVICE" --project="$PROJECT_ID" --region="$REGION" --format='value(status.traffic[0].revisionName)' 2>/dev/null || true)"
gcloud run deploy "$SERVICE" \
  --project="$PROJECT_ID" --region="$REGION" --image="$IMAGE" \
  --platform=managed --allow-unauthenticated \
  --service-account="$RUN_IDENTITY" \
  --port=8080 --cpu=1 --memory=512Mi --min=0 --max=1 --concurrency=20 \
  --cpu-throttling \
  --timeout=3600 \
  --set-env-vars=APP_ENV=production \
  --set-secrets=DATABASE_URL=nullcity-database-url:latest,NULLCITY_ALPHA_INVITE_A=nullcity-alpha-invite-a:latest,NULLCITY_ALPHA_INVITE_B=nullcity-alpha-invite-b:latest
```

El primer intento incluyó `PORT` en `--set-env-vars`; Cloud Run rechazó el nombre reservado antes de crear revisión. El comando final lo quitó y Cloud Run inyectó `PORT=8080`. Se creó la revisión `null-city-00001-s87` y recibió 100% de tráfico. Para una actualización, capturar la revisión previa y revertir tráfico con `gcloud run services update-traffic "$SERVICE" --project="$PROJECT_ID" --region="$REGION" --to-revisions="${PREVIOUS_REVISION}=100"`. La revisión anterior no existe en esta primera publicación.

No pasar `--use-http2`, no fijar min instances, no crear Load Balancer/VPC connector/Redis/Cloud SQL. `--allow-unauthenticated` publica archivos estáticos y `/health`; la creación de sesión requiere secreto de alta y las demás API/WebSockets requieren token de sesión. El enlace público no sustituye una revisión de seguridad.

La conexión de `nullcity-alpha` se obtuvo con `neon connection-string nullcity-alpha --project-id ID_PRIVADO --ssl verify-full` y se capturó solo en memoria. El DSN no se escribió en `.env`, Git, logs ni frontend. El rol runtime `nullcity_app` es login no superuser, sin crear DB/roles, sin replicación ni bypass RLS; tiene permisos limitados a tablas que usa el backend, no a `schema_migrations`. Su DSN está en `nullcity-database-url`; Cloud Run recibe `DATABASE_URL` solo desde Secret Manager.

## Migraciones Neon: paso manual, versionado y explícito

El arranque no migra. `go run . migrate` sigue aceptando solo PostgreSQL loopback con DB `test`. `go run . migrate-cloud` requiere `ALLOW_CLOUD_MIGRATIONS=YES`, DSN directo (rechaza `-pooler`) con `sslmode=verify-full`, host exacto de `nullcity-alpha` y DB `neondb`. El historial registra SHA-256 por archivo, rechaza checksum distinto y rechaza versiones registradas sin archivo correspondiente. Para filas antiguas con checksum `NULL`, la primera migración explícita agrega el checksum actual como baseline; eso no prueba el contenido histórico previo. La suite local comprobó migración 001–008, mismatch y versión huérfana. Neon `nullcity-alpha` conserva las siete migraciones/checksums que ya tenía; `production` no se consultó ni modificó en esta preparación.

Preparación local del 21-dic-2026: `server-go/migrations/008_player_journal.sql` es la única migración pendiente para la alfa; SHA-256 actual `ee0aec17f8902777b3665a69ea09e0b984572d4a5b8aefc225dc495c831b75dc`. Se aplicó y probó solo en PostgreSQL desechable local. Agrega preferencias, bitácora y eventos de práctica no evaluados. Incluye grants mínimos condicionales para el rol runtime `nullcity_app`; una consulta local confirmó sus permisos de tabla/secuencia y que no puede leer `schema_migrations`. No correr `migrate-cloud` hasta recibir autorización explícita.

La imagen candidata local `nullcity:first-session-candidate-47640ad` tiene ID `sha256:c4f149609596a63ee6514196704b627139d3823e43e7cf5ec54b24410e244eab`. Procede del commit local `47640ad9da97fc3f4fc543abd3639182d4f1d670` (todavía no enviado al remoto), corre como UID 65532, mide 35,589,313 bytes, no contiene JDK/evaluador y pasó un E2E cooperativo de dos navegadores contra el contenedor. Se usó PostgreSQL local desechable y origen local explícito; esta verificación no acredita todavía un despliegue con APP_ENV production/TLS Neon.

La migración fue autorizada, revisada y ejecutada en `nullcity-alpha` tras probar localmente. Se confirmó por TLS `verify-full` que el destino era la base `neondb` en el endpoint exacto de esa branch. La consulta posterior de solo lectura encontró 7 migraciones con 7 checksums, 0 usuarios, 0 slots reclamados y 0 sesiones activas. Neon `production` no se tocó.

```sh
read -r -s -p 'Neon migration URL exacta: ' MIGRATION_DATABASE_URL; printf '\n'
ALLOW_CLOUD_MIGRATIONS=YES \
MIGRATION_DATABASE_URL="$MIGRATION_DATABASE_URL" \
MIGRATION_EXPECTED_HOST='ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech' \
MIGRATION_EXPECTED_DATABASE='neondb' \
go run . migrate-cloud
unset MIGRATION_DATABASE_URL
```

El host/base son identificadores no secretos. El comando codifica el host de alfa y rechaza production, host distinto y pooler. Nunca migrar desde el `ENTRYPOINT` normal.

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

La imagen contiene solo el backend; Playwright levanta el frontend compilado en otro origen:

```sh
docker build --platform=linux/amd64 -t nullcity:local-alfa .
# Con PostgreSQL desechable, migrado explícitamente como se describe en README.
docker run --rm -d --name nullcity-local-app \
  -e APP_ENV=development -e PORT=8080 \
  -e DATABASE_URL='postgres://nullcity:LOCAL_ONLY@nullcity-db:5432/nullcity_test?sslmode=disable' \
  -e NULLCITY_ALLOWED_ORIGINS='http://127.0.0.1:4173' \
  --network nullcity-local-test -p 127.0.0.1:18080:8080 nullcity:local-alfa
curl --fail http://127.0.0.1:18080/health/db
VITE_BACKEND_ORIGIN='http://127.0.0.1:18080' pnpm build
PLAYWRIGHT_BASE_URL='http://127.0.0.1:4173' pnpm test:e2e:two-origin
docker stop nullcity-local-app
```

Prueba previa: `pnpm test:e2e` 3/3. La imagen `APP_ENV=production` se probó con dos contextos, PostgreSQL local desechable TLS `verify-full`, códigos A/B, recuperación de cuenta, rotación, reinicio, reconexión y PGlite. En producción la CSP bloquea ejecución JavaScript/TypeScript en el editor; la interfaz explica que no se ejecutó y no registra aprobación. La sesión prolongada local de cinco minutos pasó en 5.4 min (1/1). Las migraciones 001–007 se aplicaron solo a PostgreSQL local. Esto no prueba Neon ni el proxy real de Cloud Run.

La imagen se limitó a `--cpus=1 --memory=512m`. En las muestras `docker stats` de la corrida E2E prolongada, el máximo observado fue 3.223 MiB (0.63%) y 0.00% CPU; `docker inspect` confirmó 512 MiB, 1 vCPU y UID 65532. Esto solo cubre cinco minutos en el host local: no certifica Cloud Run, conexiones reales al Neon remoto ni sesiones de horas.

La imagen desplegada era de 34,933,953 bytes. El candidato local `nullcity:first-session-candidate-47640ad`, ID `sha256:c4f149609596a63ee6514196704b627139d3823e43e7cf5ec54b24410e244eab`, mide 35,589,313 bytes y corre como UID 65532. Su filesystem final no contiene evaluador/JDK/javac, `.env`, Node/pnpm/npm, fuentes de Go ni dependencias de desarrollo. Las variables declaradas por la imagen son `PATH`, `SSL_CERT_FILE`, `PORT` y `APP_ENV`; no incluyen credenciales. No aparecen referencias localhost en el bundle. Se probó HTTP y `/health/db` localmente (200), y Playwright con dos navegadores sobre la imagen compilada pasó generador, robot y reconexión WebSocket. El contenedor usó PostgreSQL desechable y `NULLCITY_ALLOWED_ORIGINS=http://127.0.0.1:18080`; esto no prueba TLS de Cloud Run ni autoriza push/deploy.

La auditoría local de rutas comprobó que los IDs salen de sesiones bearer (hash de token almacenado, expiración de 30 días, revocación), que entrar a una sala requiere pertenencia y token de invitación, que el servidor limita una sala a dos conexiones y que reemplaza el ID del emisor WS. En producción el alta requiere dos códigos distintos, cada uno reclama un slot persistido A/B; reusar códigos y un tercero fueron rechazados. `/api/progress` y `/api/inventory` no aceptan escrituras del cliente: las falsificaciones recibieron 405 y no crearon filas. Enviar `coins:999` no alteró la recompensa fija; la recompensa cooperativa solo se concedió una vez tras contribuciones de ambos jugadores.

El cierre local implementa recuperación con código aleatorio de un solo uso almacenado como hash y rotación, cierre de sesiones y sockets anteriores, revocación de códigos en tabla, 4 KiB por frame WS y 60 mensajes/s por socket. HTTP usa 120 requests/minuto por sesión válida, 120 anónimos/minuto y techo global 600/minuto; poda buckets expirados y limita a 4096 entradas. Ignora `X-Forwarded-For` manipulable. CSP bloquea JS inline/eval general, permite WebAssembly para PGlite y pasó la consulta SQL en navegador. La ejecución manual de JavaScript/TypeScript está explícitamente bloqueada en producción por CSP; la UI explica que no se ejecutó y no registra el intento como correcto. SHA-256 se verifica por migración y se detectan versiones DB sin archivo. No hay identidad nominal detrás de códigos bearer. No se ejecutó aceptación hostil Java ni se desplegó.

## Verificación remota actual

```sh
curl --fail --silent --show-error https://null-city-fgb3wcbcda-uc.a.run.app/health/db
PLAYWRIGHT_BASE_URL=https://null-city-fgb3wcbcda-uc.a.run.app \
  pnpm exec playwright test e2e/cloud-alpha-shell.spec.ts
```

El 20-dic-2026 `GET /`, `/health` y `/health/db` devolvieron HTTP 200; `/health/db` respondió `{"database":"connected"}`. `cloud-alpha-shell.spec.ts` pasó 1/1 con dos contextos Chromium separados: ambos cargaron la interfaz del juego y la API; cada contexto intentó registro con una cadena falsa y fue rechazado por la puerta de invitación. No se consumieron los códigos reales. Esto comprueba el frontend servido, DB y restricción de alta desde Cloud Run. **No afirma que dos cuentas remotas se hayan unido a una partida**, ni mide CPU/RAM de un soak: la E2E completa con dos usuarios y `docker stats` de cinco minutos siguen siendo pruebas locales. No se canjearán los dos slots de registro durante la prueba remota porque están reservados para las dos personas de la alfa.

Para obtener cada código en un terminal personal y compartirlo en privado con su participante, sin pegarlo en el chat ni registrarlo en shell history:

```sh
export CLOUDSDK_CORE_ACCOUNT=correo@example.com
gcloud secrets versions access latest --project=PROYECTO_GCP --secret=nullcity-alpha-invite-a
gcloud secrets versions access latest --project=PROYECTO_GCP --secret=nullcity-alpha-invite-b
```

Cada participante debe guardar su código de recuperación fuera del navegador. Si cualquiera de las invitaciones se filtra, detener el servicio y usar el comando `revoke-alpha-invite` descrito arriba antes de reanudar la alfa.

## Eliminación futura

Tras una autorización, retirar el servicio, imagen y repositorio cuando ya no hagan falta; secretos solo tras confirmar que ninguna revisión/servicio los usa. Borrar Cloud Run detiene los requests, pero Artifact Registry, Secret Manager y Neon permanecen facturables o activos por separado.

```sh
gcloud run services delete null-city --region=us-central1 --project=PROYECTO_GCP
gcloud artifacts docker images delete 'us-central1-docker.pkg.dev/PROYECTO_GCP/nullcity/nullcity:alpha-648b78f36cfb' --delete-tags --quiet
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

- El acceso y despliegue se hicieron con la identidad personal fijada por variable de entorno; no se realizaron mutaciones con una identidad de la empresa. La configuración guardada de gcloud puede revertir a la empresa, así que mantener `CLOUDSDK_CORE_ACCOUNT=correo@example.com` en cada comando GCP.
- Latencia real desde ambos jugadores y uso real del proyecto Neon no medidos.
- Los códigos de alta y recuperación son credenciales bearer, no identidad nominal. CSP/XSS y límites locales están implementados; falta validar el proxy real de Cloud Run y la experiencia organizativa de resguardo de recuperación.
- `migrate-cloud`/`revoke-alpha-invite` usan la conexión directa de `nullcity-alpha` (`neondb`) con TLS `verify-full`, host fijado y opt-in. `migrate-cloud` se ejecutó explícitamente; migraciones 001–007 y checksums se verificaron en esa branch y en PostgreSQL local TLS.
- La prueba local prolongada de cinco minutos con dos sesiones pasó; el uso muestreado fue bajo. No se puede afirmar una prueba Cloud Run de horas sin desplegar; 512 MiB todavía no queda certificado para soak Cloud Run.
- La intención es desplegar con max 1, pero el spec actual no mostró ese campo; verificar o fijarlo antes de considerar invariable el límite. Una interrupción de revisión puede cerrar WebSockets; reconectan, pero el estado transitorio se reconstruye al unirse. El servicio existente está activo; no borrarlo como si aún no existiera.
- Las competencias/repasos educativos siguen locales y Java no está conectado/habilitado. La web y actividades sí funcionan sin evaluador ni servicios de IA.

## Corte de frontend Vercel Hobby (21-dic-2026)

Se desplegó el frontend estático del repositorio a Vercel Hobby personal (`darktotem2703`), proyecto `null-city`, equipo `darktotem2703s-projects`. El deployment `dpl_7onpzZ1NbTgs6J94hMWwGWTnXVTF` quedó READY y alias de producción `https://null-city-tau.vercel.app`. La cuenta ya estaba autenticada con Vercel CLI. La URL pública respondió 200; el origen sólo hospeda recursos estáticos. No se contrataron add-ons/planes.

Antes de crear la revisión Go se leyó la branch Neon de forma explícita: proyecto `ID_PRIVADO`, branch `nullcity-alpha` `ID_PRIVADO`, base `neondb`, host `ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech`. El host de `production` es diferente. Ledger previo 001–008; se presentó el pendiente exacto `009_workspace_tasks.sql` con SHA-256 `7825e3b0d46054d3a7d26b91ca7fa92175ad1d24610c4bd4e41438e2f48bbfff`. Se aplicó solo con `migrate-cloud`, opt-in explícito y TLS `verify-full`; ledger posterior registra 001–009 con ese checksum y grants de SELECT/INSERT/UPDATE/DELETE más USAGE de secuencia para `nullcity_app`. Neon `production` no fue modificado.

La imagen local `ID_PRIVADO` pasó build, Go `-race`, migraciones locales 001–009 y E2E cross-origin 5/5 contra PostgreSQL disposable. Se subió al Artifact Registry existente con digest `sha256:867f19ccfe099001e182706befb0c6349d10f2848bcd308834d37caa25b95bf2`. Cloud Run creó `null-city-00003-zek` con 1 vCPU/512 MiB, min 0/max 1, concurrency 20, timeout 3600, `APP_ENV=production`, mismo service account/secrets y `NULLCITY_ALLOWED_ORIGINS=https://null-city-tau.vercel.app`. Primero se etiquetó sin tráfico, se verificaron health/DB, CORS y handshake WSS, luego pasó a 100%. La revisión `null-city-00002-pb8` sigue preservada para rollback.

Validación remota sin códigos reales: `/`, `/health`, `/health/db` en la revisión candidata 200; GET sin token a `/api/workspace/tasks` 401; CORS preflight 204 con ACAO sólo para el origen Vercel; handshake WSS con `Origin` Vercel 101, sin enviar token. Playwright sobre la URL Vercel pasó `e2e/vercel-cloud-origin.spec.ts` 1/1: carga de UI, asset cacheable immutable, API protegida por auth y WSS. Ninguna invitación fue consumida; tampoco se crearon cuentas remotas. La conexión de dos cuentas autorizadas todavía no se probó.

Rollback de tráfico conservado:

```sh
gcloud run services update-traffic null-city --project=PROYECTO_GCP --region=us-central1 --to-revisions=null-city-00002-pb8=100
```

La versión Cloud Run same-origin permanece accesible. La URL nueva y Cloud Run no comparten `localStorage`; la recuperación entre orígenes necesita el código de recuperación individual.

No se midió uso real antes/después de CDN ni se certifica ahorro GCP: cualquier WebSocket abierto mantiene activa la instancia. Faltan sesión de juego real con ambos jugadores, latencia/FPS/dispositivos físicos, y comparación de métricas de transferencia/costo. El evaluador Java sigue cerrado.

## Despliegue de Data Vault (21-dic-2026)

- Neon `nullcity-alpha` (host `ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech`, `neondb`): se aplicó solo `010_story_checkpoints.sql` con `migrate-cloud` (SHA-256 `1fb992d32065a135575024c8d4c6808cd285dcf30d9823981e860e15c9ff385a`); ledger 001–010 y grants `INSERT/SELECT/UPDATE` para `nullcity_app` en `player_story_checkpoints`. `production` no se modificó.
- Imagen `datavault-a9c85adeb23e`, digest `sha256:6ab1c324f91fdbfb35824c1e442cc18b77c62d04c977bbd7a2a17b61e476290b`. Revisión `null-city-00005-rey` (la 00004 falló al crearse por un tag demasiado corto y no sirvió tráfico). Se verificó sin tráfico (`/`, `/health`, `/health/db` 200; API sin token 401; CORS 204 solo para el origen Vercel; WSS 101; 1 vCPU, 512 MiB, concurrency 20, timeout 3600, maxScale 1; secretos como referencias) y luego pasó a 100%. `null-city-00003-zek` queda para rollback: `gcloud run services update-traffic null-city --project=PROYECTO_GCP --region=us-central1 --to-revisions=null-city-00003-zek=100`.
- Vercel: deployment `dpl_ETX1whrXucrAYReECqG2fRPR6MRb` READY en el alias `https://null-city-tau.vercel.app`; el chunk de Data Vault y su Worker responden 200 con `worker-src 'self' blob:`. `e2e/vercel-cloud-origin.spec.ts` remoto 1/1.
- No probado en remoto: la misión con cuentas reales (para no consumir las dos invitaciones) ni rendimiento en equipos reales.

## Backend sin frontend (24-dic-2026)

- Antes de este cambio el tráfico estaba en `null-city-00007-dow` (imagen `story-8710f1da26e2`, creada el 24-dic-2026), que no había quedado registrada aquí.
- Cambio de código: `OPTIONS` se contesta antes de los limitadores y ya no gasta el cupo anónimo ni el global. Lo cubre `TestPreflightDoesNotSpendRateLimit`; `go test -race` pasó 22/22 con PostgreSQL desechable.
- Imagen `ID_PRIVADO`, 13,704,385 bytes, UID 65532, digest `sha256:f197c71b653f7105649bfddfd118071a6ba47484c8f5e907ed5609ca6815db44`.
- Revisión `null-city-00009-zer`: 1 vCPU, 512 MiB, máximo 1, sin mínimo, concurrencia 20, timeout 3600, mismos secretos por referencia y `NULLCITY_ALLOWED_ORIGINS=https://null-city-tau.vercel.app`. Se verificó sin tráfico y luego pasó a 100%.
- Comprobado en la URL pública: `/health` y `/health/db` 200; `/api/workspace/tasks` y `/api/story/checkpoint` sin token 401; `OPTIONS` desde Vercel 204 con el origen exacto y sin cabecera para un origen ajeno; WebSocket 101 para Vercel y 403 para uno ajeno; `/` 404. Pruebas `@cloud` 2/2, sin usar invitaciones.
- Neon: se ejecutó `migrate-cloud` en `nullcity-alpha` y no hubo nada que aplicar. El historial leído tiene 001–010; la 010 es del 21-dic-2026 (22-dic 05:48 UTC) y su checksum coincide. `production` no se tocó.
- No probado: partida con cuentas reales.

Rollback inmediato:

```sh
CLOUDSDK_CORE_ACCOUNT=correo@example.com gcloud run services update-traffic null-city \
  --project=PROYECTO_GCP --region=us-central1 --to-revisions=null-city-00007-dow=100
```

## Ronda de puertas (24-dic-2026)

- Primero el backend y luego el frontend: el servidor anterior ignora la acción `duo-state`.
- Imagen `duo-bf62946433fe`, digest `sha256:92f3bccc1d15989fcf28ce6412591746b19233f234b5555e2be99a6dafa5719e`, construida del commit `bf62946`. Revisión `null-city-00011-wov`, misma configuración que la anterior; se verificó sin tráfico y pasó a 100%. Rollback: `null-city-00009-zer`.
- Vercel: `dpl_5p9XhnUMKKEv3yV3TeEvPwrvZCp5` READY. Comprobado en público: `/health`, `/health/db`, 401 sin token, CORS, WebSocket 101/403 y dos pruebas `@cloud`, sin usar invitaciones.
- Neon: sin migraciones. No probado: el reto en línea con cuentas reales.

## Sesión que no se pierde (24-dic-2026)

- El backend responde 503, no 401, cuando falla la base; antes el cliente lo tomaba como sesión vencida y la borraba.
- Imagen `permisos-d142a2f44e04`, digest `sha256:c2545bc7bfe4e7cffab880c633e813109586aa06d85a6bd1b45d3696f6042f46`, del commit `d142a2f`. Revisión `null-city-00013-som`, misma configuración; se verificó sin tráfico y pasó a 100%. Rollback: `null-city-00011-wov`.
- Vercel: `dpl_4AZe798FzAMCccg13fqjTSKP6kJw` READY. Comprobado en público: `/health`, `/health/db`, 401 sin token, CORS, WebSocket 101/403 y dos pruebas `@cloud`, sin usar invitaciones. Neon: sin migraciones. No probado en línea con cuentas reales.

## Avance en la cuenta (24-dic-2026)

- Orden: migración, backend, frontend. Neon `nullcity-alpha`: se aplicó solo `011_player_saves.sql` con `migrate-cloud` (SHA-256 `36cbd461b85f1d6b1b859bd3c9657cf59d11e2a9b8439b22725dc1daa7abacfd`); el historial tiene 001–011 y `nullcity_app` recibió `INSERT/SELECT/UPDATE` en `player_saves`. `production` no se tocó.
- Imagen `avance-e7fc59d842d6`, digest `sha256:b410731345a05e446abc1a0e4b9ac1e1fae4b62645baf7778b74dfbe80822267`, del commit `e7fc59d`. Revisión `null-city-00015-wur`, misma configuración; se verificó sin tráfico y pasó a 100%. Rollback: `null-city-00013-som` (la tabla nueva no le estorba).
- Vercel: `dpl_B179pFTBHnthgsEBorvSnrrpfCNy` READY. Comprobado en público: `/health`, `/health/db`, 401 sin token (también `/api/save`), CORS, WebSocket 101/403 y dos pruebas `@cloud`, sin usar invitaciones. No probado en línea con cuentas reales.

## Historia completa y Extras (26-dic-2026)

- Solo frontend: Vercel `dpl_5hZtLVkiq2KVF7bNQckmb1yLVqwz` READY, del commit `9c0f6c2`. Cloud Run sigue en `null-city-00015-wur` y Neon no cambió. Rollback del frontend: `dpl_B179pFTBHnthgsEBorvSnrrpfCNy`.
- Comprobado en público: revisión del backend 10/10, dos pruebas `@cloud` y el contenido nuevo en el bundle, sin usar invitaciones. No probado en línea con cuentas reales.

## La ciudad entera (28-dic-2026)

- Orden: backend y luego frontend. En el servidor solo cambian los precios del hogar (10, 4 y 6). Neon: sin migraciones.
- Imagen `ciudad-8fc98d0354b5`, digest `sha256:606ef29d5b02dc930586009eb3a2b176bc0228b99e56183159c695aae63f48a4`, del commit `8fc98d0`. Revisión `null-city-00017-dub`, misma configuración; se verificó sin tráfico y pasó a 100%. Rollback: `null-city-00015-wur`.
- Vercel: `dpl_BWQWLWEF7ehG39VU63tUxbqVPmAs` READY. Rollback del frontend: `dpl_5hZtLVkiq2KVF7bNQckmb1yLVqwz`. Ese frontend no conoce los distritos: al guardar, quitaría sus luces de la cuenta.
- Comprobado en público: `/health`, `/health/db`, 401 sin token, CORS, WebSocket 101/403, los 120 niveles en el bundle y dos pruebas `@cloud`, sin usar invitaciones. El flujo de GitHub Actions pasó. No probado en línea con cuentas reales.

## React y pantallas (28-dic-2026)

- Solo frontend: Vercel `dpl_5LNiAm6AjhdrPazVaYqLgAw7MPiX` READY, del commit `8b13816`. Cloud Run sigue en `null-city-00017-dub` y Neon no cambió. Rollback del frontend: `dpl_BWQWLWEF7ehG39VU63tUxbqVPmAs`; ese no conoce los muelles de React y al guardar quitaría sus luces de la cuenta.
- Comprobado en público: backend, contenido nuevo en el bundle y dos pruebas `@cloud`, sin usar invitaciones. No probado con cuentas reales ni en teléfonos físicos.

## Ocho escenas (29-dic-2026)

- Solo frontend: Vercel `dpl_3qszMHqrmieegPRydWU94MYLqDJL` READY, del commit `4b14e83`. Cloud Run y Neon sin cambios. Rollback del frontend: `dpl_5LNiAm6AjhdrPazVaYqLgAw7MPiX`.
- Comprobado en público: backend, escenas en el bundle y dos pruebas `@cloud`, sin usar invitaciones.

## Más formas correctas de resolver (29-dic-2026)

- Solo frontend: Vercel `dpl_BJ3qpDFEGDhjHV2uLMmgcQNkm2qA` READY, del commit `cfb36f3`. Cloud Run y Neon sin cambios. Rollback del frontend: `dpl_3qszMHqrmieegPRydWU94MYLqDJL`.
- Comprobado en público: backend, contenido nuevo en el bundle y dos pruebas `@cloud`, sin usar invitaciones. No probado con cuentas reales.

## Java real en el navegador (29-dic-2026)

- Solo frontend: Vercel `dpl_6uxuheghWAxxdssGPEVXfV1mrwWn` READY, del commit `1741071`. Cloud Run y Neon sin cambios. Rollback del frontend: `dpl_BJ3qpDFEGDhjHV2uLMmgcQNkm2qA`.
- Comprobado en la URL pública: los archivos de `/java/v1/` responden 200, con su propia CSP e inmutables; la portada no lleva `'unsafe-eval'`; un Chromium limpio abrió Java en 0.8 s y terminó su primer programa en 3.5 s. Pruebas `@cloud` 2/2, sin usar invitaciones.
- En los primeros segundos tras publicar, `/java/v1/` respondió 404 y luego 200: esperar un momento antes de comprobar.

## Repaso, datos propios y servidor ordenado (29-dic-2026)

- Orden: migración, backend, frontend. Neon `nullcity-alpha`: se aplicó solo `012_notebook_delete.sql` con `migrate-cloud` (SHA-256 `15263e257334e0166e7a96ddca39b224cfd38b678433a91a72d07d1378696cee`); `nullcity_app` recibió `DELETE` en `notebook_entries`. Historial 001–012. `production` no se tocó.
- Imagen `orden-fd7966048317`, digest `sha256:11a18927ff59ede29132faedfcb00688e58f6f393094d352cbdb2265cccc809e`, del commit `fd79660`. Revisión `null-city-00019-zob`, misma configuración; se verificó sin tráfico y pasó a 100%. Rollback: `null-city-00017-dub` (tiene pgx 5.7.2, con avisos de seguridad conocidos).
- Vercel: `dpl_CKf2GLEUVA2fzG72CHPBx3hVScwu` READY. Rollback del frontend: `dpl_6uxuheghWAxxdssGPEVXfV1mrwWn`.
- Comprobado en público: salud, 401 sin token, CORS y su caché de dos horas, WebSocket 101/403 y las pruebas `@cloud`, sin usar invitaciones. Antes de publicar: 73 de 73 E2E locales, unitarias, `go test -race`. No probado: borrar una nota con una cuenta real.

## Archivos grandes divididos (29-dic-2026)

- Solo frontend: Vercel `dpl_DVUUSDQw1viLAEcNS8moDGx8gbWz` READY, del commit `53271cb`. Cloud Run sigue en `null-city-00019-zob` y Neon no cambió. Rollback del frontend: `dpl_CKf2GLEUVA2fzG72CHPBx3hVScwu`.
- Antes de publicar: 73 de 73 E2E locales, 385 unitarias y revisión independiente. En público: pruebas `@cloud` 2/2, Java en el navegador, CORS y WebSocket, sin usar invitaciones. No probado con cuentas reales ni teléfono físico.

## Repaso en la cuenta (29-dic-2026)

- Orden: backend y luego frontend; el servidor anterior rechaza guardados con `review`. Neon: sin migraciones.
- Imagen `repaso-79a39ba4bbfe`, digest `sha256:e4fabf601cafb9a068ec1745efdba193ee63de67195cbcedcefe6b6bfccb8ebd`, del commit `79a39ba`. Revisión `null-city-00022-dag`, misma configuración; se verificó sin tráfico y pasó a 100%.
- Vercel: `dpl_6Q8FWJpfA6jB5xoot5RGGxybWjF2` READY. **Rollback: primero el frontend** (`dpl_DVUUSDQw1viLAEcNS8moDGx8gbWz`) y después el backend (`null-city-00019-zob`); al revés, las páginas nuevas no podrían guardar.
- Comprobado en público: salud, 401 sin token, CORS, WebSocket 101/403, Java en el navegador y pruebas `@cloud` 2/2, sin usar invitaciones. No probado con cuentas reales.

## Distritos 1 a 8 más variados (29-dic-2026)

- Solo frontend: Vercel `dpl_BMCZx4zP1txw7wWfb1AsFQDDxU8T` READY, del commit `f5031e4`. Cloud Run sigue en `null-city-00022-dag` y Neon no cambió. Rollback del frontend: `dpl_6Q8FWJpfA6jB5xoot5RGGxybWjF2`.
- Antes de publicar: 75 de 75 E2E locales y 380 unitarias. En público: pruebas `@cloud` 2/2, Java en el navegador y los retos nuevos en el sitio, sin usar invitaciones.

## Escenas de los distritos 9 a 20 (29-dic-2026)

- Solo frontend: Vercel `dpl_FR7cq9AFCV7NQtLUGBs6cV4GYHCg` READY, del commit `606262a`. Cloud Run sigue en `null-city-00022-dag` y Neon no cambió. Rollback del frontend: `dpl_BMCZx4zP1txw7wWfb1AsFQDDxU8T`.
- Antes de publicar: 76 de 76 E2E locales y 380 unitarias. En público: pruebas `@cloud` 2/2, Java en el navegador y las doce escenas en los archivos servidos, sin usar invitaciones.
