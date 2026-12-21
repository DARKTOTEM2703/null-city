# NULL//CITY

NULL//CITY es una academia cooperativa de formación Full Stack con Java/Spring Boot y Angular, inglés técnico progresivo y una campaña cerrada de 20 distritos/120 niveles, más 12 niveles opcionales de React.

## Estado comprobado

El código actual está en el repositorio privado [DARKTOTEM2703/null-city](https://github.com/DARKTOTEM2703/null-city), rama `main`. `.env.local`, `.neon`, dependencias, artefactos de build y capturas locales quedaron fuera del commit; `gitleaks` no halló secretos en los archivos versionados.

- Las salas privadas, autenticación, multijugador Phaser/WebSocket y persistencia PostgreSQL local están comprobados. El movimiento se sincroniza en memoria; cada estudiante conserva su progreso.
- Los 120 niveles y 12 opcionales de React ahora tienen un contrato declarativo de misión: situación y fallo observable, explicación, código comentado, reto manual, puerta de validación, efecto/recompensa condicionados, actividad individual, revisión 1/3/7/14/30, roles cooperativos, inglés y dificultad individual. Todos siguen `designed`; esto especifica el trabajo pendiente, no afirma 132 misiones jugables.
- Boot Sequence presenta seis misiones, cinco actividades manuales por nivel, vocabulario A1/A2, borradores individuales y nuevas viñetas cyberpunk con lluvia, el relé y diálogo de pareja/Nova. La escena narrativa no representa una aprobación ni activa recompensas.
- El inglés tiene selección independiente de Java y un calendario de repaso individual 1/3/7/14/30 días.
- Hay un servicio Java 21 independiente con runner `javac`; se comprobaron fixtures confiables y concurrentes, no código de estudiantes. La ejecución arbitraria sigue **deshabilitada** hasta completar pruebas hostiles aisladas.
- Ningún nivel de Boot Sequence se marca como terminado. La ejecución Java sigue deshabilitada.
- Se implementó el apartamento compartido inicial y ahora incluye atlas pixel art original de la pareja adulta, animaciones de caminar/sentarse/abrazarse/bailar, Café Lúmen y azotea compartida, introducción narrativa de Nova y un ambiente musical local.
- La persistencia de monedas, recompensa cooperativa y catálogo decorativo de PostgreSQL se conserva. Acciones/espacios se sincronizan por WebSocket. El abrazo requiere aceptación explícita en el servidor; rechazar no ejecuta animación. No hay compras con dinero real ni rachas/castigos.

## Evaluador Java 21: estado local comprobado

El preflight de Bubblewrap ya pasa con los perfiles AppArmor locales cargados; `kernel.apparmor_restrict_unprivileged_userns=1` se conservó y no se cambió la configuración del sistema. El error `bwrap: execvp /lib` se corrigió en la composición de `ProcessBuilder`: cada `--ro-bind-try` tiene origen/destino contiguos, el JDK se monta de solo lectura en `/jdk`, y el separador `--` queda justo antes del comando. El preflight ejecuta `/usr/bin/true`, `java -version`, `javac -version` y arranque del módulo `jdk.jartool`. El argv efectivo se imprime sin variables secretas ni fuente de estudiantes.

`pnpm test:java-evaluator` pasó con compilación real Java 21 de fixtures confiables de D01-N1..N6, diagnósticos de sintaxis inválida, casos visibles/ocultos y dos compilaciones concurrentes separadas. Los ajustes incluyen límites JVM compatibles con el JDK, entorno UTF-8, montaje de entrada antes del tmpfs que oculta `/tmp`, y límites de procesos compatibles con el preflight local. Esto demuestra aceptación confiable/concurrente dentro del sandbox, no una auditoría hostil completa.

El evaluador continúa deshabilitado para estudiantes: no se ejecutó `SandboxAcceptance` hostil, ni se validaron exhaustivamente escape de archivos, secretos, red y ataques de recursos en una VM desechable. `/health` debe continuar en `enabled:false`; no conectar a Go ni habilitar `NULLCITY_ENABLE_ARBITRARY_CODE`. La suite hostil requiere un guest KVM/QEMU dedicado y marcador root-owned, no el host de desarrollo.

## Arquitectura

- Cliente: React, TypeScript, Vite y Phaser.
- Servidor de juego: Go, pgx, sesiones autenticadas, API HTTP y WebSockets.
- Fuente de verdad: PostgreSQL. Las migraciones se aplican con comando explícito sobre una base local desechable; el arranque normal no migra.
- SQL educativo: PGlite local, aislado de la base del juego.
- Evaluador Java: proceso separado en `evaluator-java/`, loopback local solamente; no está conectado al servidor Go ni habilitado para estudiantes.

Neon está configurado en el proyecto, pero las pruebas de juego usaron PostgreSQL desechable local y no conectaron Neon production. La branch schema-only `nullcity-alpha` ya existía, sin filas de production; al verificarla marcaba 0 segundos de compute. El plan/cuota del proyecto no se consultó. No se desplegó ni creó infraestructura GCP.

## Alfa privada desplegada en Cloud Run

Se añadió un `Dockerfile` multi-stage que compila React/Phaser con pnpm y el servidor Go con archivos estáticos embebidos; el runtime es distroless y no root. En producción el frontend usa REST y WebSocket del mismo origen. El evaluador Java no forma parte de la imagen. La imagen local pasó un Playwright E2E prolongado de 5.4 minutos con dos contextos, PostgreSQL desechable TLS `verify-full`, reinicio/reconexión, recuperación/rotación, PGlite y rechazo de una tercera alta. `docker stats` observó pico 3.223 MiB/512 MiB y 0.00% CPU bajo esa prueba local; no certifica carga de horas ni Cloud Run.

La alfa está publicada en [https://null-city-fgb3wcbcda-uc.a.run.app](https://null-city-fgb3wcbcda-uc.a.run.app), proyecto `PROYECTO_GCP`, región `us-central1`, revisión `null-city-00001-s87`. Usa 1 vCPU, 512 MiB, min 0/max 1, 20 concurrencias y timeout 3600 s. El contenedor es la imagen `alpha-648b78f36cfb` (digest `sha256:6cc7b3b48cb7829dbf23bb5ce1d1481e4e567ac855211837115af6cee012be28`), distroless/no root y sin JDK/evaluador Java. La interfaz React/Phaser, REST y WebSocket comparten origen HTTPS. La alfa está restringida por dos invitaciones distintas de un solo uso; no hay acceso IAM ni identidad nominal. Las invitaciones aún no se han reclamado.

Neon `nullcity-alpha` tiene las migraciones 001–007 con checksums y usa un rol runtime `nullcity_app` de privilegio limitado, con DSN TLS `verify-full` dentro de Secret Manager. Verificación de solo lectura reportó 0 cuentas, 0 slots reclamados y 0 sesiones activas. Neon `production` no se modificó. Se creó el presupuesto de alertas `NULLCITY Cloud Run private alpha`, MXN 10, con umbrales 50/80/100%; es un umbral de aviso bajo, no un límite de gasto. Los comandos, permisos, evidencia y reversión están en [docs/cloud-run-private-alpha.md](docs/cloud-run-private-alpha.md).

Verificación en nube: `GET /` y `GET /health/db` devolvieron HTTP 200. Playwright pasó `e2e/cloud-alpha-shell.spec.ts` (1/1) en dos contextos independientes; comprobó interfaz, disponibilidad de DB y rechazo de códigos falsos sin consumir invitaciones. La prueba multiplayer completa con dos cuentas se conserva como evidencia local previa (E2E 3/3 con PostgreSQL desechable TLS `verify-full`, reconexión, reinicio y rechazo de tercero); aún no se han creado las dos cuentas remotas ni se ha medido un soak Cloud Run de horas. La app mantiene el mundo, vivienda, escenas, personajes, historia y actividades; el evaluador Java sigue cerrado y no bloquea la exploración.

En el diseño actual “alfa privada” significa dos códigos bearer distintos de un solo uso que ocupan slots A/B, más salas autenticadas de dos jugadores. El URL Cloud Run sería accesible públicamente; no se configuró IAM por usuario ni restricción de red. Los códigos no verifican nombres/identidades; cada cuenta sí entrega un código de recuperación de un solo uso que rota tras recuperarla. Si se necesita que ni el cliente ni `/health` sean públicos, definir acceso IAM antes de autorizar.

## Inicio local

Requisitos: Node.js 20.19+ o 22.12+, pnpm, Go, PostgreSQL y JDK 21.

En una terminal desde la raíz, para crear una DB de pruebas local desechable (requiere Docker local):

```sh
docker run --rm -d --name nullcity-local -e POSTGRES_USER=nullcity -e POSTGRES_PASSWORD=nullcity_local_only -e POSTGRES_DB=nullcity_test -p 127.0.0.1:55453:5432 postgres:16-alpine
cd server-go
ALLOW_LOCAL_MIGRATIONS=YES MIGRATION_DATABASE_URL='postgres://nullcity:nullcity_local_only@127.0.0.1:55453/nullcity_test?sslmode=disable' go run . migrate
DATABASE_URL='postgres://nullcity:nullcity_local_only@127.0.0.1:55453/nullcity_test?sslmode=disable' ADDR=127.0.0.1:8080 go run .
```

En otra terminal desde la raíz:

```sh
pnpm install
pnpm dev
```

Abre `http://127.0.0.1:5173`. Para detener la DB desechable cuando termines, interrumpe el servidor y ejecuta:

```sh
docker stop nullcity-local
```

El servicio evaluador puede inspeccionarse por separado con `./evaluator-java/run.sh`; actualmente informa `enabled:false` y rechaza evaluación. Nunca pongas `DATABASE_URL` en el frontend ni en logs. Para pruebas Go, usa el DSN local de arriba como `TEST_DATABASE_URL`; no apuntes estos comandos a Neon.

La suite local de producción usa PostgreSQL desechable TLS `verify-full`; comprueba recuperación/rotación, revocación de sesión y WebSocket anterior, códigos revocados, PGlite/editor bajo CSP, sincronización, reinicio y rechazo de tercero. Neon `nullcity-alpha` sí se migró explícitamente y tiene 7 checksums; `production` permanece intacto. La prueba remota de shell fue `PLAYWRIGHT_BASE_URL=https://null-city-fgb3wcbcda-uc.a.run.app pnpm exec playwright test e2e/cloud-alpha-shell.spec.ts` (1/1).

## Verificación

Con el backend Go conectado a PostgreSQL local desechable:

```sh
cd server-go && TEST_DATABASE_URL='postgres://USER:PASS@127.0.0.1:5432/nullcity_test?sslmode=disable' go test -count=1 -race ./...
cd .. && pnpm build
pnpm content:check
pnpm test:java-evaluator
pnpm test:e2e
```

El chequeo de catálogo valida las 132 misiones, ejemplos comentados y la puerta cerrada para niveles Java. Build/catalog check y Java evaluator se ejecutaron en esta fase; `pnpm test:e2e` se volvió a ejecutar con dos contextos contra PostgreSQL local desechable: 3/3 pasa tras los cambios de escenas y consentimiento; se generaron capturas del apartamento, Café Lúmen y la azotea para ambos jugadores. Playwright prueba la interfaz con dos contextos: mapa compartido, posiciones y acción cooperativa del relé, apartamento simultáneo, movimiento dentro del hogar, recompensa de monedas, compra y cambio sincronizado de iluminación, recuperación de la decoración al cerrar y volver, diálogo de Nova, alternancia de roles, niveles Java/inglés independientes, borradores aislados, rechazo de un tercero y laboratorio PGlite. Las capturas están en [`player-a-same-room.png`](artifacts/multiplayer/player-a-same-room.png), [`player-b-same-room.png`](artifacts/multiplayer/player-b-same-room.png), [`player-a-cafe.png`](artifacts/multiplayer/player-a-cafe.png), [`player-b-cafe.png`](artifacts/multiplayer/player-b-cafe.png), [`player-a-rooftop.png`](artifacts/multiplayer/player-a-rooftop.png) y [`player-b-rooftop.png`](artifacts/multiplayer/player-b-rooftop.png).

`pnpm test:java-evaluator` compila y ejecuta fixtures confiables Java 21 D01-N1..N6, sintaxis inválida y dos envíos concurrentes. Resultado de esta fase: todas pasan con Bubblewrap. Esto no habilita ejecución arbitraria ni equivale a aceptación hostil completa. `pnpm test:java-evaluator:hostile` es independiente y exige opt-in, guest KVM/QEMU y marcador root-owned; se intentó en el host y se negó como corresponde. No ejecutar la suite hostil en el host de desarrollo. La ejecución online sigue deshabilitada hasta completar aceptación hostil aislada, revisión de aislamiento y configuración de cuenta de servicio dedicada.

## Hogar compartido (MVP)

Cada sala privada tiene un apartamento persistente compartido. Ambos jugadores caminan por el apartamento con WASD/flechas y ven los movimientos del otro por WebSocket; pueden sentarse, abrazarse, bailar, hacer una foto local y usar una computadora individual o abrir juntos el laboratorio. El primer catálogo ofrece sofá, luz y estilos de mascota que se desbloquean con moneda ganada en una misión cooperativa. Los saldos son individuales; desbloqueos y decoración son por sala. PostgreSQL guarda recompensas y selección; el cliente solo envía intenciones, el servidor verifica membresía y valida catálogo/costo. WebSocket avisa cambios; no se transmiten credenciales ni se escriben coordenadas.

La música ambiental se sintetiza localmente y no usa servicios externos. La captura se guarda en el navegador, no en PostgreSQL. Paseo exterior, tiendas, más muebles/recuerdos y actividades adicionales siguen pendientes. Las actividades afectivas son opcionales y no condicionan el progreso educativo.

## Arte actual del primer distrito

El apartamento ahora usa `src/assets/apartment-background.webp`, pixel art cenital original de 900×500 y 71.5 KB, con dos estaciones, sala, cocina, recuerdos y habitación. La calle usa `src/assets/boot-sequence-street.webp`, 900×420 y 97 KB. Se conservan los avatares Phaser animados, mascota y movimiento compartido; mapas Tiled definen colisiones y zonas de uso. `E` junto a Nova abre su diálogo y junto a la terminal muestra un registro ficticio; el relé sigue sincronizado por WebSocket. Playwright probó esas interacciones y el bloqueo ante la fachada. No se añadió contenido de campaña.

Evidencia revisada con dos contextos Playwright:

- [Jugador A en Boot Sequence](artifacts/multiplayer/player-a-boot-street.png) · [Jugador B](artifacts/multiplayer/player-b-boot-street.png)
- [Jugador A en el apartamento](artifacts/multiplayer/player-a-apartment.png) · [Jugador B](artifacts/multiplayer/player-b-apartment.png)

La suite E2E pasó 3/3 después de corregir el JSON del mapa para Phaser. Build, catálogo, Go con race y Java confiable también pasaron. La sesión local se recupera en el navegador original; recuperar identidad en otro dispositivo todavía está pendiente. Consulta [`docs/FEATURE_MATRIX.md`](docs/FEATURE_MATRIX.md) para separar funciones probadas, parciales, diseñadas y bloqueadas. El evaluador Java continúa sin ejecución arbitraria; fixtures confiables no certifican niveles ni habilitan el servicio para estudiantes.

### Boot Sequence desde cero

La primera entrada al distrito muestra una bienvenida interactiva de cuatro pasos: confianza para empezar sin conocimientos, lectura/predicción, escritura pequeña y roles alternados. Se puede omitir y volver a abrir desde el encabezado; el tutorial solo guarda su estado en el navegador. La sesión de 30 minutos para dos principiantes está en [`docs/boot-sequence-session.md`](docs/boot-sequence-session.md).

Los seis niveles tienen una guía de cuatro pasos con vocabulario y símbolos explicados individualmente, una predicción que se revela después de intentar, escritura manual en fragmentos pequeños, una variante y un prompt para alternar programador/revisor. Los drafts son propios de cada jugador. El intento autónomo oculta las ayudas visibles, pero no produce calificación. La guía es una traza redactada para enseñar; nunca se presenta como salida de `javac`. La puerta Java sigue cerrada y los niveles no se completan por usar esta UI. La eficacia para estudiantes principiantes aún requiere pruebas humanas.

La verificación más reciente usó PostgreSQL local desechable y Playwright con dos contextos independientes: 3/3 pasó, incluyendo los seis niveles, predicción y glosario; `pnpm build`, `pnpm content:check` y Go con `-race` pasaron. Las pruebas Java ejecutaron fixtures confiables/concurrentes con `javac 21`; la aceptación hostil no se ejecutó y la ejecución arbitraria continúa bloqueada.
