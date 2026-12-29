# NULL//CITY — guía de producto y desarrollo

## Repositorio fuente

Código versionado en el repositorio privado `DARKTOTEM2703/null-city`, rama `main`. `.env.local`, `.neon`, `node_modules`, `dist`, Playwright results, screenshots y outputs generados están ignorados. `gitleaks` no encontró secretos en el commit inicial.

## Alfa privada en Cloud Run (desplegada, dos usuarios pendientes)

El `Dockerfile` compila solo `server-go/` y termina en una imagen distroless con UID no root; el frontend se publica en Vercel. En esa imagen `/` responde 404 a propósito: solo atiende `/health`, `/health/db`, `/api` y `/ws`. Desde la revisión `null-city-00009-zer` es solo backend; las anteriores (`00007-dow` y previas) embeben el frontend. No agregar localhost al bundle. El contenedor principal no incluye JDK/evaluador. Cloud Run debe recibir `PORT` y escuchar en `0.0.0.0`; no incorporar migraciones al arranque.

El servicio `null-city` está desplegado en `us-central1`, URL `https://null-city-fgb3wcbcda-uc.a.run.app`, revisión `null-city-00017-dub` desde el 28-dic-2026 (rollback: `null-city-00015-wur`). Configuración: 1 vCPU, 512 MiB, min 0/max 1, concurrency 20, timeout 3600. `APP_ENV=production`; Cloud Run inyecta `PORT=8080`. `DATABASE_URL` se monta server-side desde Secret Manager y usa `sslmode=verify-full`. La imagen `ciudad-8fc98d0354b5` (digest `sha256:606ef29d5b02dc930586009eb3a2b176bc0228b99e56183159c695aae63f48a4`) no contiene Java/evaluador ni frontend.

El alta exige dos códigos distintos de al menos 32 bytes; cada uno reclama un slot A/B único. Se puede revocar con el comando explícito y hash persistido. Ambos slots siguen libres y reservados para la pareja. Las cuentas emiten código de recuperación one-time, que rota tras uso y revoca sesiones/sockets anteriores. Rate limit HTTP acotado, tope de mensajes/s de WebSocket, tamaño de frame y CSP siguen activos. El endpoint es público; la privacidad se aplica en registro, sesión y salas, no por IAM o filtro IP. Cloud Run puede expirar WebSockets tras 3600 s; preservar reconexión y estado PostgreSQL.

Usar `CLOUDSDK_CORE_ACCOUNT=correo@example.com` en cada comando gcloud: la cuenta persistida puede revertir a una identidad la empresa. Se habilitaron Run/Artifact Registry/Secret Manager, se creó el repo de imagen, service account `nullcity-run`, tres secretos y el servicio. Budget mensual MXN 10 con alertas 50/80/100 fue creado; **no es un tope de gasto**. No se cambió el enlace de billing. Neon `nullcity-alpha` fue migrado explícitamente 001–007, con checksums; se verificó por lectura TLS que hay 0 cuentas, 0 slots reclamados y 0 sesiones. `nullcity_app` es rol limitado, no superuser/no create-db/no create-role. Neon `production` no se tocó. La imagen local con TLS `verify-full` pasó Playwright E2E con dos jugadores durante cinco minutos, reinicio/reconexión, recuperación/rotación, PGlite, bloqueo JS por CSP y rechazo de tercera alta. Muestreo `docker stats` fue 3.223 MiB/512 MiB, 0.00% CPU; no equivale a prueba Cloud Run. Cloud test HTTP/health/db pasó y Playwright `e2e/cloud-alpha-shell.spec.ts` pasó 1/1 en dos contextos, rechazando invitaciones falsas sin consumir las reales; no se ha probado una partida remota con cuentas reales ni soak prolongado. Ver `docs/cloud-run-private-alpha.md`. Java arbitrario sigue deshabilitado.

NULL//CITY es una academia gamificada cooperativa para preparar a estudiantes para vacantes Java Junior y Backend Developer. El objetivo educativo son competencias demostrables y autonomía para incorporarse a un equipo, no completar una campaña. El contenido y la interfaz se enseñan en español, con vocabulario técnico e inglés profesional complementarios.

## Principios pedagógicos y laborales

- Mantener la campaña cerrada de 20 distritos y 120 niveles principales, seis niveles por distrito, más 12 niveles opcionales de React.
- Enseñar Java, Spring Boot, SQL, Git, Maven, Hibernate/JPA, REST, JUnit, Mockito, Linux, Docker, seguridad, CI/CD e inglés técnico.
- Priorizar tareas de trabajo reales: construir proyectos empresariales, entender y depurar código existente, pruebas, revisión de pull requests, colaboración e entrevistas.
- Diseñar laboratorios con proyectos de múltiples archivos, dependencias y bases de datos, con pruebas automatizadas y exportación por estudiante.
- Alternar cooperación y evaluaciones individuales sin asistencia de IA; estas deben medir lectura, escritura, depuración y explicación autónomas.
- Usar narrativa y juego para dar contexto y consecuencias a las tareas, con accesibilidad y modo sin cronómetro obligatorio.

## Arquitectura y recursos

Frontend React, TypeScript, Vite y Phaser. El backend del videojuego es Go con PostgreSQL mediante pgx; el cliente usa sesiones autenticadas y WebSockets para salas, movimiento y acciones. Java tiene un servicio independiente en `evaluator-java/` con JDK 21 y runner `javac`. El preflight de Bubblewrap y las pruebas confiables de compilación/concurrencia ya pasan localmente; ejecución arbitraria y conexión al juego siguen desactivadas hasta completar aceptación hostil aislada. PGlite se mantiene aislado para SQL educativo. Mantener el contenido declarativo y versionado.

Nunca ejecutar código arbitrario dentro del backend principal. Evaluador separado, sin secretos, con límites estrictos y aislamiento verificado (Docker convencional por sí solo no basta). No habilitar ejecución remota hasta probar el aislamiento. No desplegar infraestructura ni crear recursos facturables sin autorización.

## Estado y verificación

