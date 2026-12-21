# Hoja de ruta

## Alfa privada en GCP — desplegada y verificada parcialmente

- [x] Código publicado en GitHub como repositorio privado `DARKTOTEM2703/null-city`, rama `main`; `gitleaks` no detectó secretos entre los archivos versionados.
- [x] Docker multi-stage con pnpm, Go, estáticos embebidos y runtime distroless no root; `PORT` se respeta y el evaluador Java está fuera de la imagen.
- [x] Same-origin en producción para REST/WebSocket; sin URL localhost en el bundle compilado.
- [x] Build de imagen local y Playwright 3/3 contra esa imagen: dos sesiones con movimiento/continuidad, caída/reconexión WebSocket, rechazo de tercero y laboratorio PGlite. PostgreSQL fue local desechable. `go test -race ./...`, `pnpm build`, `pnpm content:check` y fixtures Java confiables/concurrentes pasaron.
- [x] `docker stats` con límites `--cpus=1 --memory=512m`: E2E local prolongado de cinco minutos con dos jugadores, pico muestreado 3.223 MiB (0.63%) y 0.00% CPU; no certifica Cloud Run ni sesiones de horas.
- [x] Neon region confirmada por lectura de metadatos: proyecto `null-city-game`, `aws-us-east-2`, PostgreSQL 18. Se creó la rama independiente `nullcity-alpha` (`ID_PRIVADO`) y se aplicaron ahí las migraciones 001–007 con checksums; 0 usuarios/slots/sesiones. No se modificó `production`.
- [x] Se preparó política de Artifact Registry: conservar cinco imágenes recientes, borrar alpha tags >30d y untagged >7d, primero en dry-run.
- [x] Protección de alta de producción mediante dos códigos de un solo uso que reclaman slots A/B, revocación persistida de códigos, recuperación one-time con rotación y revocación de sesiones/sockets, TLS `verify-full`, pool pgx limitado y origen WebSocket.
- [x] `migrate-cloud`/`revoke-alpha-invite` preparados con opt-in, host/base exactos de branch alpha, URL directa TLS y rechazo del pooler; no se ejecutaron en Neon.
- [x] E2E local de producción (`APP_ENV=production`, PostgreSQL desechable con TLS `verify-full`): dos contextos Playwright, movimiento/acción, reinicio y reconexión, soak de cinco minutos, recuperación/rotación, PGlite, bloqueo explícito de JS por CSP y rechazo de invitación reutilizada/tercera alta; 1/1.
- [x] Integración Go en PostgreSQL local disposable TLS `verify-full` y `-race` pasó con migraciones 001–007. Comprobó checksum alterado y versión huérfana, recuperación one-time, revocación, límite de mensajes/frame, falsificación de progreso/inventario y moneda.
- [x] `pnpm build` y `pnpm content:check` pasaron en la revisión final.
- [x] Neon `nullcity-alpha` se migró explícitamente con 001–007/checksums y rol runtime `nullcity_app` de privilegios limitados. Consulta de solo lectura: 0 usuarios, 0 slots de alta usados, 0 sesiones; Neon `production` no se tocó.
- [x] Imagen `alpha-648b78f36cfb`, digest `sha256:6cc7b3b48cb7829dbf23bb5ce1d1481e4e567ac855211837115af6cee012be28`, desplegada como revisión `null-city-00001-s87`: lectura actual confirma 1 vCPU, 512 MiB, concurrency 20 y timeout 3600 en `us-central1`. URL: https://null-city-fgb3wcbcda-uc.a.run.app.
- [x] El runtime `nullcity-run` recibe DB e invitaciones por Secret Manager. El endpoint es público, pero el alta requiere dos códigos bearer de un uso; códigos falsos rechazados. Los dos slots reales siguen reservados.
- [x] Budget de alertas: MXN 10 mensuales, 50/80/100%, filtrado a este proyecto. Es alerta, no límite de gasto.
- [x] `GET /`, `/health` y `/health/db` en Cloud Run devolvieron 200. Playwright `e2e/cloud-alpha-shell.spec.ts` pasó 1/1 con dos contextos independientes: UI/DB disponible y ambas invitaciones falsas rechazadas, sin gastar códigos reales.
- [x] Se documentó el matiz de privacidad: el diseño bloquea el alta sin secreto y protege salas/API, pero el URL del servicio propuesto sería público; endpoint IAM-privado sigue sin decidir.
- [x] Memoria/CPU en E2E breve `APP_ENV=production`: pico muestreado 14.54 MiB (2.84% de 512 MiB), 2.21% CPU, 5 PIDs; evidencia anterior pico 37.95 MiB/5.30%. No valida soak ni fuga.
- [ ] Verificar altas y partida con las dos personas autorizadas; los códigos reales no se consumieron en las pruebas remotas. No crear cuentas de prueba en Neon.
- [ ] Realizar soak Cloud Run con ambos jugadores, medir CPU/RAM/RTT y comprobar reconexión durante reinicio/revisión. `docker stats` solo certifica la prueba local de cinco minutos.
- [ ] Confirmar que ambas personas guardan sus códigos de recuperación. Los códigos bearer no verifican identidad nominal.
- [ ] Revisar si el presupuesto de alertas MXN 10 es suficiente; no es un cap y `max=1` no detiene el gasto.
- [ ] Mantener Java arbitrario deshabilitado; este despliegue no marca niveles educativos como completados.
- [ ] La lectura actual del spec Cloud Run no mostró escala min/max; el min 0/max 1 documentado previamente no queda comprobado. Confirmar explícitamente que la nueva revisión tenga esos límites.

