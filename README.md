# NULL//CITY

NULL//CITY es un juego de historia, para una o dos personas, donde se aprende SQL y ciberseguridad básica preguntándole a los datos de una ciudad que perdió sus nombres.

**Qué se juega hoy:** el capítulo 1, seis misiones de ciberseguridad, el final y «La ciudad entera»: 20 distritos con 120 niveles de Java, SQL, web y oficio, más 12 opcionales de React. Aparte, en «Extras», hay práctica de SQL, inglés y tareas.

**Lo que conviene saber:** el Java de los niveles corre en un intérprete pequeño dentro del navegador, no en `javac`, y jugar un nivel no certifica dominio. Los 12 niveles opcionales de React usan un React pequeño propio, no la librería. El estado de cada parte está en [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md).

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

## Móvil y PWA

La UI web añade joystick virtual, interacción táctil, layouts para estudio vertical y exploración horizontal, y una barra de símbolos en los editores. La PWA usa manifest y service worker; API y WebSocket no se cachean. La cobertura móvil ejecutable es `pnpm test:e2e:mobile` con Playwright Chromium y contexto Pixel emulado, usando backend Go/PostgreSQL local desechable. Esto no afirma pruebas en teléfonos Android/iOS físicos ni soporte probado de teclado Bluetooth. Las cuentas, bitácora y preferencias persistidas pueden utilizarse desde PC o celular; cada integrante entra con su identidad y la invitación privada de la sala.

Para explorar desde un dispositivo en la misma red, iniciar Vite con `pnpm dev --host 0.0.0.0`, iniciar Go con `ADDR=0.0.0.0:8080` y definir `NULLCITY_ALLOWED_ORIGINS=http://<IP-LAN-DEL-PC>:5173`; abrir esa URL desde el teléfono. Usar una base local desechable y permitir solo la IP privada elegida en el firewall. En HTTP de LAN, el navegador normalmente no instala el service worker: la instalación PWA física debe probarse desde un origen HTTPS confiable. Esta versión móvil no se ha desplegado.

Neon está configurado en el proyecto, pero las pruebas de juego usaron PostgreSQL desechable local y no conectaron Neon production. La branch schema-only `nullcity-alpha` ya existía, sin filas de production; al verificarla marcaba 0 segundos de compute. El plan/cuota del proyecto no se consultó. No se desplegó ni creó infraestructura GCP.

## Alfa privada desplegada en Cloud Run

`server-go/` es el único backend activo. El `Dockerfile` compila solo ese servidor (distroless, no root); el frontend se publica en Vercel y se conecta por REST y WebSocket al origen de Cloud Run. La primera alfa embebía el frontend en la misma imagen, y las mediciones siguientes corresponden a ella. El evaluador Java no forma parte de la imagen. La imagen local pasó un Playwright E2E prolongado de 5.4 minutos con dos contextos, PostgreSQL desechable TLS `verify-full`, reinicio/reconexión, recuperación/rotación, PGlite y rechazo de una tercera alta. `docker stats` observó pico 3.223 MiB/512 MiB y 0.00% CPU bajo esa prueba local; no certifica carga de horas ni Cloud Run.