No marcar como terminada una función por tener solo estructura o documentación. Registrar en ROADMAP.md únicamente avances implementados y comprobados, indicando límites. Objetivo definitivo: formación Full Stack empresarial con Java/Spring Boot y Angular, inglés progresivo, 20 distritos y 120 niveles principales, más 12 niveles opcionales de React. Distinguir diseño, implementación y comprobación. No expandir el catálogo ni ejecutar código Java de estudiantes hasta pasar la suite de aislamiento hostil.

## Migración del servidor

El servidor del videojuego usa Go en `server-go/` y PostgreSQL mediante `DATABASE_URL`. Neon está configurado como entorno existente, pero las verificaciones locales deben usar PostgreSQL desechable. No contactar Neon production ni desplegar sin autorización. Java permanece como lenguaje educativo. `server-go/` es el único backend activo; el antiguo servidor Spring (`backend-legacy/`) se eliminó y queda en el historial de Git. Los manejadores se separan por tema en el mismo paquete: `workspace.go`, `notebook.go` (bitácora, práctica y preferencias) y `story_checkpoints.go`. La conexión del cliente vive en `src/game/useGameSocket.ts`. Firestore fue retirado.

## Campaña empresarial Full Stack

La campaña principal se define en `src/content/campaign.json`: 20 distritos × 6 niveles (120), con 12 niveles opcionales de React. Cada registro incluye prerrequisitos, objetivos, contenido, ejercicio, evaluación y aceptación. Todos comienzan con estado `designed`; no marcar como completado hasta que el ejercicio se ejecute en el motor y sus criterios tengan evidencia de prueba. `src/content/campaign.ts` expone el catálogo y validación estructural. Ejecutar `pnpm content:check` y `pnpm build` tras editar contenido. React es especialización opcional; la ruta web principal es HTML/CSS, JavaScript, TypeScript y Angular.

El catálogo incluye diseño de distritos, protagonistas, misión narrativa, lección, ejemplo, pistas, validación/recompensa y roles cooperativos. Estos campos son especificaciones, no funciones implementadas. `missionPlan` especifica en cada D01–D20 y R01–R12 problema observable, explicación, ejemplo comentado, reto manual, puerta/plan de pruebas, efecto condicionado, recompensa condicionada, trabajo individual, cooperación por roles, transferencia, entrevista, inglés y repaso posterior. `scripts/check-campaign.mjs` verifica los 132 contratos y mantiene `status: designed`. Solo D01 expone actualmente una ficha de misión reutilizable en la UI; las demás todavía no son misiones ejecutables. Los efectos dentro del mundo, audio, perfiles adaptativos, mapas persistentes y repaso espaciado requieren implementación y prueba antes de marcar estado completado.

El banco de trabajo local actual permite editar archivos de plantillas y exportarlos a ZIP; no ejecutar estas plantillas como si ya fueran laboratorios completos. Para declarar un laboratorio operativo hacen falta dependencias reproducibles, ejecución, pruebas del proyecto y criterios verificables.

## Persistencia y SQL educativo

PostgreSQL vía pgx es la persistencia del videojuego; Firestore y su SDK fueron retirados. Persistir eventos relevantes/checkpoints; movimientos y estado transitorio siguen en memoria/WebSocket. PGlite (`@electric-sql/pglite`) se usa en el navegador con bases educativas ficticias aisladas por jugador; nunca compartir credenciales ni conectar esas consultas al estado del juego. PostgreSQL de laboratorios locales se mantiene independiente, sin credenciales frontend.

Neon está enlazado a `ID_PRIVADO` / branch `production`; `neon deploy` reportó Postgres sin cambios que aplicar y sincronizó variables en `.env.local` (ignorado por Git). Go puede leer `DATABASE_URL` y `/health/db` verifica disponibilidad. Nunca exponer variables al frontend ni mostrar sus valores en logs/respuestas. Neon PostgreSQL vía pgx es la persistencia del videojuego; Firestore fue retirado. Los movimientos no se escriben a la base, solo eventos de dominio y progreso. Mantén queries parametrizadas y `.env.local` ignorado. Ejecuta migraciones nuevas y pruebas inicialmente en PostgreSQL local desechable; no aplicar a Neon production sin autorización explícita.

Playwright verifica el flujo desde la interfaz real con dos contextos Chromium: creación/entrada, protagonistas visibles, movimiento, acciones sincronizadas, laboratorio, reconexión, borradores aislados y rechazo de terceros. El E2E del 20-dic-2026 también comprobó el prólogo, Café Lúmen/azotea compartidos, consentimiento de abrazo (rechazar no anima; aceptar sí) y generó capturas de ciudad, hogar, café y azotea. El ID del jugador se deriva exclusivamente de la sesión autenticada.

Boot Sequence tiene una UI de seis lecciones con explicaciones, ejemplos, escritura/reconstrucción/depuración/predicción/transferencia, pistas progresivas, vocabulario con traducción y roles alternados. El nivel Java y la banda de inglés se seleccionan por separado; borradores, pistas y repasos se guardan por jugador en el navegador. El runner Java usa `javac` real dentro de un sandbox propuesto, pero la compilación/ejecución de estudiantes sigue apagada. No declarar niveles completados ni validar progreso Java con comprobaciones de forma, respuesta escrita o salida simulada.

Cada lección de Boot Sequence también tiene cuatro pasos didácticos, glosario de palabras reservadas/símbolos, predicción y una salida ilustrativa redactada, warmup escrito, variante nueva, consigna de colaboración y lista de auto-revisión (`src/content/boot-guide.ts`). Eso no es un evaluador ni un intérprete. La práctica breve se guarda localmente por jugador; no se convierte en dominio. El intento autónomo solo oculta ayudas visibles y permanece sin nota. `pnpm content:check` comprueba los seis contratos y Playwright revisa la UI/independencia; hacen falta estudios humanos antes de declarar calidad pedagógica validada.