Detalles, comandos de operación, costos y limpieza: [docs/cloud-run-private-alpha.md](docs/cloud-run-private-alpha.md). La prueba cloud verificó dos navegadores sin alta; el multiplayer completo de dos cuentas sigue con evidencia local.

## Alcance definitivo

Formación Full Stack empresarial con Java/Spring Boot y Angular, inglés progresivo, 20 distritos, 120 niveles principales y 12 niveles opcionales de React. No se agregan distritos ni niveles en esta fase. El catálogo sigue declarativo y todos los niveles siguen `designed`.

## Estado implementado del primer distrito

- [x] Se integraron los seis contenidos Boot Sequence existentes (D01-N1..N6) en una experiencia con explicación, ejemplo comentado, narrativa, conceptos, efecto previsto, recompensa y casos de práctica.
- [x] Cada nivel presenta escritura desde cero, reconstrucción, depuración, predicción y transferencia; editor manual sin autocompletado, pistas progresivas y almacenamiento de borradores por identidad.
- [x] Roles de programación/revisión alternan por nivel según creador o invitado.
- [x] Banda de inglés A1/A2 seleccionable independientemente del nivel Java, traducciones y diálogo interactivo de Nova.
- [x] Vocabulario y uso de pistas se guardan individualmente en `localStorage`; los repasos usan intervalos de 1, 3, 7, 14 y 30 días.
- [x] La pantalla avisa que registros antiguos requieren revalidación. El cliente ya no marca el nivel 1 terminado con una respuesta numérica.
- [x] Phaser muestra a los dos protagonistas y a Nova; Playwright verifica diálogo del NPC, sincronización de movimiento/relé y que cada jugador conserve sus borradores separados.
- [ ] Ningún nivel D01 se declara completado: falta compilación Java real de estudiantes, casos públicos/ocultos ejecutados y efecto de misión aceptado.
- [ ] El relé educativo y la puerta aún no reaccionan a resultados Java, porque la ejecución continúa bloqueada por seguridad. La recompensa cozy del relé es una acción cooperativa de juego separada y no certifica aprendizaje.

### Boot Sequence para principiantes (interfaz implementada; sin aceptación pedagógica todavía)

- [x] Cada uno de los seis niveles empieza con cuatro pasos breves que muestran una línea o fragmento y explican qué sucede con palabras sencillas. Son recorridos escritos a mano con salida ilustrativa, no simulaciones ni ejecuciones Java.
- [x] Cada nivel tiene glosario contextual de palabras reservadas y símbolos, una práctica diminuta de escritura manual, una variante nueva y una lista de auto-revisión. Un modo de intento autónomo oculta teoría y pistas visibles, pero no acredita progreso.
- [x] Se reajustó N3 para usar valores pequeños y no exigir `Scanner` antes de N5. D01 distingue datos, cuentas, Strings y entrada/salida de forma progresiva.
- [x] Un reto corto propone intercambiar quién dicta/revisa y quién escribe; el inglés conserva su selector independiente. Los borradores del walkthrough y la micropráctica se guardan por jugador en el navegador.
- [x] `scripts/check-boot-sequence.mjs` comprueba que los seis niveles tienen walkthrough, glosario sin claves duplicadas, warmup, variante, reto de pareja y auto-revisión. E2E prueba avance paso a paso, predicción/visualización, independencia de borradores y modo autónomo.
- [ ] Las predicciones se comparan con una traza escrita por el equipo, no con javac. No hay evaluación Java de estudiantes ni progreso de habilidades aprobado; los intentos no elevan dominio.
- [ ] No se realizó una prueba humana con estudiantes principiantes; claridad, confianza, diversión y retención no están validadas pedagógicamente.

Verificación local de esta mejora: PostgreSQL desechable `nullcity-boot-final-e2e-20261220`, solo enlazado a `127.0.0.1:55456`; migración explícita local, `pnpm build`, `pnpm content:check`, `TEST_DATABASE_URL=... go test -count=1 -race ./...`, `pnpm test:java-evaluator` y `pnpm test:e2e`. Playwright final: 3/3. El E2E de dos sesiones recorrió los seis niveles, pasos y glosarios, abrió resultado tras predicción, comprobó drafts diferentes, ocultó/mostró ayudas y mantuvo la puerta Java desactivada. Se detuvieron backend y contenedor. No se tocó Neon production.

## Contrato de misión para el catálogo existente (diseñado y validado estructuralmente)

- [x] Se agregó `missionPlan` a los 120 niveles principales y 12 opcionales: situación y fallo observable, explicación, ejemplo comentado, reto manual, estrategia/puerta de validación, efecto visible condicionado, recompensa condicionada, actividad individual sin IA, revisión posterior, roles con intercambio, reto paralelo, comunicación, entrevista técnica, inglés y adaptación individual.
- [x] D01 se alineó en el catálogo con los seis temas Boot Sequence: Hello World, variables, operadores/conversiones, Strings, Scanner y misión cooperativa.
- [x] `pnpm content:check` valida que los 132 contratos tengan esos campos, ejemplos comentados y cinco modos manuales. Ningún nivel cambia de `designed`.
- [x] La UI de Boot Sequence muestra el contrato de misión de cada lección y deja claro que prueba, efecto y recompensa siguen pendientes; Playwright comprueba la puerta Java cerrada. La evaluación individual no genera aprobaciones ni moneda.
- [ ] Los niveles fuera de Boot Sequence aún no tienen escenas, proyectos ni evaluadores conectados. Los ejemplos y fichas son diseño didáctico y no se afirman como ejecutados. Java mantiene fail-closed; los efectos/recompensas académicos requieren validación real y evidencia individual.

