# NULL//CITY — guía de producto y desarrollo

## Repositorio fuente

Código versionado en el repositorio privado `DARKTOTEM2703/null-city`, rama `main`. `.env.local`, `.neon`, `node_modules`, `dist`, Playwright results, screenshots y outputs generados están ignorados. `gitleaks` no encontró secretos en el commit inicial.

## Alfa privada en Cloud Run (desplegada, dos usuarios pendientes)

Se dispone de un Dockerfile multi-stage: pnpm compila React/Phaser, Go embebe los estáticos, y el runtime distroless usa UID no root. En producción `/api` y `/ws` son same-origin; no agregar localhost al bundle. El contenedor principal no incluye JDK/evaluador. Cloud Run debe recibir `PORT` y escuchar en `0.0.0.0`; no incorporar migraciones al arranque.

El servicio `null-city` está desplegado en `us-central1`, URL `https://null-city-fgb3wcbcda-uc.a.run.app`, revisión `null-city-00001-s87`. Configuración: 1 vCPU, 512 MiB, min 0/max 1, concurrency 20, timeout 3600. `APP_ENV=production`; Cloud Run inyecta `PORT=8080`. `DATABASE_URL` se monta server-side desde Secret Manager y usa `sslmode=verify-full`. La imagen `alpha-648b78f36cfb` (digest `sha256:6cc7b3b48cb7829dbf23bb5ce1d1481e4e567ac855211837115af6cee012be28`) no contiene Java/evaluador.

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

El servidor del videojuego usa Go en `server-go/` y PostgreSQL mediante `DATABASE_URL`. Neon está configurado como entorno existente, pero las verificaciones locales deben usar PostgreSQL desechable. No contactar Neon production ni desplegar sin autorización. Java permanece como lenguaje educativo; `backend-legacy/` es referencia histórica, no servidor activo. Firestore fue retirado.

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

## Arte visual verificado del primer distrito

`src/assets/apartment-background.webp` y `src/assets/boot-sequence-street.webp` son ilustraciones cenitales originales optimizadas (900×500/900×420). En Phaser se superponen con protagonistas animados/sincronizados; no reemplazan sockets, persistencia o guardrails. `src/game/apartment-map.json` define colisiones y zonas del hogar; `src/game/boot-street-map.json` define colisiones y zonas de terminal, relé y Nova. La calle responde a `E` por proximidad: diálogo de Nova/registro local, mientras el relé conserva el evento WebSocket autenticado. La escena no equivale a mapa general, viaje rápido ni narrativa ramificada.

Playwright verificó el flujo existente de dos sesiones con las nuevas escenas, interacción con Nova/terminal, colisión con fachada y produjo capturas `player-a/player-b-boot-street.png` y `player-a/player-b-apartment.png` en `artifacts/multiplayer/`. La sesión sigue recuperable en el navegador, y ahora hay recuperación de cuenta one-time por código bearer de 256 bits, almacenado como hash y rotado tras uso; se revocan sesiones y WebSockets anteriores. Las escenas café/azotea y controles del hogar no se reemplazaron. La matriz de estado completa es `docs/FEATURE_MATRIX.md`. Quedan pendientes mapa general, viaje rápido, opciones de reducción de destellos, sprites/NPC completos, audio grabado y arte de otros distritos; no agregar niveles o infraestructura por este cambio.


## Guardrails de seguridad implementados

El proceso normal de Go no ejecuta migraciones. El único comando es `go run . migrate`, exige `ALLOW_LOCAL_MIGRATIONS=YES`, `MIGRATION_DATABASE_URL`, host loopback y nombre de DB con `test`; rechaza Neon/hosts remotos. Auth bearer: tokens aleatorios, hash SHA-256 en `user_sessions`, 30 días, revocación; perfiles/progreso/inventario/salas derivan el ID desde sesión. WS autentica token como primer mensaje; el ID del emisor se sobrescribe en servidor y se verifica membresía más invitación. JSON limitado a 8 KB, campos desconocidos rechazados, CORS de desarrollo allowlist y límite de 120 requests/IP/minuto. Mantener pruebas contra PostgreSQL local desechable, nunca Neon production.

La identidad nueva es ID opaco generado por backend; `/api/users` solo acepta displayName. JSON debe ser un único objeto, sin campos desconocidos ni contenido concatenado. Las migraciones no corren al iniciar el servicio.

## Arte narrativo y pareja

Se integró `src/assets/nullcity-couple-sprites.png`, atlas pixel art original de dos protagonistas adultos (hombre gótico y mujer alternativa cyberpunk). Sus secuencias del atlas alimentan poses de espera, pasos, sentada, abrazo y baile en Phaser. El prólogo cinematográfico introduce a la pareja y a Nova (ES + frase inglesa traducida) y deja el relato opcionalmente descartable. Café Lúmen y la azotea tienen composición, diálogos de NPC y transición visual. No son niveles educativos. El atlas conserva transparencia y se empaqueta localmente; no carga recursos remotos.