La bienvenida inicial de Boot Sequence (`src/training/BootSequence.tsx`) es un tutorial interactivo de cuatro pasos con opción de omitir y repetir. Su estado es local al navegador; no es evaluación ni sincroniza tutoriales entre dispositivos. `docs/boot-sequence-session.md` contiene una sesión de introducción de 30 minutos para dos principiantes con turnos, consentimiento y cierre sin notas. Las competencias, intentos, pistas y repasos educativos aún no se persisten en PostgreSQL: hoy siguen locales y no deben anunciarse como progreso académico recuperable.

En Ubuntu 24.04.5 se verificó Bubblewrap con los perfiles AppArmor `bwrap` y `unpriv_bwrap` cargados y `kernel.apparmor_restrict_unprivileged_userns=1`; no se modificó la configuración del sistema. La corrida actual de `pnpm test:java-evaluator` terminó con código 0 y compiló fixtures Java 21 reales/concurrentes. No se reprodujo `execvp /lib`; el harness registró `--ro-bind-try /lib /lib` y `--ro-bind-try /lib64 /lib64`. El usuario puede volver a reportar ese error si persiste en otra invocación/entorno; no abrir ejecución arbitraria por ello.

El runner monta el JDK detectado en solo lectura como `/jdk`; el preflight comprueba que Java arranca desde ese montaje. `pnpm test:java-evaluator` ejecuta fixtures confiables D01-N1..N6, error sintáctico y dos envíos concurrentes con `javac --release 21` real cuando el preflight pasa. En la corrida del 20-dic-2026 pasó. El comando registra el argv efectivo del preflight (rutas y límites, sin secretos). `pnpm test:java-evaluator:hostile` está separado y exige `NULLCITY_ALLOW_HOSTILE_TESTS=YES`, un guest KVM/QEMU y una marca `/run/nullcity-evaluator-disposable` propiedad de root; no se ejecutó. La aceptación completa, usuario de servicio dedicado y opt-in de ejecución arbitraria siguen pendientes; mantener el cierre fail-closed.

En la revisión del 20-dic-2026 el host tenía `/dev/kvm` y `qemu-system-x86_64`, pero no el marcador root-owned `/run/nullcity-evaluator-disposable`; no se ejecutó ni se intentó forzar la suite hostil. La presencia de KVM en el host no equivale a estar dentro de un guest desechable autorizado. No crear el marcador en el host ni cambiar guardas. `pnpm test:java-evaluator` volvió a pasar fixtures confiables y dos estudiantes concurrentes; es evidencia limitada, no aceptación hostil. Continúa prohibido conectar evaluación al juego.

## Apartamento compartido cozy (MVP comprobado)

El mapa `src/game/Apartment.tsx` conserva sala, cocina, habitación, dos computadoras, estantería/trofeos, sofá, mascota y luces. El cliente conserva City/WebSocket al abrir hogar/laboratorio. Sentarse, bailar, estudiar y cambiar entre hogar, Café Lúmen y azotea viajan por el WebSocket autenticado; el movimiento sigue siendo transitorio. Un abrazo requiere invitación/aceptación/rechazo con autorización del servidor. Café Lúmen presenta a la barista Tía Pixel; Nova aparece como radio/proyección del relé y la acompaña en la azotea. Música con motivo sintetizado local y fotos solo en `localStorage`. Tiendas, paseos exteriores y catálogo mayor quedan pendientes; ninguna actividad afectiva afecta el progreso.

La migración `server-go/migrations/004_cozy_apartment.sql` añade monederos individuales, selección compartida por sala, desbloqueos, contribuciones cooperativas y reclamos únicos. `GET/PUT /api/apartment` y `POST /api/apartment/purchase` requieren sesión y membresía; el servidor valida elecciones, desbloqueos, saldo y catálogo, con operaciones parametrizadas/transaccionales. La misión inicial concede 20 monedas una vez por participante solo cuando ambos miembros autenticados contribuyen. CORS de desarrollo permite PUT; mantener su allowlist de origen.

Verificación de esta fase: migración y pruebas Go race sobre PostgreSQL loopback desechable; `pnpm build`; Playwright con dos contextos Chromium usando interfaz real. La prueba cubre presencia simultánea, recompensa compartida, compra, cambio de luz visto por ambos y conservado tras cerrar/continuar la sesión. La base y capturas son locales. No tocar Neon ni ampliar los sistemas de socialización antes de evaluar este MVP.

## Seguridad y migraciones educativas

El catálogo conserva 120 niveles y 20 distritos. D12-N1..N6 cubre las diez categorías OWASP Top 10:2025, con misiones de Spring Security, auth/JWT, RBAC, aislamiento tenant, inyección, supply chain, secretos y auditoría. D09-N1..N6 ejercita Flyway versionado, constraints/índices, transacciones, backfill, expand-contract y schema drift; D19 incluye respaldo/restauración y privilegios mínimos. Los laboratorios son escenarios ficticios sobre bases desechables. En niveles cooperativos cada estudiante debe escribir SQL/código y explicar una decisión; validar aportes con diff y pruebas. El juego debe aplicar estos controles a endpoints propios, pero contenido diseñado no equivale a controles implementados.

## Gameplay alfa de Boot Sequence (vertical slice local)

El prólogo jugable va del apartamento compartido a Nova, una terminal con evidencia del apagón, un robot cooperativo, una introducción Java individual, una recompensa social y el Café Lúmen. Phaser es la escena principal; lecciones y diálogos se abren al interactuar. Los protagonistas adultos usan arte generado original de pixel art y sprites existentes. Ciudad, apartamento, cafetería y azotea son escenas sin nuevos distritos/niveles.

La persona navegadora ve el mapa y aporta la pista; la operadora arma una secuencia R/F/L; la navegación revisa; pueden intercambiar roles. El minijuego calcula una ruta visual determinista y acepta solo secuencias de hasta ocho símbolos en el servidor. Su resultado nunca aprueba Java, una habilidad ni una misión educativa. La práctica Java es individual; la acción para continuar la historia es una auto declaración. Solo los dos aportes al relé activan la recompensa social existente de 20 monedas por estudiante. La lámpara cian desbloqueable es cosmética.