## Apartamento compartido cozy (MVP implementado y comprobado)

- [x] Se agregó una casa Phaser compartida y explorable con sala, cocina, habitación, estantería/trofeos, dos computadoras, sofá, lámpara y mascota bot.
- [x] Se conserva conectado el WebSocket de la ciudad al entrar a casa. Los protagonistas aparecen simultáneamente y caminan con WASD/flechas; el movimiento en hogar, `sit`, `hug`, `dance` y `study-pair` se sincronizan como estado transitorio/acciones de sala.
- [x] Ambiente sonoro sintetizado en el navegador, controlable por usuario. Captura fotográfica local en el navegador.
- [x] PostgreSQL guarda monedero individual, personalización compartida y catálogo desbloqueado por sala. API autenticada valida membresía y disponibilidad. No hay microtransacciones.
- [x] La recompensa de 20 monedas por persona se otorga una vez después de la contribución de ambos miembros al relé. El saldo es individual, el desbloqueo/selección es compartido.
- [x] Playwright, dos contextos independientes: confirmó movimiento dentro del hogar, recompensa, compra/cambio de luz sincronizado, apertura cooperativa del laboratorio en ambas sesiones y recuperación tras cerrar/continuar.
- [x] Café Lúmen y azotea ya son espacios sociales compartidos con transición, diálogo de Tía Pixel/Nova y sincronización entre jugadores; no agregan niveles.
- [ ] Paseo exterior, tiendas de ropa, muebles y recuerdos adicionales siguen pendientes. La foto no se sube ni persiste en PostgreSQL.
- [x] La invitación a abrazo requiere aceptación explícita. Un rechazo no anima; el servidor no emite acción de abrazo salvo aceptación autenticada de la otra persona. Todas las actividades afectivas son opcionales y no están ligadas al progreso educativo.

## Verificación del apartamento (20 de diciembre de 2026)

Se usó el contenedor PostgreSQL desechable `nullcity-mission-e2e-20261220`, `nullcity_test`, enlazado solo a `127.0.0.1:55439`. Se ejecutó migración explícita local, `TEST_DATABASE_URL=... go test -count=1 -race ./...`, `pnpm build` y `pnpm test:e2e`. Resultado: pruebas Go pasan, compilación pasa y Playwright 3/3 pasa. E2E usa la interfaz real con dos contextos Chromium, no llamadas directas para simular clientes; comprueba el contrato D01 visible, movimiento, cambio de decoración, apertura cooperativa del laboratorio y recuperación de la sala. La suite detectó que CORS no aceptaba `PUT`; se añadió ese método al allowlist existente y la suite completa volvió a pasar. Capturas están en `artifacts/multiplayer/player-a-same-room.png` y `player-b-same-room.png`.

## Arte y narrativa del primer distrito (implementado y E2E comprobado)

- [x] Atlas pixel art original `src/assets/nullcity-couple-sprites.png`, 2048×768 con canal alfa, dos filas y ocho poses por protagonista. La pareja adulta se renderiza en Phaser y comparte poses reproducibles de caminar, sentarse, abrazar y bailar; caminar también anima la posición remota interpolada.
- [x] Secuencia de prólogo cinematográfico en español presenta el apagón a las 02:17, Nova y la sospecha de una desconexión desde dentro. Incluye inglés A1/A2 con traducción y una entrada descartable, una vez por navegador.
- [x] Café Lúmen y azotea del distrito son áreas explorables locales, compartidas por la sala, con capas visuales propias, transiciones y diálogos naturales de Tía Pixel y la proyección de radio de Nova en español e inglés. No son niveles ni conceden progreso académico.
- [x] La música ambiental sintetizada local suma un motivo melódico lento; no usa servicios externos. El abrazo se modela como solicitud, aceptación o rechazo validado por el backend.
- [x] Playwright con dos contextos Chromium comprobó prólogo, cambio sincronizado de lugar, diálogos, rechazo/aceptación del abrazo, interacciones, monedas/decoración y recuperación existentes. Capturas: `artifacts/multiplayer/player-a-same-room.png`, `player-b-same-room.png`, y pares `player-a/player-b-cafe.png`/`player-a/player-b-rooftop.png`.

## Evaluador Java 21

- [x] Se corrigió la construcción de `ProcessBuilder` en preflight y runner: opciones Bubblewrap en orden, pares `--ro-bind-try` origen/destino contiguos, JDK de solo lectura en `/jdk` y separador `--` inmediatamente antes del ejecutable.
- [x] El preflight real ejecuta `/usr/bin/true`, Java 21, `javac 21` y el módulo `jdk.jartool` desde `/jdk`. Emite el argv efectivo, con rutas y límites únicamente, sin secretos ni código enviado.
- [x] El JDK requiere `-Xmx`/espacio de clase ajustado a los límites del sandbox; locale y salida están configurados UTF-8. El archivo de entrada se enlaza antes del tmpfs de `/tmp` para que el sandbox lo vea. El límite local `nproc=1024` evita interferir con la alta cuenta de threads ya existente en el host; antes de habilitar el servicio se requiere cuenta dedicada y límites hostiles revisados.
- [x] `pnpm test:java-evaluator`: compilación real `javac --release 21` de soluciones confiables D01-N1..N6, rechazo de sintaxis inválida, casos visibles y ocultos y dos ejecuciones concurrentes con resultados/workspaces separados. Resultado: PASS.
- [x] El chequeo diferencia preflight fail-closed de ejecución real. Si el preflight falla, imprime explícitamente que no se compiló Java; en la corrida aprobada reporta `REAL JAVAC ACCEPTANCE PASSED`.
- [ ] La aceptación hostil integral no se ejecutó. No hay todavía evidencia suficiente de límites bajo ataque, escape de archivos, protección de secretos y aislamiento de red. La prueba hostil está restringida a guest KVM/QEMU desechable con marcador root-owned.
- [ ] Mantener endpoint fuera del juego, `enabled:false` y ejecución arbitraria desactivada hasta aceptar aislamiento hostil, usar cuenta de servicio no root dedicada y completar revisión de seguridad. No se modificó AppArmor/sysctl en esta fase. En la repetición actual no apareció `execvp /lib`: la salida registra ambos montajes de bibliotecas con pares de argumentos completos.