La alfa está publicada en [https://null-city-fgb3wcbcda-uc.a.run.app](https://null-city-fgb3wcbcda-uc.a.run.app), proyecto `PROYECTO_GCP`, región `us-central1`, revisión `null-city-00011-wov` (24-dic-2026). La lectura de ese día confirma 1 vCPU, 512 MiB, máximo 1 instancia, sin mínimo, 20 concurrencias y timeout 3600 s. La imagen activa es `ID_PRIVADO` (digest `sha256:f197c71b653f7105649bfddfd118071a6ba47484c8f5e907ed5609ca6815db44`), distroless/no root, solo Go. Esa URL ya no muestra el juego (`/` responde 404): se juega en [https://null-city-tau.vercel.app](https://null-city-tau.vercel.app). La alfa está restringida por dos invitaciones distintas de un solo uso; no hay acceso IAM ni identidad nominal. Las invitaciones aún no se han reclamado.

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

La suite E2E anterior pasó 3/3 después de corregir el JSON del mapa para Phaser. Build, catálogo, Go con race y Java confiable también pasaron. La sesión local se recupera en el navegador original; recuperar identidad en otro dispositivo todavía está pendiente. Consulta [`docs/FEATURE_MATRIX.md`](docs/FEATURE_MATRIX.md) para separar funciones probadas, parciales, diseñadas y bloqueadas. El evaluador Java continúa sin ejecución arbitraria; fixtures confiables no certifican niveles ni habilitan el servicio para estudiantes.

### Boot Sequence desde cero

La primera entrada al distrito muestra una bienvenida interactiva de cuatro pasos: confianza para empezar sin conocimientos, lectura/predicción, escritura pequeña y roles alternados. Se puede omitir y volver a abrir desde el encabezado; el tutorial solo guarda su estado en el navegador. La sesión de 30 minutos para dos principiantes está en [`docs/boot-sequence-session.md`](docs/boot-sequence-session.md).

Los seis niveles tienen una guía de cuatro pasos con vocabulario y símbolos explicados individualmente, una predicción que se revela después de intentar, escritura manual en fragmentos pequeños, una variante y un prompt para alternar programador/revisor. Los drafts son propios de cada jugador. El intento autónomo oculta las ayudas visibles, pero no produce calificación. La guía es una traza redactada para enseñar; nunca se presenta como salida de `javac`. La puerta Java sigue cerrada y los niveles no se completan por usar esta UI. La eficacia para estudiantes principiantes aún requiere pruebas humanas.

La verificación educativa anterior usó PostgreSQL local desechable y Playwright con dos contextos independientes: 3/3 pasó, incluyendo los seis niveles, predicción y glosario; `pnpm build`, `pnpm content:check` y Go con `-race` pasaron. Las pruebas Java ejecutaron fixtures confiables/concurrentes con `javac 21`; la aceptación hostil no se ejecutó y la ejecución arbitraria continúa bloqueada.

## Prólogo cooperativo del primer distrito

El flujo jugable empieza en el apartamento que comparten los protagonistas. Desde allí pueden copiar la invitación, salir a la calle, hablar con Nova, leer una pista del apagón en una terminal y colaborar para llevar un robot al repetidor. Una persona recibe el mapa y navega; la otra construye instrucciones visuales F/R/L, las envía para revisión y prueba. Después pueden intercambiar roles. El robot es un minijuego determinista; no ejecuta Java ni concede aprobaciones académicas.

Al completar el rompecabezas se abre una sola introducción al nivel Java 01 y un editor manual por persona. Compilar código estudiantil permanece desactivado; entregar el turno solo permite que avance la historia. Los dos aportes al relé conceden las 20 monedas sociales ya implementadas. Los jugadores pueden gastar parte en una lámpara compartida y visitar el Café Lúmen o la azotea. Estas actividades no condicionan competencias educativas.

La calle/Phaser permanece conectada, aunque esté fuera de vista en el apartamento, así WebSocket conserva presencia y entrega acciones entre espacios. El estado de la aventura se conserva durante la sesión actual, pero vuelve al comienzo si se recarga; perfiles, salas, recompensas y cosmética siguen la persistencia autenticada ya existente. El modo autónomo oculta las explicaciones, el ejemplo, starter, micropráctica y pistas visibles, pero conserva el enunciado y editor; aún no hay compilación ni evaluación en ese modo.

Verificación de esta iteración: `pnpm build`, `pnpm content:check`, `cd server-go && go test -race ./...` y `pnpm exec playwright test e2e/labs-and-rooms.spec.ts`, todo con código 0. La suite local pasó 3/3 en 35.9 s en dos contextos Chromium independientes: creación/entrada, ambos personajes, Nova/terminal, roles distintos, revisión, práctica individual, puerta cerrada, recompensa, decoración, café, conexión de pareja al abrir laboratorios, rechazo de tercero y PGlite. Capturas de canvas de cada navegador: [hogar A](artifacts/multiplayer/vertical-slice-apartment-a.png), [hogar B](artifacts/multiplayer/vertical-slice-apartment-b.png), [café A](artifacts/multiplayer/vertical-slice-cafe-a.png), [café B](artifacts/multiplayer/vertical-slice-cafe-b.png). La prueba automatizada no demuestra diversión; el guion incluye preguntas separadas para ambos en [`docs/boot-sequence-session.md`](docs/boot-sequence-session.md).

Se añadieron recursos pixel art originales de Nova, Tía Pixel, Café Lúmen y azotea. No se tocó Neon production ni se ejecutó despliegue GCP en esta fase. La campaña conserva 20 distritos, 120 niveles principales y 12 opcionales de React; ningún nivel se marcó completado.

## Interfaz RPG y bitácora

En partida, Phaser cubre el viewport y el HUD abre overlays para misión/minimapa/inventario, actividades, terminal, ajustes, pausa y bitácora. Pantalla completa requiere activación manual. Teclado conserva sus atajos; Gamepad API estándar soporta movimiento analógico, botones configurables y navegación básica. Se verificó un mando simulado en Chromium; mandos físicos no se probaron. Pausar no desconecta ni inmoviliza a la pareja.

La bitácora se guarda en PostgreSQL por identidad autenticada. Cada nota es privada hasta que el jugador elige compartirla con su pareja; el servidor comprueba membresía y autoría. Admite texto/código, tags, búsqueda, vínculos a distrito/nivel, categorías, repasos, exportación Markdown e historial sin aprobaciones. El código se resalta en preview y se renderiza como texto seguro. Ajustes de cámara, gráficos, controles, audio, idioma y accesibilidad se guardan por perfil.

Verificación local: `pnpm build`, `pnpm content:check`, `pnpm exec playwright test e2e/immersive-notebook.spec.ts` (4/4) y `go test -count=1 -race ./...` contra PostgreSQL desechable. El E2E cubre dos contextos, separación de apuntes, compartir nota, recarga, ajustes, fullscreen, pausa y mando simulado. El test Go recrea el hub tras un reinicio y recupera la nota desde la base. Capturas inspeccionadas: [bitácora](artifacts/multiplayer/rpg-notebook-private.png), [ajustes 1280×720](artifacts/multiplayer/rpg-settings-1280x720.png), [mapa 1920×1080](artifacts/multiplayer/rpg-minimap-1920x1080.png). No se conectó Neon ni hubo despliegue; Java arbitrario sigue deshabilitado y ningún nivel se marca completado. No hay evaluación con jugadores ni evidencia de diversión. `pnpm test` no encuentra specs unitarios frontend; Playwright y Go son las comprobaciones funcionales actuales.

Captura fullscreen probada: [juego a pantalla completa](artifacts/multiplayer/rpg-fullscreen.png). El minimapa actual es una ruta fija hogar–Nova–relé; aún no marca la posición del jugador.

### Controles y perfil gráfico

Teclado por defecto: WASD mover, E interactuar, B bitácora, M mapa, I inventario, J misiones y Escape pausa/configuración. La barra numérica da acceso rápido y el panel permite reasignar teclas. Al escribir en campos, editor o bitácora se suspenden las teclas de exploración. El mando es opcional; por ahora se probó con Gamepad API simulado.

En configuración se puede elegir Canvas o Phaser.AUTO, resolución interna 50/75/100%, calidad baja/media/alta y FPS automático/30/60/120/144/165/240. El modo bajo reduce resolución interna y partículas; las escenas limitan deltas, normalizan diagonales y reducen envíos WebSocket. AUTO intenta WebGL y conserva el fallback de Phaser; Canvas se puede forzar. El diagnóstico, desactivado por defecto, muestra FPS, intervalo de frame, renderer y RTT WebSocket.

Verificación de 21-dic-2026: `pnpm build`, `pnpm content:check`, `pnpm test`, `cd server-go && TEST_DATABASE_URL=... go test -count=1 -race ./...` (con esquema local desechable limpio) y `pnpm exec playwright test e2e/immersive-notebook.spec.ts` (4/4, incluyendo fallback WebGL→Canvas). Chromium headless a 1280×720 dio muestras de una corrida: Canvas 60/60 FPS promedio/1% low, 16.7 ms/frame, heap JS 78 MiB, RTT 1 ms y límite 144; AUTO WebGL 60/60 a 1280×720 (16.6 ms, 73 MiB, 1 ms, sin límite) y 55/46 a 1920×1080 (18.1 ms, 73 MiB, 1 ms). El browser reportó ANGLE/Vulkan SwiftShader, software; estas cifras no miden GPU física ni garantizan rendimiento. Se comprobó visualmente el cambio a 1920×1080 y la escala interna de 75% (675 px). Sin pruebas prolongadas, GPU física, aceleración desactivada ni sesiones sostenidas a 30/60/120/144/165/240 FPS. Capturas de diagnóstico: [Canvas](artifacts/multiplayer/rpg-performance-canvas.png), [AUTO 1280×720](artifacts/multiplayer/rpg-performance-auto-1280x720.png), [AUTO 1920×1080](artifacts/multiplayer/rpg-performance-auto-1920x1080.png). La corrida Go inicial falló porque la base de pruebas conservaba altas anteriores; se limpió únicamente el esquema del contenedor desechable y la repetición `-race` pasó.

PGlite ahora se importa al primer uso del laboratorio SQL. En build, el JS inicial bajó de 2,649 KB (714 KB gzip) a 2,040 KB (562 KB gzip); el chunk aparte es 518 KB (140 KB gzip). El WASM y datos del motor todavía se cargan cuando se entra a SQL. El flujo de ejecución, resultados y reinicio pasó en Playwright. El conjunto global de E2E no pasó en esta sesión: incluye un test que apunta a Cloud Run y dos pruebas locales heredadas con aserción/flujo inestable; por eso no se reporta una suite global verde. Los cuatro casos del spec inmersivo y el caso PGlite focalizado pasaron.

### Aventura cooperativa Boot Sequence

El kiosco abre un rompecabezas de circuito: una persona consulta el diagnóstico de Nova y la otra configura tres interruptores; después revisan la lectura y activan juntos el relé. La acción sincronizada desbloquea el minijuego del robot. Son actividades visuales con intentos ilimitados; no simulan ni conceden aprobación Java. El evaluador de estudiantes sigue deshabilitado. Verificación local de dos navegadores: `pnpm exec playwright test e2e/boot-generator.spec.ts --workers=1` (1/1).

### Pruebas locales y Cloud Run

`pnpm test:e2e` y `pnpm test:e2e:local` ejecutan Chromium en serie contra el servidor local y excluyen la prueba `@cloud`. Para una verificación remota explícita: `PLAYWRIGHT_BASE_URL=https://<servicio> pnpm test:e2e:cloud`. `pnpm test` ejecuta ahora las reglas unitarias de circuitos y secuencias del robot. La ejecución arbitraria Java sigue deshabilitada.

## NULL//WORKSPACE · primera entrega local

Desde el HUD del juego, **TRABAJO** abre un tablero personal de tres columnas. Guarda tareas, detalles, prioridad, fecha opcional y estado en PostgreSQL. Cada tarea es privada por defecto; la persona autora puede compartirla con la pareja de la sala. La pareja puede leerla, mientras que edición y borrado siguen autorizados solo para su autora/autor. Este módulo no modifica progreso académico ni otorga recompensas.

La migración `server-go/migrations/009_workspace_tasks.sql` pasó en PostgreSQL local desechable y después se aplicó en la rama independiente `nullcity-alpha`; checksum remoto/local verificado. La revisión Cloud Run `null-city-00003-zek` ya incluye las rutas Workspace. Pruebas: `go test -count=1 -race ./...`, `pnpm build`, `pnpm test`, `pnpm content:check` y `pnpm exec playwright test e2e/workspace.spec.ts --workers=1`; Playwright usó dos sesiones locales y comprobó privacidad, lectura compartida, solo lectura para la pareja y persistencia al volver a abrir.

Calendario mensual, Kanban con arrastre, Pomodoro, flashcards separadas, empresa simulada `NULL//STUDIO` y shell `NULL//OS` siguen pendientes. La agenda actual solo lista fechas opcionales de tareas. No se agregaron niveles: se mantiene la campaña 20/120 + 12 React opcionales. Ninguno de estos cambios fue desplegado.

## Visión después de la campaña

Los 20 distritos, 120 niveles principales y 12 niveles opcionales de React forman la ruta estructurada inicial. El objetivo a largo plazo es que NULL//CITY siga siendo un lugar de práctica profesional, aprendizaje y convivencia en pareja después de esa ruta. La arena de algoritmos, las variantes y repasos adaptativos, el laboratorio personal, los incidentes empresariales, las entrevistas reproducibles y el historial individual son ideas de expansión; no se ofrecen como sistemas implementados actualmente.

La prioridad antes de ampliar es jugar Boot Sequence con los dos estudiantes destinatarios, escuchar a cada uno y comprobar si disfrutan, entienden la cooperación y quieren volver. Las pruebas automatizadas verifican comportamiento técnico, no diversión ni aprendizaje. Las futuras extensiones deberán ser incrementales, usar contenido declarativo versionado y ajustar la dificultad mediante competencias observadas. No se añadirán niveles para sostener la práctica continua.

El mundo puede continuar con hogar, recuerdos, mascota, decoración y actividades opcionales. No habrá castigo por ausentarse, pérdida de rachas ni presión para conectarse a diario. El progreso educativo debe servir a la autonomía técnica, la retención y la construcción de software real, no a aumentar el tiempo de juego.

## Móvil y modo productividad

El juego conserva aventura táctil en horizontal preferente; Boot Sequence, bitácora y herramientas se pueden usar en vertical. En el menú autenticado, “ABRIR MODO PRODUCTIVIDAD” abre agenda de fechas de tareas, Kanban privado/compartido, bitácora, plantillas y práctica de código, además de Boot Sequence e inglés. Desde aventura, el HUD incluye PRODUCTIVIDAD. Esta pantalla no monta Phaser y cierra el WebSocket de aventura; al volver, la conexión autenticada se restablece. Agenda y proyectos compartidos son las funciones existentes de fechas y tareas, no un calendario avanzado ni edición de código colaborativa.

Para pasar la cuenta a otro dispositivo se requiere el código de recuperación de un solo uso; el servidor lo rota y revoca la sesión anterior. Después se vuelve a entrar a la sala con su invitación. La misma identidad recupera su plaza: su nuevo socket reemplaza al anterior, y la sala continúa limitada a dos identidades. El service worker solo cachea shell/recursos estáticos; API y WebSocket permanecen en red.

Pruebas locales Playwright: `pnpm exec playwright test e2e/mobile-auth-productivity.spec.ts e2e/mobile-compatibility.spec.ts e2e/labs-and-rooms.spec.ts e2e/boot-generator.spec.ts --workers=1`. Son navegadores emulados; falta validar dispositivos Android/iOS físicos. Ejecución Java arbitraria permanece deshabilitada. No se publica ni se conecta Neon en estas pruebas.

## Entrega cozy: balcón compartido

El apartamento tiene ahora un cuarto balcón jugable, con fondo pixel art original en `src/assets/apartment-balcony-night.webp`, dos espacios para los avatares, lluvia ambiental dibujada en la escena y una acción opcional para sentarse con té. Cambiar al balcón, volver a casa y la acción de descanso se sincronizan por el WebSocket autenticado existente. Esto no cambia progreso académico ni agrega moneda.

Verificación local: `pnpm exec playwright test e2e/apartment-balcony.spec.ts --workers=1` pasó con dos sesiones Chromium independientes; ambas vieron el balcón, la pausa sincronizada y el regreso al hogar. El asset se generó para el proyecto y se convirtió a WebP; no hay IA generativa durante la partida. No se creó infraestructura ni se tocó Neon.

## Menú de NULL//CITY

El inicio abre una escena ilustrada de pantalla completa con navegación de juego. Los flujos de crear, unirse y recuperar cuenta se abren en pantallas separadas; la selección de protagonista utiliza los sprites existentes y conserva el alta/invitaciones del backend. Música ambiental opcional se sintetiza localmente tras una acción del usuario.

Verificación local de interfaz: `pnpm exec playwright test e2e/title-screen.spec.ts --workers=1`; capturas de escritorio y móvil en `artifacts/title/`. La suite local completa terminó con 13 pruebas pasadas y una prueba de Cloud Run omitida. El arte del menú no representa que los mapas y cosméticos de toda la campaña estén completos; la personalización de cabello/vestimenta y la renovación visual de otras escenas continúan pendientes.

## NULL//VOICE

La primera entrega A1/A2 ofrece conversación guiada con Nova, un pedido en Café Lúmen y un standup breve. Se abre desde el HUD, la interacción con Nova, el menú social y NULL//WORKSPACE. Incluye audio de texto del navegador/OS, velocidad ajustable, subtítulos/traducción y respuesta escrita. Si el navegador ofrece SpeechRecognition, el jugador debe aceptar un aviso y pulsar para hablar; el proveedor del navegador podría procesar el audio externamente. La app no guarda audio. El modo escrito no requiere micrófono.

La retroalimentación usa reglas pequeñas de vocabulario y estructura, no evalúa pronunciación ni certifica el nivel. Nivel, vocabulario/repasos e historial corto se guardan localmente por identidad/navegador; el usuario puede guardar una transcripción en su bitácora privada autenticada y dejar el repaso sugerido para mañana. Aún faltan diagnóstico, adaptación real y B1–C1. Validación local: `pnpm test` (9 unit tests), `pnpm exec playwright test e2e/voice-academy.spec.ts --workers=1` (3 E2E, con reconocimiento simulado, no micrófono físico) y `pnpm test:e2e:local` (16 pasaron, 1 prueba remota omitida).

## Frontend Vercel + backend Cloud Run

El frontend estático está publicado en [https://null-city-tau.vercel.app](https://null-city-tau.vercel.app) bajo la cuenta Hobby personal del usuario, proyecto `null-city`. Vercel sirve los assets con hash; Go/API/PostgreSQL y WebSocket siguen en el servicio existente de Cloud Run, bajo WSS directo. `VITE_BACKEND_ORIGIN` contiene únicamente el origen público. `.vercelignore` excluye `.env*`, `.neon`, backend/evaluador y material de pruebas. No se añadieron funciones, proxies, planes/add-ons ni servicios GCP.

Para empezar una partida: una persona crea la sala y pulsa **COPIAR LINK PARA INVITAR**; la otra abre el enlace y la invitación queda cargada, sin escribir sala ni token. Si su cuenta es nueva, además necesita su código personal de alta de la alfa. Es distinto al link. No compartir códigos de recuperación. Si la invitación falla, no creen otra sala; compartan de nuevo el link desde la sala correcta.

El menú se adapta a móvil y escritorio. La página incluye miniatura para enlaces (Open Graph/Twitter) en `og-nullcity-v2.jpg`; HTML e imagen fueron comprobados con el user-agent de Discord tras el deployment `dpl_76gjhnY1ZZEdkyB1FD4D1CKZ4fU9`. Discord puede conservar previews anteriores; usa `https://null-city-tau.vercel.app/?share=2` para pedir uno nuevo.

Al 21-dic-2026, Cloud Run `null-city-00003-zek` tenía 100% del tráfico (hoy es `null-city-00011-wov`) y autorizaba solo `https://null-city-tau.vercel.app`; la revisión previa `null-city-00002-pb8` sigue disponible. Se conserva 1 vCPU, 512 MiB, min 0, max 1, concurrency 20 y timeout 3600. La rama Neon `nullcity-alpha` (proyecto `ID_PRIVADO`, `ID_PRIVADO`, `neondb`) recibió solo `009_workspace_tasks.sql`, checksum `7825e3b0d46054d3a7d26b91ca7fa92175ad1d24610c4bd4e41438e2f48bbfff`; Neon `production` no se modificó.

Verificación: E2E local cross-origin `pnpm test:e2e:two-origin` (5/5), Go race sobre PostgreSQL local 001–009, y smoke remoto `PLAYWRIGHT_BASE_URL=https://null-city-tau.vercel.app pnpm exec playwright test e2e/vercel-cloud-origin.spec.ts --workers=1` (1/1). El smoke inspeccionó UI, cache immutable, CORS de una ruta protegida y handshake WSS sin token; no usó invitaciones ni cuentas reales. `/`, `/health/db` dieron 200 y `/api/workspace/tasks` sin sesión devolvió 401. No equivale a una partida real con ambos jugadores.

Rollback de tráfico: `gcloud run services update-traffic null-city --project=PROYECTO_GCP --region=us-central1 --to-revisions=null-city-00002-pb8=100`. El sitio de Vercel puede repromoverse desde Deployment History y el frontend same-origin permanece en Cloud Run. Las cuentas `localStorage` no se comparten entre dominios: usar el código de recuperación para pasar al dominio nuevo.

No se midió ahorro de Cloud Run ni tiempos/FPS reales en dispositivos. Conexiones WebSocket abiertas mantienen activa la instancia, por lo que separar assets no garantiza ahorro. El Hobby tiene cuotas y Vercel lo limita a uso personal/no comercial; ver [plan](https://vercel.com/docs/plans/hobby) y [términos](https://vercel.com/legal/terms). La revisión actual se comprobó con smoke remoto; los dos códigos de invitación siguen reservados para la pareja.