Se conserva el WebSocket de ciudad montando Phaser fuera de vista mientras se muestra el apartamento o el laboratorio. Esto mantiene sincronización de presencia, movimientos y acciones sociales. La invitación se puede consultar/copiar desde el hogar. El estado del prólogo/rompecabezas sigue local a la sesión; cuentas, salas, compras y personalización comparten PostgreSQL mediante las rutas autenticadas existentes. No ampliar estas credenciales al cliente ni introducir datos de evaluación desde el minijuego.

`BootSequence` acepta `maxLevels={1}` para el prólogo, conserva la lección 1 y en intento autónomo retira teoría, ejemplo, starter de depuración, micropráctica y pistas; mantiene instrucción y editor. `?e2e-canvas` selecciona Canvas para Chromium automatizado cuando el GPU headless usa SwiftShader; el modo normal sigue usando Phaser `AUTO`.

Verificación de esta iteración: `pnpm build`, `pnpm content:check`, `cd server-go && go test -race ./...`, más Playwright en dos contextos independientes contra PostgreSQL local desechable. La E2E vertical recorre Nova, pista, robot, bienvenida, modo autónomo, dos borradores personales, recompensa, lámpara y conversación con Tía Pixel; genera capturas en `artifacts/multiplayer/vertical-slice-*.png`. Las capturas no prueban diversión. Recoger por separado opinión de ambos estudiantes antes de afirmar aceptación pedagógica. Mantener D01 y todos los niveles en `designed`; no conectar ni habilitar evaluación Java.

## Arte visual verificado del primer distrito

`src/assets/apartment-background.webp` y `src/assets/boot-sequence-street.webp` son ilustraciones cenitales originales optimizadas (900×500/900×420). En Phaser se superponen con protagonistas animados/sincronizados; no reemplazan sockets, persistencia o guardrails. `src/game/apartment-map.json` define colisiones y zonas del hogar; `src/game/boot-street-map.json` define colisiones y zonas de terminal, relé y Nova. La calle responde a `E` por proximidad: diálogo de Nova/registro local, mientras el relé conserva el evento WebSocket autenticado. La escena no equivale a mapa general, viaje rápido ni narrativa ramificada.

Playwright verificó el flujo existente de dos sesiones con las nuevas escenas, interacción con Nova/terminal, colisión con fachada y produjo capturas `player-a/player-b-boot-street.png` y `player-a/player-b-apartment.png` en `artifacts/multiplayer/`. La sesión sigue recuperable en el navegador, y ahora hay recuperación de cuenta one-time por código bearer de 256 bits, almacenado como hash y rotado tras uso; se revocan sesiones y WebSockets anteriores. Las escenas café/azotea y controles del hogar no se reemplazaron. La matriz de estado completa es `docs/FEATURE_MATRIX.md`. Quedan pendientes mapa general, viaje rápido, opciones de reducción de destellos, sprites/NPC completos, audio grabado y arte de otros distritos; no agregar niveles o infraestructura por este cambio.


## Guardrails de seguridad implementados

El proceso normal de Go no ejecuta migraciones. El único comando es `go run . migrate`, exige `ALLOW_LOCAL_MIGRATIONS=YES`, `MIGRATION_DATABASE_URL`, host loopback y nombre de DB con `test`; rechaza Neon/hosts remotos. Auth bearer: tokens aleatorios, hash SHA-256 en `user_sessions`, 30 días, revocación; perfiles/progreso/inventario/salas derivan el ID desde sesión. WS autentica token como primer mensaje; el ID del emisor se sobrescribe en servidor y se verifica membresía más invitación. JSON limitado a 8 KB, campos desconocidos rechazados, CORS de desarrollo allowlist y límite de 120 requests/IP/minuto. Mantener pruebas contra PostgreSQL local desechable, nunca Neon production.

La identidad nueva es ID opaco generado por backend; `/api/users` solo acepta displayName. JSON debe ser un único objeto, sin campos desconocidos ni contenido concatenado. Las migraciones no corren al iniciar el servicio.

## Compatibilidad móvil y PWA

Conservar WASD/flechas y controles existentes. La UI también ofrece joystick y acción táctil; los editores pueden mostrar `{ } [ ] ( ) ;`. El perfil gráfico `auto` es una preferencia persistida y usa señales del navegador para reducir efectos, sin prometer una tasa de FPS. La PWA no debe cachear rutas `/api` ni WebSocket. E2E Pixel/iPhone emulado no demuestra funcionamiento físico Android/iOS, Bluetooth ni autonomía. No desplegar cambios móviles sin autorización; mantener la ejecución arbitraria Java cerrada.

## Arte narrativo y pareja

Se integró `src/assets/nullcity-couple-sprites.png`, atlas pixel art original de dos protagonistas adultos (hombre gótico y mujer alternativa cyberpunk). Sus secuencias del atlas alimentan poses de espera, pasos, sentada, abrazo y baile en Phaser. El prólogo cinematográfico introduce a la pareja y a Nova (ES + frase inglesa traducida) y deja el relato opcionalmente descartable. Café Lúmen y la azotea tienen composición, diálogos de NPC y transición visual. No son niveles educativos. El atlas conserva transparencia y se empaqueta localmente; no carga recursos remotos.

## Interfaz RPG y bitácora (21-dic-2026)

Phaser ocupa el viewport de la partida con barra contextual a misión, bitácora, inventario, mapa/minimapa, social, terminal, ajustes, pantalla completa y pausa. Fullscreen se activa con clic. La cámara sigue al personaje y limita el encuadre al mapa; zoom y FPS son configurables. La pausa detiene la entrada local, no el socket ni a la pareja.

La bitácora autenticada permite apuntes, código, errores, dudas, glosario, inglés, entrevistas, evidencias, etiquetas, búsqueda, vínculos a distrito/nivel/concepto, fecha de repaso, autosave y exportación Markdown. Código se renderiza como texto React seguro con preview resaltado simple. Privado por defecto; compartir requiere acción explícita. Go valida identidad, propietario y membresía de sala; solo el autor puede cambiar o borrar su nota. Límites actuales: 6 KB por cuerpo, 100 notas por usuario y 8 KB de preferencias. Las prácticas se registran como `not-evaluated` y no cuentan como dominio. El modo evaluación oculta las notas, pero no puede impedir ayuda externa.