## Material narrativo educativo de Boot Sequence (se mantiene)

- [x] Los seis contenidos D01 conservan explicación, ejemplo, cinco actividades de práctica, inglés traducido, pistas y alternancia de roles.
- [x] Las viñetas de misión no certifican conocimiento ni ocultan la puerta cerrada de evaluación Java.
- [x] La experiencia estética mayor de la pareja, el prólogo, Café Lúmen y azotea se registra en «Arte y narrativa del primer distrito» y se verificó con Playwright.

## Verificación local de esta fase

Corrida final del 20 de diciembre de 2026. PostgreSQL desechable `nullcity-art-ID_PRIVADO`, DB `nullcity_test`, enlazado solo a `127.0.0.1:55452`. Migración explícita y E2E ejecutados contra el servidor Go local. El contenedor se detuvo al terminar. No se conectó Neon production ni se creó infraestructura facturable.

```sh
docker run --rm -d --name nullcity-art-ID_PRIVADO -e POSTGRES_USER=nullcity -e POSTGRES_PASSWORD=nullcity_local_only -e POSTGRES_DB=nullcity_test -p 127.0.0.1:55452:5432 postgres:16-alpine
cd server-go
ALLOW_LOCAL_MIGRATIONS=YES MIGRATION_DATABASE_URL='postgres://nullcity:***@127.0.0.1:55452/nullcity_test?sslmode=disable' go run . migrate
go test ./...
DATABASE_URL='postgres://nullcity:***@127.0.0.1:55452/nullcity_test?sslmode=disable' ADDR=127.0.0.1:8080 go run .
cd ..
pnpm build
pnpm content:check
pnpm test:java-evaluator
pnpm test:e2e
```

Resultados: build, catálogo, `go test ./...`, evaluación Java de fixtures confiables y `pnpm test:e2e` pasan. Playwright pasa 3/3 con dos contextos independientes: prólogo, mapa, movimiento, Boot Sequence, café/azotea sincronizados, rechazo/aceptación de abrazo, persistencia decorativa, PGlite y rechazo de tercero. Se generaron seis capturas en `artifacts/multiplayer/` (dos jugadores × tres espacios). El runner Bubblewrap informa los pares completos `/lib /lib` y `/lib64 /lib64`; esta corrida no reprodujo `execvp /lib`. La ejecución arbitraria Java continúa bloqueada porque la suite hostil en VM dedicada no se ejecutó.

## Límites y siguiente paso requerido

Playwright verificó el guardado local del borrador, selección independiente de inglés, revisión de compañero y continuidad de sala. El reinicio de Go conservó un registro pendiente de progreso en PostgreSQL, pero no hay progreso Java aprobado: el evaluador no está seguro ni conectado y las actividades/repasos del distrito permnecen en `localStorage`. La persistencia de perfiles/salas existente se conserva; no se cambió su arquitectura. Para habilitar contenido ejecutable aún se necesita ejecutar `SandboxAcceptance` hostil en VM desechable, revisar y probar políticas de recursos/archivos/secretos/red con cuenta dedicada, luego integrar resultados a progreso autenticado y repetir E2E con dos identidades. Ningún nivel D01 queda completado por la compilación de fixtures confiables.

El historial de una migración aditiva previa en Neon production sigue en AGENTS.md/README.md; en esta fase solo se usó PostgreSQL desechable local.

## Renovación visual: apartamento y calle Boot Sequence (20 de diciembre de 2026)

- [x] Se integró el fondo original cenital optimizado `src/assets/apartment-background.webp` (900×500, 71.5 KB) al apartamento. Conserva protagonistas animados, mascota, acciones sociales, personalización persistida, fotos y sincronización ya comprobadas.
- [x] `src/game/apartment-map.json` declara capas Tiled de colisión y zonas de interacción para muebles, computadoras y descanso; la simulación evita mover al personaje dentro de los rectángulos de muebles. Orden de profundidad usa la coordenada Y.
- [x] Se integró `src/assets/boot-sequence-street.webp` (900×420, 97 KB) como fondo original de calle mojada y cyberpunk. Se mantuvieron la lluvia, Nova/radio, el relé cooperativo, animaciones de protagonistas y WebSocket. Los dos fondos bajaron de 5.6 MB combinados a unos 169 KB en build; se inspeccionaron tras redimensionar.
- [x] `src/game/boot-street-map.json` incorpora colisiones Tiled para fachadas, acera y dispositivos, más zonas de interacción de terminal, relé y Nova. E dentro de la zona de Nova muestra el diálogo del personaje; E en terminal muestra un registro ficticio; el relé conserva su evento WebSocket autenticado. Playwright verifica Nova, terminal y que el movimiento no atraviese la fachada.
- [x] Se añadieron capturas E2E separadas de cada sesión en la calle y apartamento: `artifacts/multiplayer/player-a-boot-street.png`, `player-b-boot-street.png`, `player-a-apartment.png` y `player-b-apartment.png`. Se inspeccionaron ambas perspectivas; los personajes aparecen juntos sobre el escenario cenital.
- [x] `pnpm build`, `pnpm content:check`, `TEST_DATABASE_URL=... go test -count=1 -race ./...`, `pnpm test:java-evaluator` y `pnpm test:e2e` pasaron. Playwright pasó 3/3 con la interfaz real y dos contextos, incluyendo movimiento urbano y doméstico, sincronía social, decoración persistida, rechazo a tercera persona y PGlite.
- [x] La primera prueba E2E encontró que Phaser exigía `tilesets` en JSON de mapa aunque no hubiera capas de tiles. Se agregó la lista vacía; la suite completa volvió a pasar.
- [x] Se corrigió la interacción con el kiosco después de que E2E detectara el borde de la zona; el registro de terminal, el diálogo de Nova y las colisiones pasan con la interfaz real. El texto de estado Java también se actualizó: el bloqueo actual es la aceptación hostil aislada pendiente, no un fallo presente de namespaces.
- [ ] La calle todavía es una escena única, sin mapa general ni viaje rápido. Nova es una señal/proyección y la terminal ofrece una pista narrativa fija; no son árboles de diálogo completos. Las zonas Tiled del apartamento son metadatos más colisión; los controles sociales/de computadora siguen en la UI existente.
- [ ] Reducir compresión/tamaño de los fondos, iluminación de accesibilidad, animaciones faciales y audio ambiental grabado siguen pendientes. No se afirma que se haya completado la dirección artística del juego entero.

## Alfa inicial para dos principiantes (20 de diciembre de 2026)

- [x] Se añadió una bienvenida interactiva de cuatro pasos al entrar a Boot Sequence: comenzar sin conocimientos previos, mirar/predicción, escribir algo pequeño y turnarse en pareja. Puede omitirse y volver a abrirse desde el encabezado. El estado es local al navegador, no progreso académico ni sincronización entre dispositivos.
- [x] La guía [`docs/boot-sequence-session.md`](docs/boot-sequence-session.md) organiza una sesión inicial de 30 minutos con turnos explícitos, nivel de presión bajo, sin castigos y sin exigir una evaluación real.
- [x] `pnpm build`, `pnpm content:check`, migraciones en una base PostgreSQL local desechable, `TEST_DATABASE_URL=... go test -count=1 -race ./...` y `pnpm test:java-evaluator` pasaron. El runner volvió a compilar fixtures Java 21 confiables D01-N1..N6, rechazar sintaxis inválida y separar dos ejecuciones concurrentes.
- [x] `pnpm test:e2e`: 3/3 pasó en Chromium. Dos contextos independientes completaron el tutorial, las seis misiones con actividades/drafts separados, roles alternados y flujo multijugador; una tercera persona fue rechazada; PGlite pasó su prueba funcional.
- [ ] Host `KVM/QEMU` presente, pero `/run/nullcity-evaluator-disposable` root-owned ausente y no hay evidencia de estar ejecutando dentro de un guest dedicado. La suite `SandboxAcceptance` hostil permanece sin ejecutar; no se creó marcador ni se alteró la seguridad del host.
- [ ] Evaluación Java de estudiantes no integrada; código arbitrario sigue deshabilitado. Intentos, competencias, repasos y progreso de Boot Sequence todavía no se guardan en PostgreSQL: borradores/revisiones existentes siguen siendo locales y no certifican dominio.
- [ ] Los niveles no pueden declararse completados. El tutorial permite comenzar el aprendizaje, pero la alfa educativa todavía necesita aceptación de aislamiento en guest descartable y persistencia autenticada de datos académicos, además de validación pedagógica con las dos personas destinatarias.

La matriz con estados de sistema, límites y evidencia está en [`docs/FEATURE_MATRIX.md`](docs/FEATURE_MATRIX.md). La recuperación de sesión comprobada es local al mismo navegador; recuperación de cuenta multiplataforma, mapa general, viaje rápido, opciones gráficas accesibles y talleres empresariales integrados siguen pendientes. La campaña sigue cerrada en 20 distritos, 120 niveles principales y 12 opcionales de React; todos permanecen diseñados.

## Prólogo RPG cooperativo — verificación local del 20 de diciembre de 2026