Migración explícita `008_player_journal.sql` persiste notas, historial y preferencias. E2E con PostgreSQL desechable verificó aislamiento personal, compartir/lectura de pareja, no editar notas ajenas, recargar y recuperar nota. Go `-race` recrea el hub HTTP/WS contra la misma DB y verifica persistencia tras reinicio de aplicación. Capturas inspeccionadas: `artifacts/multiplayer/rpg-notebook-private.png`, `rpg-settings-1280x720.png`, `rpg-fullscreen.png` y `rpg-minimap-1920x1080.png`. Gamepad API se probó simulado (detección, analógico, atajo); no se conectaron mandos Xbox/PlayStation físicos. El minimapa es una ruta estática de Boot Sequence, no muestra posición GPS/in-game en tiempo real. Audio sintetizado, sliders de mezcla configurables, faltan efectos grabados. La matriz visual no prueba diversión ni aceptación pedagógica.

## Controles y rendimiento (21-dic-2026)

Atajos iniciales: WASD mover, E interactuar, B bitácora, M mapa, I inventario, J misiones y Escape pausa/configuración. Los campos de texto y editores suprimen atajos salvo Escape; los números abren los accesos rápidos. El menú permite reasignar teclas. Preferencias autenticadas incluyen Canvas o Phaser.AUTO, escala interna 50/75/100%, calidad, cámara, FPS automático/30/60/120/144/165/240, audio y diagnóstico opt-in. El diagnóstico opcional usa una ventana móvil de 5 s e informa promedio, 1% low, ms/frame, heap JS disponible, renderer, límite y RTT; movimiento se replica con envío limitado, no por frame.

Phaser.AUTO elige WebGL y conserva su fallback Canvas; el selector Canvas fuerza Canvas 2D. Las escenas mantienen pixel-art, limitan delta, normalizan diagonales, throttlean red, pausan entrada con pestaña oculta y aplican recorte gráfico de modo bajo. E2E real en Chromium headless verificó Canvas a 1280×720, AUTO/WebGL a 1280×720 y cambio a 1920×1080; el canvas interno midió 675 px cuando se pidió 75% de resolución. Muestra final de Chromium headless: Canvas 60 FPS promedio/60 1% low, 16.7 ms/frame, heap JS 78 MiB, RTT 1 ms y límite 144; AUTO WebGL 60/60, 16.6 ms, 73 MiB, RTT 1 ms y sin límite a 1280×720; AUTO WebGL 55/46, 18.1 ms, 73 MiB y RTT 1 ms a 1920×1080. El renderer WebGL reportado fue ANGLE/Vulkan SwiftShader (software). Son observaciones de una corrida automatizada, no garantías ni mediciones de GPU física/acelerada. No se hizo sesión prolongada ni prueba con aceleración desactivada físicamente. El Gamepad API sigue siendo alternativo y solo se simuló en navegador; no se verificó un mando físico.

## Aventura cooperativa Boot Sequence: generador

La primera secuencia del mundo conecta el registro de Nova con una reparación visual de tres líneas y luego con el robot programable. Diagnóstico y operación reciben información complementaria; pueden comunicar, revisar, reintentar e intercambiar rol. Go limita los mensajes `generator-plan`/`generator-review` a tres bits. `generator-run` sincroniza la animación del relé y el paso de historia. Esto no compila Java ni modifica aprobaciones, competencias, monedas o progreso. Java continúa fail-closed. El E2E focalizado con dos navegadores, `pnpm exec playwright test e2e/boot-generator.spec.ts --workers=1`, pasó 1/1 el 21-dic-2026; los detalles y límites están en ROADMAP.md.

## Aventura Boot Sequence y pruebas frontend

El reto actual coloca primero un generador visual asimétrico y luego el robot de secuencias. No confundir ese resultado con dominio o aprobación Java. `src/game/coopRules.ts` contiene reglas puras que se prueban con `pnpm test`. Playwright usa un worker por defecto para evitar que varias sesiones alteren las mediciones o el movimiento durante la interacción. Los E2E locales corren con `pnpm test:e2e:local` (también alias `pnpm test:e2e`); las pruebas remotas marcadas `@cloud` solo con `PLAYWRIGHT_BASE_URL=... pnpm test:e2e:cloud`. No usar Cloud Run dentro de la suite local.

## Dirección de largo plazo: aprendizaje continuo y mundo permanente

La campaña cerrada de 20 distritos, 120 niveles principales y 12 niveles opcionales de React es la formación estructurada inicial, no una condición para terminar el juego. A futuro NULL//CITY puede seguir ofreciendo práctica profesional, aprendizaje continuo y convivencia; esta visión no autoriza a ampliar ahora el catálogo ni a tratar sistemas planeados como implementados.

La prioridad inmediata sigue siendo validar Boot Sequence con sus dos estudiantes destinatarios. Antes de construir una plataforma permanente de práctica o extender las mecánicas a otros distritos, recoger por separado su experiencia de juego y aprendizaje, observar dónde necesitan ayuda y confirmar si ambos quieren continuar. E2E demuestra flujos técnicos, no diversión, retención ni autonomía. Mantener por ahora el alcance implementado y corregirlo según esa validación.

Después de esa puerta, cualquier expansión será incremental y basada en contratos declarativos versionados, sin IA generativa en partida ni nuevos niveles de campaña: variantes deterministas, repasos adaptados a evidencia individual, selección de práctica por competencias demostradas, arena de algoritmos, laboratorio personal, incidentes empresariales e entrevistas reproducibles, portafolio exportable, bitácora e inglés continuos, e historial individual de fortalezas, errores y temas pendientes. Son objetivos futuros, no funciones actuales.

La casa, recuerdos, mascota, decoración, exploración, actividades cooperativas y citas virtuales opcionales pueden acompañar la formación de manera permanente. No añadir rachas punitivas, pérdida por ausencia, presión diaria ni mecánicas adictivas. Medir el éxito por práctica sostenible, autonomía técnica, retención y capacidad de construir software real, no por horas jugadas o niveles marcados.

## Módulos incrementales del universo (estado local comprobado)

- `NULL//LIFE`: está implementado el apartamento cooperativo inicial, personalización pequeña, mascota, café y azotea. No declarar implementados cocina jugable, ropa amplia, álbum persistente ni sistemas sociales adicionales.
- `NULL//ACADEMY`: conservar campaña declarativa 20/120 + 12 opcionales. Boot Sequence tiene interfaz y práctica, pero no aprobación Java de estudiantes; el evaluador arbitrario continúa deshabilitado.
- `NULL//WORKSPACE`: entrega local inicial en `src/game/WorkspacePanel.tsx`: tablero con tareas personales privadas por defecto, estados, prioridad/fecha opcional y compartir voluntariamente con la pareja. El backend deriva autor de la sesión, valida sala/propietario, contenido y límites de 100 tareas/512 KiB por jugador. La pareja puede leer una tarea compartida; solo su autor puede cambiarla o borrarla. `server-go/migrations/009_workspace_tasks.sql` se aplicó y probó solo en PostgreSQL local desechable. No conectar Neon ni desplegar esta migración sin autorización.
- `NULL//STUDIO`: dirección de producto; clientes ficticios, flujo de PR, requerimientos y portafolio todavía no son una empresa jugable.
- `NULL//OS`: no implementado. No añadir un shell que solo parezca funcional; cualquier futura superficie productiva debe demostrar acciones reales y poder abrirse sin cargar Phaser.

La primera entrega de Workspace pasó build, Vitest, `content:check`, `go test -race` contra PostgreSQL local desechable y `e2e/workspace.spec.ts` con dos sesiones independientes. No se midió aceptación humana. Calendario mensual, tablero ampliado, temporizador, flashcards independientes, proyectos de Studio y shell de OS siguen pendientes.

## Compatibilidad móvil y productividad independiente (verificación local)

El mismo flujo de sesión/invitación admite escritorio y navegadores móviles. `/api/rooms/join` deja revalidar a una identidad ya miembro sin crear otra plaza, devuelve el rol real y sigue rechazando una tercera identidad. Un WebSocket autenticado nuevo de la misma identidad reemplaza su conexión anterior; el servidor quita el socket viejo antes de insertar el nuevo y su cleanup tardío no borra la plaza actual. El socket anterior recibe cierre 4001, el cliente no entra en bucle de reconexión y muestra desconectado. Mantener autenticación, invitaciones, rate limits y autorización sin relajaciones.

`NULL//WORKSPACE` se abre desde HUD o menú como una pantalla independiente. Cambiar de aventura desmonta City/Phaser y cierra su WebSocket; entrar directo desde menú tampoco importa los chunks de City/Apartment ni abre `/ws`. Reutiliza Kanban autenticado, bitácora, plantillas/editor, práctica manual y Boot Sequence/inglés. Agenda muestra fechas de tareas; “Proyectos en pareja” organiza tareas compartidas, no edita un proyecto multarchivo en vivo. No anunciar calendario completo, flashcards separadas ni colaboración de código en tiempo real. El service worker ignora API y WebSocket y cachea recursos estáticos.

Playwright local emulado verificó PC+PC, PC+Android emulado, Android+iOS emulados, recuperación con código rotado en otro contexto/dispositivo, reemplazo de socket sin tercera plaza, reanudación tras simular app en segundo plano, rechazo de tercera identidad y productividad sin canvas/chunk de Phaser/WebSocket de juego. No certifica equipos físicos Android/iOS, instalación PWA física, Bluetooth ni duración real de suspensión móvil. No tocar Neon ni desplegar por esta verificación.

## Entrega cozy incremental: balcón

Se añadió una escena de balcón a la vivienda existente, usando el WebSocket autenticado para sincronizar transición y sentarse. Fondo pixel art de desarrollo: `src/assets/apartment-balcony-night.webp`; no requiere servicios remotos al jugar. El E2E de `e2e/apartment-balcony.spec.ts` con dos contextos Chromium verifica visita sincronizada, acción social opcional y retorno a casa. No describe persistencia de ubicación, decoración nueva, pesca, cocina o jardinería; siguen pendientes y requieren entregas aparte. No ejecutar IA durante el juego ni habilitar Java arbitrario.

## Menú visual y pantallas de acceso

`src/main.tsx` presenta el menú de título antes de mostrar formularios de alta, unión o recuperación. El menú usa una ilustración local original (`src/assets/nullcity-title-screen.webp`), overlays CSS livianos y acceso opcional a sonido sintetizado. No cambiar handlers de auth ni permitir alta nueva sin los controles existentes. La selección actual guarda avatar y nombre; no afirmar personalización de ropa/cabello, galería de atuendos o preview de ropa.

Verificación local reportada: captura/Playwright `e2e/title-screen.spec.ts`, suite `pnpm test:e2e:local` (13 passed, 1 Cloud Run omitida), build, unit tests, catálogo y Go race sobre PostgreSQL desechable. No tocar Neon/GCP para arte/UI. El rediseño del título no certifica renovación integral de mapas y NPCs.

## NULL//VOICE: seguridad y límites de la entrega actual

`src/voice/VoiceAcademy.tsx` ofrece actividades cerradas A1/A2; reglas de práctica en `voiceRules.ts`. Mantener siempre alternativa escrita y los avisos: SpeechRecognition pertenece al navegador/proveedor y puede procesar audio fuera del juego; solo iniciar tras consentimiento y click explícitos. La aplicación no conserva audio. `speechSynthesis` también depende de las voces/browser/OS disponibles. No afirmar reconocimiento local ni pruebas físicas sin comprobarlos.