- [x] El ingreso al juego comienza en el apartamento compartido. La invitación de sala se puede copiar desde casa; la calle/Phaser sigue montada fuera de vista para que la sesión autenticada WebSocket permanezca viva durante los recorridos a hogar, café y azotea.
- [x] La narrativa conduce de 02:17 y la mascota a Nova, una conversación ramificada, una pista fija de terminal, el robot de mensajería, la computadora Java y un descanso opcional en Café Lúmen o azotea.
- [x] Se generaron e integraron sprites pixel art originales de Nova y Tía Pixel, además de fondos originales para café/azotea. Se conservaron los protagonistas animados, mascota y mapa del apartamento. Las capturas de escena muestran ambos avatares en el mismo hogar y café: [hogar A](artifacts/multiplayer/vertical-slice-apartment-a.png), [hogar B](artifacts/multiplayer/vertical-slice-apartment-b.png), [café A](artifacts/multiplayer/vertical-slice-cafe-a.png), [café B](artifacts/multiplayer/vertical-slice-cafe-b.png).
- [x] El minijuego entrega el mapa a navegación y los botones/instrucciones a operación. Navegación lee y revisa; operación compone F/R/L y prueba. El rol se puede intercambiar. Servidor acepta solo mensajes R/F/L de longitud 1–8. La ruta visual no escribe aprobación, habilidad o monedas.
- [x] La estación abre una sola introducción Java de D01. La práctica sigue individual, muestra al usuario que javac permanece cerrado y no registra nota. Intento autónomo esconde teoría, ejemplo, starter, micropráctica y pistas visibles; permanece el enunciado/editor y no se emite aprobación.
- [x] Ambos aportes a la misión del relé activan la recompensa social existente de 20 monedas por persona. Se comprobó compra de lámpara cian y selección compartida en la sala. Café/azotea son recreación opcional.
- [x] E2E vertical de la interfaz real, dos contextos Chromium: creación/entrada, invitación desde el hogar, ambos protagonistas, Nova, terminal, roles complementarios, intercambio de código/revisión, práctica individual, puerta Java cerrada, recompensa, decoración y diálogo en café. La prueba vertical pasó individualmente; la corrida final de `pnpm exec playwright test e2e/labs-and-rooms.spec.ts` pasó 3/3 en 35.9 s, con rechazo de tercera persona y PGlite. Ningún nivel se marca completado.
- [ ] No se hizo una sesión humana con los dos estudiantes; automatización confirma flujos, no diversión, legibilidad de diálogos, confianza de principiantes ni calidad pedagógica. Usar preguntas por separado en [`docs/boot-sequence-session.md`](docs/boot-sequence-session.md) antes de iterar.
- [ ] El estado narrativo/puzzle vive en la sesión de UI y se reinicia al recargar. La identidad, sala, monedas y cosmética usan los mecanismos persistentes ya existentes. Java continúa cerrado y no se usó IA.

En esta iteración local se ejecutaron `pnpm build`, `pnpm content:check` y `cd server-go && go test -race ./...`, todos con código de salida 0. PostgreSQL usado por E2E era el contenedor local desechable `ID_PRIVADO` enlazado a `127.0.0.1:55455`; no se contactó Neon, GCP ni servicios remotos. El E2E vertical usa `?e2e-canvas` para evitar stalls de WebGL en Chromium headless; el cliente normal conserva Phaser `AUTO`. No se desplegó ni amplió campaña.

## Interfaz RPG y bitácora persistente (21 de diciembre de 2026)

- [x] Phaser es la superficie principal en modo ventana; HUD discreto contiene misión, diario, bitácora, inventario, minimapa, interacciones, terminal, ajustes, fullscreen y pausa. Fullscreen API se probó desde gesto del usuario. Cámara sigue al protagonista, limita el mapa y respeta el zoom persistido.
- [x] Ajustes persistentes por perfil autenticado: gráficos/FPS/escala/zoom/iluminación/partículas/lluvia/sombras, volumen, idioma y banda independiente de inglés, legibilidad/accesibilidad, controles teclado y mapa de botones gamepad. Pausar solo afecta la entrada local, no congela a la pareja.
- [x] Gamepad API se verificó con `Gamepad` estándar simulado por Chromium: conexión, stick analógico y acceso rápido a bitácora. Teclado puede coexistir. No hay mando Xbox/PlayStation físico probado.
- [x] Bitácora persistida: alta, edición y borrado; tags/categorías/búsqueda; fragmentos con preview resaltado seguro; vínculo de distrito/nivel/concepto; notas de vocabulario, dudas, errores, entrevistas y evidencias; fecha de repaso, autosave/exportación `.md`; recuperación activa con explicación y variante. Guardar notas no declara habilidad dominada.
- [x] PostgreSQL vía pgx y migración explícita `008_player_journal.sql`. Privada por defecto; lectura compartida solo para pareja autenticada de la sala y escritura/borrado únicamente por autor. Límites validados. Go `-race` con DB desechable local comprueba reinicio de app y persistencia; Playwright con dos contextos confirma aislamiento, compartir, recarga de página, ajustes y pausa.
- [x] Capturas inspeccionadas: `artifacts/multiplayer/rpg-notebook-private.png`, `rpg-settings-1280x720.png`, `rpg-fullscreen.png` y `rpg-minimap-1920x1080.png`.
- [ ] Mandos físicos, GPU móvil y sesión observada de diversión/legibilidad no comprobados. La bitácora no bloquea ayuda externa. Audio usa motivo sintetizado, no hay efectos grabados.
- [ ] El minimapa actual es una ruta estática con hogar/Nova/relé; todavía no sigue la posición real del jugador.
- [ ] Java arbitrario sigue cerrado; no conectar Neon ni desplegar. Campaña fija de 20 distritos, 120 niveles y 12 React opcionales; no se añadieron ni completaron niveles.

Verificación: `pnpm build`; `pnpm test` (Vitest no encontró specs unitarios frontend; sale sin error); `pnpm content:check`; `pnpm exec playwright test e2e/immersive-notebook.spec.ts` (4/4); `TEST_DATABASE_URL=... go test -count=1 -race ./...` con PostgreSQL desechable.

## Teclado primero, renderizado adaptable y diagnóstico (21-dic-2026)