Las transcripciones solo se mandan a `/api/notebook` al pulsar Guardar y siempre se guardan privadas con el token autenticado; nunca incluir audio. Nivel, tarjetas e historial acotado de intentos se guardan localmente con clave derivada del ID autenticado en ese navegador, no se sincronizan en la cuenta. Las reglas no califican pronunciación/fluidez ni certifican A1/A2. B1/C1, diagnóstico y adaptación continúan pendientes. Prueba local verificada: `pnpm test` (9), `e2e/voice-academy.spec.ts` (3) y `pnpm test:e2e:local` (16 pasaron, 1 prueba remota omitida); `go test -race` y build también pasaron. FakeRecognition prueba consentimiento/edición, no hardware.

## Frontend Vercel + backend Cloud Run (estado desplegado)

Producción Vercel `https://null-city-tau.vercel.app` usa `VITE_BACKEND_ORIGIN` público con Go en Cloud Run y WebSocket WSS directo; no agregar proxies/funciones. En Cloud Run, `NULLCITY_ALLOWED_ORIGINS` autoriza únicamente el origen Vercel exacto. CSP, CORS y `CheckOrigin` deben continuar limitados; no usar wildcard. PWA nunca cachea API/WS ni datos privados. El cambio de dominio separa localStorage; para otra sesión/dispositivo usar recuperación one-time.

Despliegue del 21-dic-2026 (histórico; la revisión vigente está arriba, en «Alfa privada en Cloud Run»): Vercel Hobby personal, proyecto `null-city`; Cloud Run `null-city-00003-zek`. Neon solo `nullcity-alpha` recibió migración 009 (y después la 010, según `docs/cloud-run-private-alpha.md`); SHA-256 `7825e3b0d46054d3a7d26b91ca7fa92175ad1d24610c4bd4e41438e2f48bbfff`; production no se tocó. No consumir las dos invitaciones reales en pruebas. E2E de dos orígenes local 5/5; smoke remoto desde Vercel 1/1, sin sesión/invitación; Go race local y health DB pasan. No afirmar juego de cuentas reales, rendimiento físico ni ahorro GCP sin mediciones.

La miniatura social de Vercel está publicada con Open Graph/Twitter large card y arte existente `public/og-nullcity-v2.jpg` (JPEG 1600×900); deployment vigente `dpl_9B6XyDEoZ4Q1n47CbyyaNuimzNgc`. HTML y JPEG responden 200 al user-agent `Discordbot/2.0`; el smoke E2E remoto pasa. Los embeds pueden conservar caché propia de cada plataforma; para una URL que ya se compartió, probar query string nuevo.

En el apartamento, el sprite remoto solo se muestra cuando el estado autenticado de pareja conectada es true. Los controles locales deben conservar teclado incluso si el canvas perdió foco; entradas en campos/editor no deben mover al personaje. La E2E `e2e/apartment-balcony.spec.ts` comprueba presencia, movimiento sincronizado y tecla `E` con PostgreSQL desechable.

## Modo historia (22-dic-2026)

La primera partida es el capítulo guiado de `src/story/`. Regla: un solo objetivo visible, siempre con un camino disponible, también a solas; ninguna interacción de historia abre pantallas ajenas (inglés, laboratorio, productividad). Guion y rutas son datos puros con pruebas; las zonas y flechas viven en `src/game/walkAreas.ts`. Al añadir pasos, extender `chapter1.test.ts`. No mostrar funciones nuevas en el HUD durante la historia.

El reto SQL (`src/datavault/quest.ts` y `VaultQuest.tsx`) ocurre en el mundo: el resultado de la consulta debe verse en las cajas, no en una tabla dentro de una ventana. Cada petición introduce una sola idea y puede resolverse a solas. La barra tiene cuatro botones; cualquier herramienta nueva va en `DeskMenu`; lo que no hace falta para la historia (laboratorio, inglés, tareas, «Solo estudiar») lleva `extra: true` y solo aparece dentro de «Extras». Para enganchar se usan curiosidad, respuesta inmediata y desbloqueos, nunca rachas, castigos por ausencia ni urgencia artificial.

Cada petición guiada enseña en tres pasos: ejemplo resuelto, el mismo patrón con un hueco y la petición propia. El ejemplo nunca puede servir como respuesta (`quest.test.ts`). `src/datavault/notes.ts` llena la bitácora sola con apuntes privados y sin duplicar. «Misión» abre `src/story/RouteMap.tsx`; lo que aún no se puede jugar debe decirlo en pantalla.

Puesta en escena: todo personaje u objeto nuevo necesita apoyo (piso, barra o lona), sombra, profundidad por su `y` y una escala acorde a la escena; usar `src/game/staging.ts`. Entradas y asientos salen solo de `SPAWNS` y `SEATS` en `src/game/walkAreas.ts`.

Imágenes nuevas en WebP (sin pérdida para arte pequeño; calidad 90 con alfa sin pérdida para hojas grandes). La entrada (título, alta, código) usa la voz del capítulo 1, sin hablar de distritos, servidores ni sistemas internos.

Dónde ocurre una parada lo dice su `stage` (`src/security/stage.ts`: casa con puertas, azotea con drones, calle con pisadas); sin `stage` es en casa. Los objetos los dibuja `src/game/stageProps.ts` en interiores y calle. Una misión nueva no debe repetir la fórmula de las cuatro de casa: usar otro lugar o un paso distinto, como la rueda (`dial`) o seguir un orden sin flecha (`quiet`). En pareja, lo que alguien resuelve viaja por `vault-query` como JSON (`encodeShared`) y se comprueba en el navegador de la otra persona; la pregunta propia nunca se comparte.

Ciberseguridad: se juegan las seis paradas (`src/security/session.ts`, `neighbor.ts`, `injection.ts`, `config.ts`, `crypto.ts` y `traces.ts`) y con ellas termina la historia: `src/story/finale.ts` (Eco y «Calle del Eco»), guardado como `final-1`. El juego terminado es el capítulo 1, estas seis paradas y el final; los 120 niveles del catálogo no son un requisito para terminarlo. `stops.test.ts` comprueba las reglas de cualquier parada con respuestas ejecutadas. Todas son datos (`DoorStop` en `stop.ts`) sobre el mismo motor, `SessionQuest.tsx`; una parada nueva de este tipo aporta datos y se agrega a `STOPS` en `src/security/stops.ts`; `ready` en `src/story/route.ts` decide cuáles abren. Cada error muestra su consecuencia en el mundo y nunca castiga. No pedir contraseñas ni códigos reales. El avance es local al navegador, no se sincroniza con la pareja y no acredita dominio.