- [x] WASD/E/B/M/I/J/Escape y números disponibles para movimiento, interacción, bitácora, mapa, inventario, misiones, pausa y acceso rápido; menú de controles permite reasignar. Los campos de texto y editores suprimen las teclas de juego al escribir.
- [x] Preferencias guardadas por perfil incluyen renderizador automático o Canvas explícito, resolución interna 50/75/100%, perfiles gráficos, límite FPS automático/30/60/120/144/165/240, zoom y diagnóstico opcional. Escenas limitan delta, normalizan diagonal, envían movimiento con throttling y duermen Phaser al ocultar pestaña; el WebSocket conserva vida.
- [x] Canvas explícito y Phaser.AUTO/WebGL corrieron en Playwright headless. Añadida y aprobada comprobación que simula que WebGL no está disponible y exige continuar con Canvas. La rutina de E2E también inspecciona el escenario a 1280×720 y 1920×1080, además de comprobar 75% de resolución interna.
- [x] El overlay opcional mide promedio FPS, 1% low, ms/frame, heap JS disponible, renderer, límite y RTT en ventana móvil de 5 s. En la corrida final Chromium headless: Canvas 60/60 FPS, 16.7 ms, heap JS 78 MiB, 1 ms RTT, límite 144 a 1280×720; AUTO 60/60, 16.6 ms, 73 MiB, 1 ms RTT, sin límite a 1280×720; AUTO 55/46, 18.1 ms, 73 MiB, 1 ms RTT a 1920×1080. Renderer ANGLE/Vulkan SwiftShader (software).
- [x] PGlite se carga bajo demanda en el laboratorio/ejercicio SQL, no al entrar al juego. El bundle JS inicial bajó en esta build de 2,648 KB (714 KB gzip) a 2,040 KB (562 KB gzip); el chunk adicional quedó en 518 KB (140 KB gzip). Los datos/WASM de PGlite siguen siendo grandes y se descargan al abrir ese laboratorio.
- [ ] Valores son muestras del entorno headless; no validan aceleración GPU real, rendimiento en dispositivo, funcionamiento con GPU físicamente desactivada, estabilidad de cada límite FPS, sesiones prolongadas o fugas. No se conectó mando físico; Gamepad API simulado solo es una alternativa exploratoria.
- [x] Verificación de esta fase: `pnpm build`, `pnpm content:check`, `pnpm test`, E2E focalizado (4/4) y PGlite en interfaz (ejecución/resultado/reinicio pasa), además de Go `-race` contra PostgreSQL local desechable limpio. `pnpm test` no encontró suites unitarias frontend.
- [ ] El intento de ejecutar el conjunto completo de E2E de una sola vez no pasó: el spec `cloud-alpha-shell` esperaba un Cloud Run, no el backend local; en los specs locales antiguos falló una aserción de texto obsoleta y la prueba vertical excedió 120 s en ambiente compartido. Los dos specs locales focalizados de esta fase y la prueba PGlite aislada sí pasaron. No afirmar suite global E2E verde.

## HFR y muestreo de frame (21-dic-2026)

- [x] Phaser usa `requestAnimationFrame`. El modo Automático pone `fps.limit=0`, es decir sin limitador Phaser; las opciones 30, 60, 120, 144, 165 y 240 usan `setFPSLimit` real, con lista blanca en Go y preferencias por perfil. Predeterminado de perfil es Automático. La frecuencia efectiva sigue limitada por RAF, pantalla, navegador y hardware.
- [x] Movimiento usa delta y normalización diagonal; los avatares remotos interpolan con alfa exponencial basada en delta. El envío de posición se mantiene independiente a 70/80 ms. Lluvia reutiliza los mismos objetos/tweens; el diagnóstico usa un buffer circular/compactado acotado de 5 s. La escena Boot no dibuja una población amplia fuera de cámara.
- [x] Diagnóstico opcional muestra FPS promedio, 1% low (percentil 99 del delta), ms/frame, renderer, heap JS cuando `performance.memory` existe, RTT y límite activo. Prueba Playwright final, Chromium headless/software, dos tamaños: 1280×720 Canvas 60/60 FPS promedio/1% low, 16.7 ms/frame, heap JS 78 MiB, RTT 1 ms; AUTO WebGL 60/60, 16.6 ms, 73 MiB, RTT 1 ms a 1280×720; AUTO WebGL 55/46, 18.1 ms, 73 MiB, RTT 1 ms a 1920×1080. Renderer ANGLE/Vulkan SwiftShader (software); estas cifras describen esa sesión automatizada, no hardware de usuario.
- [ ] No se midió pantalla/hardware físico a 120/144/165/240 Hz, ni GPU dedicada frente a integrada, ni sesión prolongada/heap estable. No se afirma 60 FPS estable en equipos modestos ni capacidad 120/240 sin esos equipos. La aplicación aplica delta por frame, no un scheduler de simulación fijo separado del render; queda pendiente si hace falta tras medición en hardware. El E2E global contiene specs remotos/antiguos inestables; solo se declara la suite focalizada aprobada.

## Boot Sequence: circuito cooperativo del generador (21-dic-2026)