Retos para dos: repartir información distinta y necesaria para que hablen (`src/security/duo.ts`), con versión a solas, invitación que se puede rechazar y sin puntaje ni castigo. Una acción nueva del WebSocket se agrega en tres lugares: lista y validación en `server-go/main.go`, lista en `src/game/City.tsx` y `actionCb` en `src/main.tsx`; el backend se despliega primero.

Rendimiento: solo se dibuja la escena visible (`syncLoop` en `City.tsx`); no depender de que la calle se actualice desde casa. Nada de `backdrop-filter` permanente sobre el juego ni `setState` por cuadro; los atributos `data-*` se escriben con `setData`. Todo movimiento usa `delta`.

Todo panel con `overflow:auto` encima del juego lleva fondo casi opaco (`#rrggbbfe`), nunca opaco: si no, Chromium pinta un bloque negro sobre WebGL. Los E2E con `?e2e-canvas` no lo detectan; los cambios visuales también se miran en WebGL.

Sesión y guardado: el cliente solo olvida la sesión con un 401; un corte de red o un 5xx nunca la borra ni crea otra cuenta. El backend responde 503, no 401, si falla la base. El avance de historia y misiones se escribe en el navegador y `src/story/cloudSave.ts` lo copia a la cuenta (`/api/save`, tabla `player_saves`, migración 011) con número de versión: ante un conflicto se combina y gana lo más avanzado. Una parada nueva se agrega solo a `src/security/stops.ts`. Recargar vuelve al juego; «Guardar y salir» lleva al menú. Intentos de práctica y copia local de la bitácora no viajan.

Mapa, inventario y sonido: el mapa (`src/game/MapPanel.tsx`) usa el dibujo real y las mismas zonas con las que se juega. El inventario muestra monedas, objetos del hogar (`homeItems.ts`; precio y saldo los decide el servidor) y un recuerdo por misión (`src/story/keepsakes.ts`: al agregar una parada, agregar su recuerdo). Las 20 monedas del relé son la única fuente y deben alcanzar para todo el catálogo (`server-go/apartment_test.go`). La música se compone por datos en `src/game/soundtrack.ts`, un tema por lugar; empieza con el primer gesto dentro del juego y respeta si se apagó. No agregar otro `AudioContext` para música. Lo que se abre al terminar la historia es «Avisos de Eco» (`src/story/alerts.ts`), sin puntaje.

## La ciudad entera: los 120 niveles jugables (28-dic-2026)

`src/academy/` contiene los 20 distritos y 120 niveles jugables, con los mismos ids y nombres de distrito que `campaign.json` (lo comprueba `levels.test.ts`). El catálogo sigue `designed`: jugar un nivel es avance de juego, no dominio ni aprobación.

- **Contenido** en `levels/*.ts`, solo datos, con los atajos de `make.ts`. Ocho tipos de reto en `types.ts`. Todo reto de código o SQL lleva `ref`; lo esperado se calcula ejecutándola, nunca se escribe a mano. Las pruebas exigen que la referencia pase, que el punto de partida no, y que el ejemplo no sea la respuesta.
- **Intérprete** en `interp/`: un Java y un JavaScript pequeños, sin `eval`, sin red ni DOM, con topes de pasos, salida y profundidad. No es `javac` y no cambia la prohibición de ejecutar Java arbitrario en servidores. Si un reto necesita algo que no existe, se agrega con su prueba en `interp.test.ts`. Los errores van en español y con su línea.
- **Spring, JPA, Angular, Docker y CI** se practican completando código; no decir que se ejecutan.
- **Páginas** (distrito 13): `iframe` con `sandbox="allow-same-origin"`, sin `allow-scripts` y con su propia CSP. Nunca agregar `allow-scripts`.
- **Avance** en `progress.ts`, y en la cuenta como un registro por distrito (`d01`…`d20`): el servidor admite 32 registros y 64 misiones, no 120 sueltas.
- **Enganche**: respuesta inmediata, sonido, luces y una ciudad que amanece. Nada de rachas, vidas, tiempo ni castigos. Todos los distritos están abiertos y tras tres intentos siempre se puede ver cómo se hace.
- **React** (R01–R12, distritos 21 y 22 en `levels/f.ts`): opcionales, «del otro lado del río»; no cuentan para las 120 luces ni para el amanecer (`CITY` en `progress.ts`). `interp/jsx.ts` pasa JSX a llamadas `h()` conservando las líneas y `interp/react.ts` es un React pequeño (hooks, contexto, memo, reloj y pedidos simulados). Los casos tocan la pantalla como una persona: `pantalla(<App />).pulsa('Más').lee('p')`. `ReactGlass.tsx` lo dibuja en un marco sin scripts: todo HTML sale de `toHtml`, que escapa el texto.
- **Pantallas**: una columna en vertical angosto (leer, escribir, luces), dos en horizontal, y todo crece desde 1600 px. Un cambio visual se mira en los seis tamaños de `academy.spec.ts`. No usar clases genéricas como `live` o `card`: `style.css` es global y ya las usa.
- **Escenas** (`Scenes.tsx`, distritos 1 a 8): cada caso es un `li` con `on` u `off`; una escena nueva solo aporta su dibujo y su CSS. Debe entenderse también sin animación, con 1 a 7 casos y con textos largos. No usar un color como única señal si la respuesta puede ser un color.
- **Fidelidad**: `interp/real.test.ts` compara con resultados de `javac` y Node guardados en `real-results.json`. Un reto nuevo de Java o JavaScript se compila antes con el lenguaje real, y se prueban dos o tres soluciones distintas de la referencia: rechazar una respuesta correcta es el peor fallo de este módulo.