- [x] La interacción con el kiosco abre una estación visual de tres interruptores antes del robot. El rol de diagnóstico ve la nota privada de Nova; quien opera recibe los controles, transmite la lectura y espera una revisión explicada por su pareja. Hay reintentos sin cronómetro.
- [x] Confirmar y energizar el circuito sincroniza a ambos clientes, enciende visualmente el relé mediante su animación y abre el rompecabezas de secuencia del robot. Las acciones WebSocket aceptadas son acotadas por el backend; los payloads de lectura/revisión solo admiten tres bits.
- [x] La zona de interacción cercana se expone como estado en el contenedor del canvas para que el cliente y Playwright puedan observar el destino actual.
- [x] `pnpm build`, `pnpm content:check`, `cd server-go && go test ./...` y `git diff --check` pasan. `pnpm exec playwright test e2e/boot-generator.spec.ts --workers=1` pasó 1/1 con dos contextos independientes, cambio visible del generador y transición sincronizada al robot. Capturas: `artifacts/multiplayer/generator-owner.png` y `generator-operator.png`.
- [x] Las reglas de configuración y trazado del robot se extrajeron a `src/game/coopRules.ts`; `pnpm test` ahora ejecuta tres pruebas Vitest para entradas de interruptores, objetivo y ruta válida/inválida.
- [x] Playwright local se ejecuta serialmente y su comando normal excluye pruebas remotas. `pnpm test:e2e:local` completó 7 pruebas locales; la prueba de preparación `production-alpha` permanece omitida por opt-in. El shell remoto usa `pnpm test:e2e:cloud` con `PLAYWRIGHT_BASE_URL` y etiqueta `@cloud`.
- [x] El E2E del generador fuerza una caída del WebSocket y confirma que vuelve a conectar, mantiene la escena del robot y recupera presencia de pareja. `pnpm test:e2e:local`: 7 pasaron, 1 prueba de producción quedó omitida.
- [x] Commit local `47640ad9da97fc3f4fc543abd3639182d4f1d670` y candidata `nullcity:first-session-candidate-47640ad` (`sha256:c4f149609596a63ee6514196704b627139d3823e43e7cf5ec54b24410e244eab`), UID 65532, 35,589,313 bytes. El smoke del contenedor devolvió 200 en `/` y `/health/db`; Playwright con dos sesiones confirmó generador, robot y reconexión. No se hizo push.
- [x] En PostgreSQL desechable con el rol `nullcity_app` presente, la migración `008_player_journal.sql` concede solo lectura/escritura requerida a preferencias y bitácora, lectura/alta a eventos de práctica y uso de sus secuencias; no concede borrado de notas/eventos ni acceso a `schema_migrations`.
- [ ] `008_player_journal.sql` (checksum actual `ee0aec17f8902777b3665a69ea09e0b984572d4a5b8aefc225dc495c831b75dc`) pasó localmente; queda pendiente aplicar únicamente en Neon `nullcity-alpha` con autorización. La revisión Cloud Run sigue en `null-city-00001-s87`, imagen `alpha-648b78f36cfb`.
- [x] El E2E monolítico heredado se dividió: la cooperación generador→robot está en `boot-generator.spec.ts`; sala llena, PGlite, ajustes y navegación tienen pruebas focalizadas. Se corrigieron el estado observable de zona Phaser y un cierre de invitación oculto bajo el diario.
- [ ] La aventura se conserva durante una reconexión WebSocket, pero el paso narrativo vuelve a `wake` al recargar la página; aún no hay guardado de la fase de misión en PostgreSQL. El generador y el robot son rompecabezas visuales, no compilación Java ni evaluación académica. No conceden dominio, progreso ni recompensa. El evaluador Java sigue deshabilitado. La sesión guiada de 30 minutos está preparada, pero no se ha observado con los dos estudiantes; E2E no demuestra diversión, aprendizaje ni retención.

## Horizonte posterior: aprendizaje continuo y mundo permanente

La campaña de **20 distritos, 120 niveles principales y 12 opcionales de React** es el recorrido estructurado inicial. NULL//CITY está concebido para seguir siendo un espacio de práctica profesional, aprendizaje y convivencia después de esa campaña, sin convertir el juego en una obligación diaria. Esta sección registra dirección de producto; **no marca como implementado ninguno de los sistemas futuros**.

### Puerta actual: validar Boot Sequence con las dos personas destinatarias

- [ ] Realizar una sesión de juego de aproximadamente 30 minutos con ambos estudiantes, por separado y en pareja; recoger claridad, disfrute, frustraciones, cooperación, confianza y deseo de volver.
- [ ] Observar si ambos pueden explicar y resolver de forma individual una variante sencilla de lógica; distinguir esto de completar el rompecabezas visual o escribir una auto declaración.
- [ ] Usar sus comentarios y observaciones para ajustar Boot Sequence antes de ampliar el mundo. E2E, capturas y pruebas unitarias no sustituyen esta validación humana.

### Después de superar la puerta, priorizar en etapas pequeñas

1. Reutilizar retos deterministas con variantes y evidencia individual; después, añadir repasos adaptados al desempeño y selección de práctica según competencias demostradas.
2. Validar una actividad de práctica continua acotada: arena de algoritmos/estructuras, depuración, testing o arquitectura. Solo después considerar un laboratorio libre con exportación de proyectos.
3. Añadir incidentes empresariales e entrevistas técnicas reproducibles, con revisión individual y cooperación opcional.
4. Extender el registro individual de fortalezas, errores y temas pendientes; mantener la bitácora y el inglés progresivo y exportable.
5. Seguir desarrollando hogar, mascota, álbum, decoración, exploración, actividades cooperativas y citas opcionales en función del interés de los jugadores.

Todo contenido ampliable debe usar contratos declarativos versionados, no requerir IA generativa durante la partida y permanecer fuera del conteo de niveles de campaña. Ajustar dificultad por evidencia de competencia individual, no por horas, monedas o experiencia acumulada. No implementar rachas, pérdida por ausencia ni presión de actividad diaria. El criterio de éxito es constancia sostenible, autonomía, retención y capacidad de construir aplicaciones reales.
