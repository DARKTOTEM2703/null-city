# Hoja de ruta

## Dónde estamos (29 de diciembre de 2026)

Este resumen manda. Lo que sigue más abajo es el historial de cada entrega, y algunos de sus pendientes ya se resolvieron después. El estado por módulo está en [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md).

**Se juega y está publicado**

- [x] Capítulo 1, seis misiones de ciberseguridad, final con Eco, epílogo y «Avisos de Eco».
- [x] La ciudad entera: 20 distritos, 120 niveles y 241 retos.
- [x] Del otro lado del río: 12 niveles opcionales de React y 25 retos.
- [x] Avance en la cuenta, mapa, inventario, música por lugar y distritos adaptados a teléfono y pantalla grande.

**Hecho, sin publicar**

- [x] Java real en el navegador (javac en WebAssembly, gratis y sin servidor) como segunda opinión en los 78 retos de Java. Todas las referencias dan lo mismo que en el juego. Probado en Chromium de escritorio; falta un teléfono físico, por memoria y descarga (unos 4.5 MB la primera vez).

**Para darlo por terminado**

- [ ] Que las dos personas lo jueguen, con cuentas reales y al menos un teléfono físico. Nadie ha jugado los niveles.
- [x] Los distritos 1 a 8 tienen cada uno su escena, y se ve qué falló. Siguen siendo sobre todo «escribe Java» (64 de 96 retos): cambió lo que pasa en pantalla, no el tipo de reto.
- [ ] Cuatro de las seis misiones de ciberseguridad comparten forma y lugar.
- [ ] Corregir lo que salga de esas partidas: dificultad, textos y ritmo.

**Después, si se quiere**

- [ ] Distritos en pareja. Hoy cada quien enciende su propia ciudad.
- [ ] Java en servidores: sigue bloqueado hasta probar su aislamiento. Los niveles ya no lo necesitan.
- [ ] Música grabada, y más conversaciones de inglés.

---

# Historial de entregas

## Compatibilidad móvil (Playwright emulado comprobado localmente)

- [x] Se mantienen WASD, flechas, Gamepad API y accesos de escritorio. En pantallas táctiles aparecen joystick virtual y botón contextual en ciudad/apartamento. La entrada usa el delta de Phaser y no aumenta frecuencia de mensajes WebSocket.
- [x] En vertical se muestra una indicación no bloqueante para girar durante la exploración; el editor/estudio queda en vertical. Los editores Java, práctica y SQL tienen barra táctil `{ } [ ] ( ) ;`, mantienen el caret y no fuerzan cierre del teclado.
- [x] Ajustes Baja/Media/Alta/Automática, viewport con safe areas y targets táctiles de 44 px. Automática reduce efectos mediante señales locales del navegador. Canvas fallback, WebGL y límites FPS existentes se conservan.
- [x] Manifest PWA y service worker cachean únicamente shell/recursos estáticos; API y WebSocket son network-only. La misma identidad autorizada puede recuperar el slot existente de sala en otra sesión, sin admitir un tercer jugador.
- [x] E2E local Chromium/Pixel 7 emulado comprobó PWA, orientación, joystick, movimiento con sesión PC, barra de símbolos y editor. Capturas: `artifacts/multiplayer/mobile-portrait-editor.png`, `mobile-landscape-exploration.png`, `mobile-pc-shared-party.png`.
- [ ] No se comprobaron equipos Android/iOS reales, instalación de pantalla de inicio en móviles físicos, Bluetooth, batería ni FPS/uso térmico en dispositivos. No hay modo offline de partidas. App switching y reconexión prolongada necesitan validación en hardware físico.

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
- [x] Escala comprobada el 24-dic-2026: `maxScale: 1` y ningún mínimo fijado.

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
- [ ] `008_player_journal.sql` (checksum actual `ee0aec17f8902777b3665a69ea09e0b984572d4a5b8aefc225dc495c831b75dc`) pasó localmente y consta en el historial 001–010 de Neon `nullcity-alpha` (21-dic-2026).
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

## NULL//WORKSPACE: primera entrega funcional local

- [x] Se agregó al HUD una entrada a `NULL//WORKSPACE`, donde se abre un tablero de tres columnas para organizar tareas de estudio/trabajo sin salir del juego.
- [x] Las tareas guardan título, detalle, estado, prioridad y fecha opcional en PostgreSQL mediante la migración versionada `009_workspace_tasks.sql` y API autenticada.
- [x] Privacidad por defecto: tareas personales solo para su dueño; compartir requiere membresía autenticada de la misma sala. La pareja puede leer las compartidas, pero el backend rechaza editar/borrar tareas ajenas. Sin monedas, rachas, puntos ni aprobación académica.
- [x] Backend valida campos, fechas y estados; limita a 100 tareas/512 KiB por persona y utiliza consultas parametrizadas. Migración ejecutada solo en PostgreSQL local desechable, no en Neon.
- [x] `pnpm build`, `pnpm test` (6 pruebas), `pnpm content:check`, `git diff --check`, migración local y `TEST_DATABASE_URL=... go test -count=1 -race ./...` pasaron. Playwright `pnpm exec playwright test e2e/workspace.spec.ts --workers=1` pasó 1/1 con dos identidades locales: compartir/solo lectura, aislamiento de tarea privada, cambio de estado y recarga desde API al reabrir el panel.
- [ ] No está publicado ni migrado en Neon; hacerlo requerirá autorización explícita.
- [ ] No hay validación humana todavía. Calendario mensual, arrastrar tarjetas, Pomodoro, flashcards independientes, proyectos y Git de Studio, portafolio y shell de `NULL//OS` no están implementados. La agenda actual solo lista fechas opcionales de tareas.

## Mapa de los cinco módulos

- `NULL//LIFE`: hogar cooperativo inicial comprobado; cocina jugable, ropa amplia, álbum permanente y más actividades siguen pendientes.
- `NULL//ACADEMY`: campaña 20/120 y 12 React opcionales conservada. El catálogo sigue diseñado y el evaluador Java arbitrario está cerrado.
- `NULL//WORKSPACE`: tablero personal/compartido arriba descrito, comprobado localmente; el resto del organizador sigue pendiente.
- `NULL//STUDIO`: clientes ficticios, PR, pruebas, seguridad y exportación de portafolio todavía no son una empresa jugable.
- `NULL//OS`: no implementado; definirlo después de validar las herramientas productivas. Debe funcionar sin Phaser y no limitarse a pantallas sin acciones.

El alcance educativo no cambia. La siguiente fase debe basarse en observación de uso; no crear servicios facturables, conectar Neon ni desplegar sin autorización.

## Móvil: autenticación entre dispositivos y productividad independiente

- [x] La autenticación existente permite recuperar la cuenta en otro navegador con código de un solo uso rotado; el flujo de entrada devuelve el rol autoritativo de la plaza. El servidor permite reemplazar el WebSocket anterior de la misma identidad, no crea un segundo slot, cierra el socket anterior (4001) y protege la plaza del cleanup tardío. Sala sigue siendo máximo dos identidades; invitación y controles no se debilitaron.
- [x] Cliente detiene reconexiones terminales/reemplazadas y enseña estado desconectado. La conexión vuelve al regresar a aventura. La app dormida deja Phaser inactivo y el flujo probado tras cambio de visibilidad se reconecta.
- [x] Modo productividad accesible desde menú y HUD. Phaser/Apartment cargan con import dinámico y se desmontan al salir del mundo. Al entrar directo a productividad no se solicita el módulo del juego ni se abre el WebSocket `/ws`; al volver a aventura se vuelve a conectar.
- [x] Reutiliza servicios actuales: agenda de fechas opcionales de Kanban, tareas personales/compartidas, bitácora, plantillas y práctica manual, Boot Sequence e inglés. “Proyectos en pareja” actualmente es planificación con tareas compartidas; no es editor colaborativo. No se implementa un calendario mensual, flashcard separado o proyecto multarchivo sincronizado.
- [x] Service worker no intercepta `/api/` ni `/ws`, ni guarda sesiones/información privada en Cache Storage. Los recursos estáticos versionados siguen cacheables.
- [x] Pruebas añadidas en `e2e/mobile-auth-productivity.spec.ts`: dos móviles emulados, recuperación/cambio de dispositivo, transferencia del socket, reanudación simulada tras background, productividad sin Phaser/WS y retorno al juego. `labs-and-rooms.spec.ts` cubre tercera identidad; `mobile-compatibility.spec.ts`, escritorio+móvil; `boot-generator.spec.ts`, dos escritorios.
- [ ] Pruebas emuladas no verifican teléfonos/tabletas físicos, suspensión larga, iOS PWA instalada, Bluetooth, batería, datos celulares ni rendimiento térmico. No desplegado ni validado contra Neon.

### Aceptación local (21 de diciembre de 2026)

- [x] PostgreSQL 16 desechable, solo loopback `127.0.0.1:55482`, base `nullcity_test`: migraciones explícitas locales y `TEST_DATABASE_URL=... go test -count=1 -race ./...` pasó. La integración prueba traspaso de socket de misma identidad y que el reemplazo no duplique plaza; también conserva rechazo de tercera identidad y recuperación de un solo uso.
- [x] `pnpm build`, `pnpm content:check`, `pnpm test` (2 archivos/6 pruebas) y `git diff --check` pasaron.
- [x] Playwright focalizado: `pnpm exec playwright test e2e/mobile-auth-productivity.spec.ts e2e/mobile-compatibility.spec.ts e2e/labs-and-rooms.spec.ts e2e/boot-generator.spec.ts --workers=1`: 6/6. Incluye PC+PC, PC+Pixel emulado, Pixel+iPhone emulados, recuperación en contexto nuevo con rotación, cambio de socket, reconexión tras simular app en background, rechazo de tercero y productividad sin Phaser ni WebSocket de juego.
- [x] La prueba abre productividad desde aventura y confirma que el canvas desaparece y el socket autenticado se cierra; regresar monta el juego y conecta de nuevo. Otro contexto abre productividad directamente desde menú y verifica que no solicita módulos de City/Apartment ni ruta `/ws` del juego.
- [ ] Pruebas de navegador emulado no prueban suspensión larga o navegación de fondo en teléfonos físicos, instalación PWA real, Bluetooth ni batería. No hubo publicación ni acceso a Neon/GCP. Java arbitrario permanece cerrado.

La migración 009 de Workspace se utilizó exclusivamente en la base desechable local descrita; no se aplicó a Neon. No se desplegó ni creó infraestructura.

## Hogar: primera ampliación del espacio compartido

- [x] Se añadió el balcón como cuarto espacio del apartamento existente. Fondo cyberpunk/gótico/cozy de arte de desarrollo `src/assets/apartment-balcony-night.webp` (WebP de 167 KB en la compilación), mesa/tazas y plantas integrados en una escena amplia. No requiere shader ni servicio remoto.
- [x] Navegar al balcón y volver a casa se comunica como acción de sala autenticada. Ambos clientes actualizan la escena; “Compartir un té en silencio” reutiliza la pose social de sentarse y no da recompensas/progreso.
- [x] `pnpm exec playwright test e2e/apartment-balcony.spec.ts --workers=1` pasó 1/1 con dos contextos Chromium. Capturas: `artifacts/multiplayer/shared-balcony-owner.png` y `shared-balcony-partner.png`.
- [x] Build y checks de contenido/unitarios previos a la prueba pasaron; `go test -count=1 -race ./...` con PostgreSQL desechable loopback pasó con la acción de balcón incluida en la allowlist de acciones.
- [ ] La ubicación del hogar, fases narrativas y personalización propia del balcón no se persisten como un nuevo dato. Cocina, dormitorio interactivo, jardín, pesca, cocina/jardinería funcional, álbum persistente y minijuegos recreativos no están implementados por esta entrega.
- [ ] No hubo sesión humana observada ni prueba en teléfonos físicos. No conectar Neon, crear recursos ni desplegar sin autorización.

## Corrección de entrada y presencia del apartamento (comprobada localmente, 21-dic-2026)

- [x] El segundo sprite del apartamento ahora permanece oculto si la pareja está ausente; aparece al confirmar la presencia por WebSocket. El HUD ya no muestra visualmente dos personas cuando solo hay una conectada.
- [x] Se añadió una guía de controles dentro de la escena. WASD/flechas siguen movimiento; la entrada también se recoge directamente a nivel de ventana para evitar que dependa del foco del canvas; `E` abre la computadora. Escritura en formularios/editores no mueve al personaje.
- [x] Playwright con dos sesiones sobre PostgreSQL 16 desechable loopback confirmó: sprite ausente antes de entrar la segunda persona, ambos presentes después, movimiento de A y posición remota de B sincronizados, y `E` abre el laboratorio. `pnpm exec playwright test e2e/apartment-balcony.spec.ts --workers=1`: 1/1. Build y 9 unit tests también pasan.
- [ ] El estilo pixel art es deliberado; esta corrección no cambia los recursos artísticos ni declara mejorada la resolución en pantallas físicas. No se midió rendimiento real ni se probó hardware móvil.
- [x] La corrección cliente quedó publicada en Vercel como `dpl_9B6XyDEoZ4Q1n47CbyyaNuimzNgc`; smoke remoto `e2e/vercel-cloud-origin.spec.ts` pasó 1/1. No cambió el backend Cloud Run ni Neon.

## Rediseño visual del menú inicial (21 de diciembre de 2026)

- [x] El menú de inicio ahora usa una ilustración original de NULL//CITY a pantalla completa, paleta nocturna púrpura/magenta/ámbar, lluvia ligera, marca propia y navegación vertical para continuar, nueva partida, unirse y música ambiental opcional.
- [x] Crear partida, unirse y recuperar cuenta tienen pantallas secundarias. Los formularios conservan los endpoints y validaciones existentes; no se relajó el acceso restringido de alfa.
- [x] La selección muestra retratos de los sprites existentes y animación breve de reposo; permite escoger avatar y nombre. No hay personalización individual de pelo/ropa ni preview de atuendos todavía.
- [x] Las pantallas se inspeccionaron en Chromium a 1440×900 y 390×844. Capturas: `artifacts/title/main-menu-1440x900.png`, `new-game-1440x900.png`, `new-game-mobile-390x844.png`.
- [x] `pnpm build`, `pnpm test` (6/6), `pnpm content:check`, `git diff --check` y `pnpm test:e2e:local` pasaron. Playwright local: 13 pasaron, 1 prueba remota se omitió; incluye navegación real del menú, dos participantes, recuperación móvil, trabajo, apartamento y fallback Canvas.
- [ ] Esta entrega rediseña el menú y ordena el acceso a pantallas existentes; no significa que todo el mundo tenga un rediseño integral. Las escenas de apartamento/café/azotea/calle usan recursos artísticos ya existentes. Falta revisar y mejorar escenas de distrito, atlas de mobiliario y sprites de NPC, además de ropa/cabello personalizables.
- [ ] Las capturas y pruebas son de navegador local. No se tocó Neon, GCP ni bases remotas; no hubo despliegue. El evaluador arbitrario Java sigue deshabilitado.

## NULL//VOICE: conversación inicial A1/A2 (21 de diciembre de 2026)

- [x] Academia accesible desde el HUD del mundo, la interacción de E con Nova, el menú social de Café Lúmen y una pestaña de NULL//WORKSPACE. Usa escenas locales predeterminadas; no depende de servicios de IA.
- [x] Tres actividades reproducibles: conocer a Nova, pedir una bebida y un standup técnico breve. A1 usa frases cortas; A2 añade contexto y una pregunta profesional. Cambiar de A1/A2 se guarda por identidad en el navegador.
- [x] Subtítulos en inglés, traducción opcional, ejemplo repetible, velocidad de voz ajustable, tarjetas de vocabulario y repaso con intervalos 1/3/7/14/30 días. Historial y fechas de vocabulario quedan en almacenamiento local por identidad/navegador.
- [x] Respuesta escrita siempre disponible. El reconocimiento del navegador, cuando existe, requiere aceptación de un aviso y acción de pulsar para hablar; la transcripción queda editable. `speechSynthesis` del navegador/OS reproduce las frases. La aplicación no captura ni almacena audio.
- [x] Al pulsar guardar, la transcripción y retroalimentación de práctica se crean como nota privada autenticada de bitácora con repaso sugerido al día siguiente. No se registra audio.
- [x] La retroalimentación determinista revisa patrones elementales de vocabulario/estructura, da señales de claridad y sugiere cambios. No califica acento, pronunciación ni fluidez real, y no certifica nivel.
- [x] `pnpm test` pasa 9 unit tests. `e2e/voice-academy.spec.ts` pasa 3 E2E con interfaz: abrir desde HUD/área social y NPC Nova, escribir y guardar nota, usar desde productividad sin canvas, y exigir consentimiento antes de una transcripción simulada.
- [x] Verificación final local: `pnpm build`, `pnpm test`, `pnpm content:check`, `git diff --check`, `TEST_DATABASE_URL=... go test -count=1 -race ./...` y `pnpm test:e2e:local` pasaron. E2E local completo: 16 pasaron, 1 prueba remota de producción fue omitida por opt-in. Incluye la conversación con Nova y la continuación del diálogo narrativo al cerrar NULL//VOICE; pruebas locales únicamente, sin Neon/GCP.
- [ ] La API SpeechRecognition la controla el navegador/proveedor y podría procesar audio externamente; no ofrecemos reconocimiento local garantizado. El E2E simula esa API, no valida micrófonos reales ni permisos de Android/iOS/Safari. Siempre se muestra la alternativa escrita.
- [ ] Diagnóstico de nivel, B1/B2/C1, adaptatividad real, historia de errores sincronizada entre dispositivos, pronunciación, fluidez, llamadas o diálogo abierto no están implementados. El vocabulario/intervalos e historial reciente son locales; solo las transcripciones que el usuario guarda se sincronizan mediante la bitácora.
- [ ] No hay aprendizaje certificado ni integración con un proveedor IA. No se añadieron endpoints, migraciones ni infraestructura; la nota usa la API de bitácora existente. No se tocó Neon/GCP.

## Frontend Vercel + backend Cloud Run (desplegado y verificado)

- [x] Se hizo visible la invitación cuando la pareja aún no está conectada. El dueño copia un link que lleva la sala/token en el fragmento URL; al abrirlo, la pareja llega al formulario con la invitación cargada, y desaparecen los campos manuales redundantes. El mensaje 403 diferencia código de alta inválido de invitación/sala denegada.
- [x] La caminata usa dos poses alternadas a menor frecuencia, velocidad algo menor y orientación horizontal estable; se mantiene la interpolación WebSocket existente. No equivale a una validación visual humana de animación en los dispositivos de la pareja.
- [x] Playwright local comprobó creación y presentación de invitación mediante API simulada, copia/fallback, parseo de invitación válida e incompleta y apertura directa del link (3/3). Smoke remoto (1/1) comprobó el shell, assets versionados, REST sin sesión y handshake WSS. No se consumieron códigos reales ni se probó el alta real de la pareja.
- [x] Vercel production deployment `dpl_3m4kqPz5zJsde5UwSmHvJEW3hTjE` quedó READY en `https://null-city-tau.vercel.app`. No se modificaron Cloud Run ni Neon.

- [x] Miniatura social con metadatos Open Graph/Twitter large card. El arte de portada original se sirve como JPEG versionado `public/og-nullcity-v2.jpg` (1600×900, 302 KB) para compatibilidad de crawlers; HTML revalida y la imagen usa caché immutable.
- [x] Vercel production actualizado a deployment `dpl_76gjhnY1ZZEdkyB1FD4D1CKZ4fU9`, READY y asignado al alias `https://null-city-tau.vercel.app`. HTML y JPEG responden 200 al user-agent `Discordbot/2.0`; `e2e/vercel-cloud-origin.spec.ts` pasa 1/1 remoto. Discord puede conservar previews viejos; probar enlace con query nuevo. No se tocó Cloud Run ni Neon.
- [x] Vercel Hobby del usuario `darktotem2703` confirmado; proyecto `null-city` creado en el equipo `darktotem2703s-projects`, sin planes/add-ons de pago. Producción: [https://null-city-tau.vercel.app](https://null-city-tau.vercel.app), deployment vigente `dpl_76gjhnY1ZZEdkyB1FD4D1CKZ4fU9`, estado READY. La ruta `/` responde 200 sin inicio de sesión Vercel; acceso académico sigue bajo autenticación del juego. Assets con hash usan cache immutable; HTML/service worker/manifest revalidan.
- [x] `.vercelignore` excluye `.env*`, `.neon`, backend Go, evaluador, docs y E2E del upload. `VITE_BACKEND_ORIGIN` es el origen público de Cloud Run, nunca credenciales. No hay funciones serverless ni proxy WebSocket.
- [x] Neon migración 009 aplicada exclusivamente en proyecto `ID_PRIVADO` (`null-city-game`, `aws-us-east-2`), branch `nullcity-alpha` `ID_PRIVADO`, DB `neondb`. Checksum `7825e3b0d46054d3a7d26b91ca7fa92175ad1d24610c4bd4e41438e2f48bbfff`; post-check ledger 001–009 coincide con los nueve SQL locales. Grants confirmados para `nullcity_app` (SELECT/INSERT/UPDATE/DELETE en tabla y USAGE de secuencia). `production` (`ID_PRIVADO`) no se modificó.
- [x] Imagen `ID_PRIVADO`, digest `sha256:867f19ccfe099001e182706befb0c6349d10f2848bcd308834d37caa25b95bf2`, subida al Artifact Registry ya existente. Cloud Run nueva revisión `null-city-00003-zek`, 100% tráfico; revisión anterior `null-city-00002-pb8` conservada. Variable de origen exacta `https://null-city-tau.vercel.app`. No se creó otro servicio/recurso.
- [x] Servicio permanece con 1 vCPU, 512 MiB, min 0 (valor por defecto), max 1, concurrencia 20 y timeout 3600 s. `DATABASE_URL` y códigos permanecen como referencias a Secret Manager; no se mostraron sus valores ni se consumieron invitaciones.
- [x] Salud real de la revisión: `/`, `/health`, `/health/db` → 200; `/api/workspace/tasks` sin token → 401, CORS preflight → 204 y ACAO exacto; handshake WSS desde el origen Vercel → 101. Playwright remoto `PLAYWRIGHT_BASE_URL=https://null-city-tau.vercel.app pnpm exec playwright test e2e/vercel-cloud-origin.spec.ts --workers=1`: 1/1. Verificó shell, asset immutable, API sin sesión y WSS sin enviar token.
- [x] Antes del despliegue: PostgreSQL desechable local migrado 001–009; `go test -count=1 -race ./...` pasó. La imagen local respondió `/health/db` 200 y el E2E de dos orígenes contra ella pasó 5/5 (PC+PC, PC+móvil y móvil+móvil emulados). Build Vercel local 22 MB/31 archivos; bundle dirigido a producción sin localhost ni marcadores de URL PostgreSQL.
- [ ] No se creó una partida remota ni se probaron cuentas reales para respetar las dos invitaciones reservadas. La operación de sesión completa con las personas autorizadas aún falta. Vercel y Cloud Run ya tienen handshake/REST compatibles, pero no se comprobó jugabilidad remota con esas cuentas.
- [ ] No hay comparación de CDN contra uso anterior en métricas de Cloud Run ni medición de carga/FPS/transferencia desde equipos reales. El WebSocket abierto mantiene activa la instancia Cloud Run; no se promete reducción de costos por separar estáticos.
- [ ] La vista de lista de migraciones fue leída con cuenta `neondb_owner`; no se expusieron credenciales. La migración fue aditiva, sin deletes ni backfill de datos.

Rollback de tráfico Cloud Run: `gcloud run services update-traffic null-city --project=PROYECTO_GCP --region=us-central1 --to-revisions=null-city-00002-pb8=100`. La producción estática de Vercel puede repromoverse desde el deployment previo de Vercel; Cloud Run conserva también su frontend same-origin.

## Revisión de gameplay Boot Sequence (local, 21-dic-2026)

- [x] La cámara sigue al protagonista con interpolación normalizada al tiempo de frame, de modo que el seguimiento no dependa de 60 Hz. Ambos avatares voltean según dirección horizontal y reproducen cuatro poses al caminar; la posición remota se interpola desde mensajes WebSocket limitados, no desde cada frame.
- [x] `E` o el botón táctil contextual activa Nova, la terminal y el relé cuando el jugador está en rango. Nova y la terminal producen una burbuja de diálogo dentro de Phaser; la secuencia del robot hace que un robot visible recorra el mapa hasta el repetidor y el relé responde con un flash. Una pequeña señal sintetizada localmente confirma las interacciones y respeta los volúmenes de efectos.
- [x] Los cambios entre apartamento, calle y espacios sociales usan una transición breve superpuesta. La primera pista de controles se enseña durante el onboarding, y la ayuda de interacción aparece únicamente al acercarse a un objeto. El checkpoint narrativo individual (despertar, Nova, misterio, generador, robot, práctica, recompensa/descanso) usa una ruta autenticada de backend y una fila por identidad; si el servicio está temporalmente inaccesible, el navegador usa su respaldo local.
- [x] La migración aditiva `010_story_checkpoints.sql` y las pruebas de propietario/aislamiento se aplicaron exclusivamente a PostgreSQL desechable local. La suite Go con `-race` pasó contra esa DB; checksum de `010_story_checkpoints.sql`: `1fb992d32065a135575024c8d4c6808cd285dcf30d9823981e860e15c9ff385a`. No se aplicó a Neon `nullcity-alpha` ni a production.
- [x] La prueba final de dos contextos recorrió despertar, presencia de pareja, terminal/diálogo, pista asimétrica del generador, programación, revisión y animación del robot, cierre/reapertura y recuperación del checkpoint narrativo, además de movimiento y reconexión. Playwright objetivo pasó 8/8: `VITE_BACKEND_ORIGIN=http://127.0.0.1:8080 pnpm exec playwright test e2e/boot-generator.spec.ts e2e/apartment-balcony.spec.ts e2e/title-screen.spec.ts e2e/private-invite-first-account.spec.ts --workers=1`.
- [x] Capturas verificadas de las escenas de apartamento, generador y robot se guardan en `artifacts/multiplayer/`; el recorrido produce `generator-owner.png`, `generator-operator.png` y `robot-reached-relay.png`.
- [x] El robot de servicio usa el sprite pixel-art original `src/assets/service-robot-pixel.png`; la captura `robot-reached-relay.png` confirma que ambos protagonistas y el robot quedan visibles al terminar la secuencia. Los dos jugadores aparecen en posiciones separadas al entrar, incluso si el WebSocket entrega presencia antes de que Phaser termine de crear la escena.
- [x] El panel extenso de misión se cierra después de una ejecución visual; se puede volver a abrir desde MISIÓN. Los controles aparecen durante la guía inicial y la banda duplicada del HUD desaparece al cerrar la guía. La prueba E2E verifica la guía/ocultamiento. La secuencia de caminar usa el ciclo animado también en movimiento vertical; el atlas actual no tiene vista posterior, por lo que no se declara animación trasera completa.
- [x] La primera guía del apartamento aparece dentro del mundo y avanza de “moverse” a “acercarse a la computadora” después de la primera caminata. El marcador y el aviso de `E · Usar computadora` ahora aparecen en cuanto el personaje se acerca, aunque la guía siga visible. El botón táctil queda deshabilitado fuera de alcance; `E` abre el laboratorio al llegar. El formulario de invitación en móvil puede desplazarse, y su CTA no queda fuera del alcance por el alto de la tarjeta.
- [x] El minimapa lee la posición actual del canvas de ciudad o del apartamento. La prueba confirma que el marcador cambia al mover al personaje dentro de casa.
- [x] El cliente cierra una conexión rechazada con código WebSocket personalizado válido (`4003`), no con el código reservado `1008` que el navegador rechaza desde `WebSocket.close()`. La prueba de invitación en móvil verifica que el contenedor permite desplazarse hasta el botón de entrada.
- [x] Verificación local: `pnpm build` pasó; `pnpm test` pasó (3 archivos, 9 pruebas); `VITE_BACKEND_ORIGIN=http://127.0.0.1:8080 pnpm exec playwright test e2e/apartment-balcony.spec.ts --workers=1` pasó (1/1, dos contextos); `VITE_BACKEND_ORIGIN=http://127.0.0.1:8080 pnpm exec playwright test e2e/apartment-balcony.spec.ts e2e/title-screen.spec.ts e2e/private-invite-first-account.spec.ts --workers=1` pasó (7/7). Los recorridos usaron el backend local y PostgreSQL desechable; no consumieron invitaciones reales ni conectaron Neon/GCP.
- [x] Capturas locales de los dos participantes en el balcón: `artifacts/multiplayer/shared-balcony-owner.png` y `artifacts/multiplayer/shared-balcony-partner.png`. La prueba también comprobó el paso por la computadora, sincronización de presencia/movimiento y descanso compartido.
- [ ] La primera prueba del aviso de escritorio falló porque el aviso solo se renderizaba tras ocultar la guía; se cambió para que aparezca por proximidad y la repetición pasó. Esto no constituye validación con jugadores.
- [ ] No se ha observado una sesión humana de 30 minutos ni se puede afirmar todavía que la aventura sea divertida, que la guía sea comprendida sin ayuda o que ambos recuerden los conceptos. Hacen falta las opiniones de los dos estudiantes. Tampoco se verificó una partida remota en esta fase.
- [ ] El checkpoint persiste la posición narrativa por jugador, no toda la posición exacta del avatar ni el estado efímero de cada rompecabezas. No otorga aprobación educativa.
- [x] La imagen Docker multi-stage candidata `nullcity:boot-ID_PRIVADO` se construyó localmente (37,227,713 bytes; usuario runtime 65532, imagen distroless y sin JDK/evaluador). Al correrla contra PostgreSQL disposable local con `APP_ENV=development`, `/`, `/health` y `/health/db` respondieron 200. El E2E de esa imagen pasó aventura + apartamento 2/2 y, tras reiniciar el proceso para respetar su rate limit por IP, alta/menú 6/6. Una corrida conjunta inicial alcanzó el limitador normal; no se redujeron límites para las pruebas. No se validó el arranque con `APP_ENV=production`, que exige TLS `verify-full` y DNS Neon, ni se usó Neon para fingirlo.
- [x] `010_story_checkpoints.sql` quedó registrada como aplicada a Neon `nullcity-alpha` el 21-dic-2026 en `docs/cloud-run-private-alpha.md`.
- [ ] El build conserva avisos de chunks grandes de PGlite y `eval` dentro de esa dependencia; no se cambió esa parte en esta revisión.

No se modificó infraestructura, Neon, despliegues ni la política del evaluador Java.

## Ciclos direccionales de protagonistas (comprobación local, 21-dic-2026)

- [x] Atlas PNG transparentes originales para ambos protagonistas: caminar e idle, 8 celdas por fila y 4 direcciones. Marcos recortados y pies alineados a un origen común; los ciclos de marcha avanzan por distancia realmente recorrida, también para el avatar remoto interpolado. FPS de Phaser y ritmo WebSocket permanecen independientes.
- [x] Se conserva la hoja de poses sociales previa para sentarse/abrazarse/bailar; caminar/idle cambia de estado por avatar y rumbo. El movimiento del cabello/ropa está incluido en las poses dibujadas, no como rig o simulación física independiente.
- [x] Playwright local con dos sesiones independientes comprobó abajo/arriba/izquierda/derecha para ambos avatares, local y remoto, tanto en la calle como en el apartamento; comprobó cambio de frames, idle al soltar, y posiciones separadas por rol al entrar a casa. `pnpm exec playwright test e2e/character-animation.spec.ts --workers=1`: 1/1.
- [x] Video side-by-side de ambas perspectivas: `artifacts/animations/directional-coop-review.mp4` (19.5 s, 1920×640); capturas: `artifacts/animations/two-characters-city.png`, `partner-view-city.png` y `two-characters-apartment.png`. Se inspeccionaron visualmente el atlas, las capturas y fotogramas del video; no se hizo todavía una evaluación humana de naturalidad con los estudiantes ni prueba física móvil.
- [ ] No se midieron FPS, latencia ni consumo; esta entrega no afirma rendimiento de hardware ni sustituye la opinión visual de la pareja.

## Data Vault · misión 1 «Estantes vacíos» (22-dic-2026, comprobada localmente)

- [x] Se entra por Tía Pixel en Café Lúmen (tecla `E` o botón). Flujo: problema del NPC → exploración del almacén (cajas = filas) → plano de tablas y relación `orders.product_id → products.id` → `SELECT/FROM` con predicción y consultas guiadas → `WHERE/ORDER BY` → dos rondas cooperativas con roles alternos (analista / quien escribe, revisión de ambos, intercambio) → variante individual autónoma (sin pistas, datos distintos por jugador) → consecuencia visible (café con luces encendidas y pizarra de agotados).
- [x] Cooperación por WebSocket autenticado: `vault-plan`, `vault-query`, `vault-verdict`, `vault-swap`. El servidor solo retransmite texto acotado (240/800/24 bytes) y nunca ejecuta SQL; quien revisa ejecuta la consulta de su pareja en su propio navegador. Sin pareja conectada se practican ambos roles.
- [x] Validación contra cinco conjuntos de datos (visibles, dos generados con semilla, uno sin filas que cumplan y uno todo agotado); una respuesta copiada a la tabla visible falla en los demás.
- [x] PGlite corre en un Worker dedicado (sin DOM ni red), en memoria, con `BEGIN READ ONLY` + `ROLLBACK`, límite de 2000 caracteres, 200 filas/4000 celdas y filtro de palabras de escritura; timeout de 4 s por consulta (12 s por validación) con `terminate()` y reinicio limpio. `WITH … DELETE/INSERT` se rechaza (prueba contra PGlite real).
- [x] Persistencia local por jugador, en dos claves separadas: avance narrativo (`nullcity:datavault:narrative:*`) y práctica (`…practice:*`, máx. 100 intentos, siempre `evaluation: 'not-evaluated'`). Ninguna comprobación concede dominio, monedas ni cambia la campaña (todo sigue `designed`).
- [x] Verificación: 26 tests Vitest (sandbox, datasets, progreso), test Go de payloads, `go test -race`, `pnpm build`, `pnpm test:e2e:local` 27 pasaron/1 omitida; `e2e/datavault-mission.spec.ts` (solitario con timeout/DML/hardcode, y pareja con relevo de plan→consulta→veredicto→intercambio) y `e2e/sql-challenges.spec.ts`.
- [ ] Solo la misión 1 (SELECT/FROM/WHERE/ORDER BY). Faltan agregados, JOIN y las otras cinco misiones. El modo libre/retos de `SqlPlayground` sigue en el laboratorio y no está unificado con las misiones.
- [ ] El progreso es local al navegador (no se sincroniza entre dispositivos ni va a PostgreSQL). Las pistas de la ronda cooperativa dependen de que ambos hablen; no hay evidencia humana de claridad ni diversión. El timeout depende de `Worker.terminate()`; no se midió en móviles físicos.

## Pulido de movimiento, escala y UI (22-dic-2026, comprobado localmente)

- [x] Áreas caminables medidas sobre el arte real y definidas en `src/game/walkAreas.ts` (hogar, café, azotea, balcón y calle) con deslizamiento por ejes. Antes el hogar bloqueaba la mitad superior (`y` mínimo 270) y los bloqueos del hogar se aplicaban también en café/azotea/balcón. Las zonas de interacción de computadoras, sofá, cama, terminal, relé y Nova quedaron junto a los objetos dibujados.
- [x] Escala de protagonistas .27 → .40 (`AVATAR_SCALE`); mascota nueva en pixel art (`scripts/make-pet-sprite.py`); panel de ajustes rediseñado; Nova y el relé de la calle reubicados sobre el asfalto/equipo real.
- [x] Bugs reales corregidos: Phaser se quedaba con W/A/S/D/E/espacio y no se podía teclear en editores (pruebas con teclado real en `e2e/typing-in-fields.spec.ts`); `.scene-label` con `top` y `bottom` tapaba el lado izquierdo de la calle; el lienzo de la calle usaba `object-fit: cover` y recortaba terminal y relé en pantallas 16:9/16:10.
- [ ] Verificado en Chromium emulado y capturas; no en equipos físicos ni en Edge/Safari. La suite completa puede rozar el límite de 120 peticiones/IP/minuto del backend (diseño intencional): si falla por «Failed to fetch», reiniciar el backend o correr por archivos.

## Capítulo 1 guiado «La noche sin nombres» (22-dic-2026, local)

Motivo: primera opinión de una persona jugándolo: «no es intuitivo, no es divertido, demasiado complejo, no guía, no tiene historia». La auditoría encontró callejones sin salida: hablar con Nova abría un ejercicio de inglés, el generador y el robot exigen pareja conectada, y el «objetivo actual» era un texto fijo.

- [x] `src/story/chapter1.ts`: guion y objetivos como datos puros. Un objetivo a la vez, flecha en el mundo, puertas reales entre casa, calle y café. Recorrido: Bit → Nova → Tía Pixel → Data Vault misión 1 → vuelven las luces → pista en la computadora. Una prueba unitaria comprueba que desde cualquier paso y lugar existe un camino, y que cada flecha apunta a suelo alcanzable.
- [x] Durante la historia solo se muestran Ajustes, Pausa e invitar; el resto del HUD aparece al terminar o saltar el capítulo. `?free-roam` (y `?e2e-canvas` sin `guide`) entra directo a exploración libre.
- [x] Data Vault a solas: sin pestañas de rol, una ronda más el reto propio, pistas graduales y tabla siempre visible.
- [x] El reto SQL empieza siempre a solas; si la pareja llega al mismo reto, ambas deben aceptar para jugar con roles (`vault-team`), y si una se va la otra recupera el editor. Antes, con la pareja conectada en otra escena, quien era analista quedaba sin poder avanzar.
- [x] Presencia por lugar: los mensajes `move` llevan la escena (`home/city/cafe/roof/balcony`, lista cerrada en Go) y la pareja solo se dibuja si comparten sitio. El servidor aceptaba `y` hasta 420 y descartaba las posiciones junto a las puertas; ahora 500.
- [x] El 429 del limitador lleva cabeceras CORS y el cliente muestra un mensaje claro (antes, «Failed to fetch»). El límite no cambió: 120/min por jugador con sesión y un cupo compartido para el tráfico sin sesión.
- [ ] El avance del capítulo es local al navegador. No hay capítulo 2. Falta que las dos personas lo jueguen: las pruebas demuestran que se puede terminar, no que sea divertido.

## Reto SQL jugable y HUD de cuatro botones (23-dic-2026, local)

- [x] El reto sucede en el piso del café, sin ventana encima: se abren tres cajas (cada caja es una fila; sus etiquetas, las columnas), se escribe en la pantalla y **cada fila que devuelve la consulta enciende su caja**, con su etiqueta y su número de orden. Cinco peticiones: `SELECT/FROM`, varias columnas, `WHERE` con predicción previa, `ORDER BY` y una propia sin explicación. Reemplaza la ventana de ocho pantallas (`DataVaultMission`).
- [x] Tía Pixel reacciona al error concreto (cajas de más o de menos, etiqueta que falta, orden, palabra mal escrita). Las peticiones finales se comprueban con cinco almacenes distintos, así que copiar los nombres no sirve. Se conservan Worker aislado, `READ ONLY`, límites y registro `not-evaluated`.
- [x] En pareja, una consulta correcta resuelve la petición guiada para ambas personas; la propia la resuelve cada quien. No hay roles que bloqueen: si alguien se va, la otra sigue. El servidor solo retransmite `vault-query`.
- [x] HUD: Misión, Juntos, Ajustes y Pausa. Bitácora, laboratorio, inglés, tareas, mapa, inventario, productividad y pantalla completa viven en «Tu escritorio» (computadora de casa o Pausa). Se retiraron el banner de invitación y la píldora de objetivo duplicados.
- [ ] «Escribir a la vez» en pareja no está sincronizado letra por letra. No hay validación humana de claridad ni diversión.

## Ejemplos guiados, bitácora automática y ruta (24-dic-2026)

Motivo: segunda opinión de quien juega: «no entiendo qué hay que hacer en las misiones».

- [x] Cada pregunta guiada del café tiene tres pasos: **Mira** (Tía Pixel resuelve otra pregunta y cada parte va explicada), **Completa** (el mismo patrón con un hueco) y **Te toca** (se escribe entera, con la instrucción exacta y el ejemplo a la vista). Los tres se ejecutan de verdad y encienden las cajas. «Ya lo sé» salta el ejemplo y «Repetir el ejemplo» vuelve a él. Una prueba comprueba que ni el ejemplo ni el hueco sirven como respuesta. La petición final no tiene ejemplo.
- [x] Bitácora automática junto a la pantalla: etiquetas de las cajas, qué hace cada palabra y la pregunta que funcionó. Al resolver, se crea un apunte **privado** en `/api/notebook` (sin migración ni cambios de servidor), una sola vez por tema; si falla, queda en el navegador y se reintenta. No registra dominio.
- [x] «Misión» abre «Tu ruta»: qué hacer ahora y el mapa de ciberseguridad con seis paradas ligadas a categorías OWASP que ya estaban en el catálogo. La reparación de la calle con Nova se abre desde ahí.
- [ ] (Histórico: desde el 26-dic-2026 se juegan las seis.) De las seis paradas de ciberseguridad se pueden jugar dos, «La sesión abierta» y «La puerta de al lado» (ver sus secciones); las otras cuatro lo dicen en pantalla. No se amplió el catálogo. Falta que las dos personas confirmen si ahora se entiende.

## Puesta en escena de personajes y objetos (24-dic-2026, local)

Motivo: «sale flotando», «no tiene animación», «los objetos no tienen sentido donde están».

- [x] Nova y Tía Pixel respiran, cambian el peso y parpadean (`scripts/make-npc-idle.py`, 16 cuadros con los pies fijos). Tía Pixel atiende detrás de la barra, que la tapa; Nova pisa el suelo, tiene sombra, voltea hacia quien juega y se ordena por profundidad.
- [x] Las cajas están sobre una lona y la pantalla sobre la barra. Luces y sombras difusas; se quitaron los letreros flotantes.
- [x] Protagonistas con tamaño constante al caminar, sentarse, abrazarse y bailar; se sientan en asientos dibujados (`SEATS`) y entran por puertas (`SPAWNS`). Pruebas unitarias cubren tamaño, asientos y entradas.
- [ ] Pendiente menor: el borde inferior de la calle todavía se ve recto y, en exploración libre, puede repetirse el aviso «Hablar con Tía Pixel». Revisado en capturas de Chromium, no en equipos físicos.

## Limpieza de arquitectura y entrada al capítulo 1 (24-dic-2026, local)

- [x] Se eliminó `backend-legacy/`. El `Dockerfile` compila solo Go: imagen local de 13,704,385 bytes, UID 65532; `/health` y `/health/db` 200, API sin sesión 401, CORS y WebSocket solo para el origen de `NULLCITY_ALLOWED_ORIGINS`. Sin frontend embebido, `/` responde 404.
- [x] `notebook.go` y `story_checkpoints.go` salieron de `main.go` sin cambiar la lógica. La conexión estaba en `City.tsx`, no en `main.tsx`; ahora vive en `src/game/useGameSocket.ts`, con pruebas de 4001, 4003 y reconexión.
- [x] Sprites pesados en WebP: las imágenes que se descargan hasta despertar pasan de unos 5,880 KB (calculado con los PNG anteriores) a 2,172 KB (medido en Chromium). El robot se redujo a 256×256.
- [x] Título, alta y código de recuperación usan el mismo hilo del capítulo 1. Sin cuenta, «Nueva partida» va primero y destacada; el botón de empezar cabe en 1280×720.
- [x] En el reto SQL, el foco llega antes de pintar el botón: un Enter rápido ya no se pierde.
- [x] Frontend publicado en Vercel: `dpl_4Ts2Aaxj5hsuesXFEWrKczRi9eeY` (commit `ed714ab`), READY; pruebas remotas sin consumir invitaciones.
- [x] Backend sin frontend desplegado en Cloud Run: `null-city-00009-zer`, 100% del tráfico; rollback a `null-city-00007-dow`. Esa URL ya no muestra el juego; se juega en Vercel.
- [x] Las consultas previas CORS (`OPTIONS`) ya no gastan cupo del limitador; prueba Go con 700 seguidas.
- [ ] Evaluador Java en una `e2-micro`: guía lista en `docs/java-evaluator-gce-free-tier.md`, sin crear nada. Antes faltan cinco cambios de código; el primero, que la suite hostil reconozca Compute Engine.
- [ ] PGlite pesa unos 16 MB sin comprimir y se descarga al empezar el reto. No se midió en teléfonos físicos.

## Primera parada de ciberseguridad: «La sesión abierta» (24-dic-2026, publicada en Vercel: commit `985a2e6`, `dpl_5YFdnvSYGrM6hD2FqwdnkAcCv7Zn`)

- [x] Sigue la historia del café: alguien usó tu sesión a las 02:16. En casa aparecen cinco puertas, una por sesión abierta. Se miran tres, se busca al intruso con SQL, se cambia la contraseña (y se ve que la puerta sigue abierta), se cierra la puerta caminando hasta ella, se rechaza un mensaje que pide el código y se listan las sesiones viejas. Datos y pasos en `src/security/session.ts`.
- [x] Se juega a solas o con la pareja conectada; el último SQL cambia según el rol. Equivocarse no castiga: se ve la consecuencia y se vuelve a intentar.
- [x] Reutiliza PGlite aislado y de solo lectura, y la bitácora automática privada. No concede monedas, dominio ni cambia la campaña.
- [x] Viajar del café a casa desde «Tu ruta» ya cambia la escena; antes se quedaba en el café. La guía de controles se oculta durante las misiones.
- [ ] Límites: cada quien va a su ritmo, las decisiones no se sincronizan con la pareja; el avance queda en ese navegador; vista móvil solo emulada. Falta que las dos personas la jueguen.

## Ronda de puertas: reto para dos (24-dic-2026, publicado: commit `bf62946`, Cloud Run `null-city-00011-wov`, Vercel `dpl_5p9XhnUMKKEv3yV3TeEvPwrvZCp5`)

- [x] Una persona ve la pista (un `WHERE` real) y la otra las etiquetas de las puertas; solo hablando saben cuál cerrar. Se turnan tres rondas y en la final cada quien tiene la pista de la otra. «Dímelo en palabras» traduce la pista. Reglas en `src/security/duo.ts`; las pistas se comprueban contra SQL real.
- [x] Se abre desde «Misión»; a la pareja le llega una invitación que puede rechazar. A solas, Bit dicta la pista. Sin cronómetro, puntaje, monedas ni dominio.
- [x] Sincronizada: acción `duo-state` del WebSocket, validada y acotada en Go; se repite cada dos segundos y gana el estado más avanzado, así un mensaje perdido se corrige solo. Requiere desplegar el backend **antes** que el frontend.
- [x] E2E con dos navegadores y a solas, más vistas de teléfono emuladas.
- [ ] El juego no tiene chat ni voz: para jugar en pareja hay que estar juntos o en llamada. Falta que las dos personas digan si les divierte.

## Rendimiento en PC y métricas discretas (24-dic-2026, publicado: commit `b5e01c2`, Vercel `dpl_Fn9xtMyEKLBG44faveBCAMqBqsKA`)

- [x] La calle ya no se dibuja mientras se está en casa: duerme su ciclo y conserva la conexión. Antes corrían dos juegos por cuadro. En el equipo de desarrollo, con GPU por software y sin tope de monitor: de 115 y 91 FPS a 167 y 137 en dos corridas; de 11 a 5 dibujos por cuadro.
- [x] Sin desenfoque permanente sobre el juego, atributos del DOM solo cuando cambian y WebGL con `high-performance`. «Automática» usa calidad alta con 8 núcleos o más.
- [x] Métricas apagadas por defecto: Ajustes o F3. Una línea en la orilla inferior, escrita directo en el DOM dos veces por segundo. El 1% low usa la hora real de cada cuadro; antes usaba el delta suavizado de Phaser.
- [x] Velocidad al caminar medida a 30, 60, 144 y sin tope: 118–121 px/s.
- [ ] Falta medir en la PC y el monitor reales; la GPU de estas pruebas es por software.

## Continuar donde se quedó y bloque negro (24-dic-2026, publicado: commit `a0c5c85`, Vercel `dpl_Ga4mU5sMrtfCG8AYaCXJZZ9yiev1`)

- [x] «Continuar» vuelve al último lugar (casa, calle, café, azotea o balcón) y retoma la misión; antes siempre llevaba a casa. Se guarda en ese navegador. Una partida nueva o unirse empieza en casa. Dentro del lugar se aparece en la entrada, no en el punto exacto.
- [x] Bloque negro sobre la bitácora larga: Chromium recorta mal WebGL junto a un panel opaco con desplazamiento. Esos paneles usan fondo al 99.6%. Reproducido y cubierto con una prueba de píxeles en WebGL.

## Segunda parada: «La puerta de al lado», y guardar y salir (24-dic-2026, publicado: commit `d142a2f`, Cloud Run `null-city-00013-som`, Vercel `dpl_4AZe798FzAMCccg13fqjTSKP6kJw`)

- [x] Control de acceso (A01:2025). En casa se proyectan cinco casas de la calle: con tu cuenta abres las ajenas y quedan en rojo. Se elige la regla, se escribe con `AND` (el número y de quién es), se prueba en el piso que la ajena no abre y la propia sí, se deja el permiso mínimo y se rastrea quién lo cambió a las 02:11. Datos en `src/security/neighbor.ts`.
- [x] Las dos paradas comparten motor. «Tu ruta» marca las terminadas y permite repetirlas. Las respuestas se comprueban con otras calles: revisar una sola condición no pasa. No concede dominio ni monedas.
- [x] Pausa: «Guardar y salir». Defecto corregido: un corte de red o de la base al dar «Continuar» borraba la sesión del navegador y además intentaba crear otra cuenta. El backend ahora distingue base caída (503) de sesión vencida (401).
- [x] Unitarias, Go `-race` con base desechable y E2E locales, incluidas las de invitación con dos y tres sesiones.
- [ ] Límites: las decisiones no se sincronizan con la pareja; el avance de historia queda en ese navegador, no viaja con la cuenta; la sesión dura 30 días y después se necesita el código de recuperación. Falta que las dos personas la jueguen.

## Avance en la cuenta y recargar sin salir (24-dic-2026, publicado: commit `e7fc59d`, Cloud Run `null-city-00015-wur`, Vercel `dpl_B179pFTBHnthgsEBorvSnrrpfCNy`)

- [x] Recargar vuelve directo al juego, al mismo lugar y misión. El menú sale al abrir una pestaña nueva o tras «Guardar y salir».
- [x] Historia, lugar y misiones (terminadas y a medias) se guardan en la cuenta. Migración 011, `/api/save`, `src/story/cloudSave.ts`. El avance que ya existe en un navegador se sube solo la primera vez.
- [x] Sin conexión se sigue jugando y se sube después. Si dos equipos avanzaron por separado, se combina; una versión vieja no pisa la nueva (409).
- [x] Unitarias, Go `-race` con base desechable y E2E: recuperar la cuenta en otro navegador continúa la misma misión.
- [ ] Falta probarlo en línea con cuentas reales. Para entrar desde otro equipo aún hacen falta el código de recuperación y el enlace de la sala. No viajan los intentos de práctica ni los apuntes del panel del reto (sí están en la Bitácora).

## La historia completa: cuatro paradas más y el final (26-dic-2026, publicado: commit `9c0f6c2`, Vercel `dpl_5hZtLVkiq2KVF7bNQckmb1yLVqwz`)

- [x] «La pregunta con trampa» (OR, inyección y consulta parametrizada), «La llave bajo el tapete» (IN, claves de fábrica y secretos), «El mensaje a la vista» (LIKE, https y hash) y «Las huellas de las 02:17» (DESC, LIMIT, alertas y respuesta a incidentes).
- [x] La inyección se hace dentro de un formulario simulado, sobre la base de práctica del navegador, que solo permite leer. No toca el servidor.
- [x] Final con Eco, pantalla de cierre, nombre de la calle en la ciudad y «Ver el final otra vez» en «Tu ruta». Sale una sola vez, al terminar las seis paradas, y viaja con el guardado de la cuenta.
- [x] Unitarias con las respuestas ejecutadas en varios conjuntos de datos, y E2E `final-quests.spec.ts` de principio a fin.
- [ ] Falta que las dos personas la jueguen: las pruebas demuestran que se puede terminar, no que divierta ni que enseñe. Sin arte propio para Eco.
- [x] Laboratorio, Inglés, Tareas y «Solo estudiar» quedan juntos en «Extras» (escritorio y Pausa). En el menú de título, «Extras» reemplaza a «Productividad». No se borró ninguna.

## Mapa, inventario y dos misiones distintas (28-dic-2026, publicado: commit `8fc98d0`, Cloud Run `null-city-00017-dub`, Vercel `dpl_BWQWLWEF7ehG39VU63tUxbqVPmAs`)

Motivo: «siento que todavía le falta». Las seis misiones se jugaban igual (casa, cinco puertas, cinco pasos), el mundo casi no participaba y al terminar no se abría nada.

- [x] Inventario: monedas, objetos del hogar para comprar y poner, y un recuerdo por misión. Antes leía una tabla en la que nada escribía, así que siempre salía vacío.
- [x] Mapa con el dibujo real de los cinco lugares, los puntos donde se interactúa, tu posición y el objetivo. Antes, dentro de casa, tu posición se pintaba sobre el plano de la calle.
- [x] Monedas: los tres objetos cuestan 10, 4 y 6, las 20 que gana cada persona. Una prueba Go impide que el catálogo cueste más. Cambia el servidor: requiere desplegar Cloud Run.
- [x] «El mensaje a la vista» ocurre en la azotea: se leen los mensajes de drones y se descifra uno girando una rueda. «Las huellas de las 02:17» ocurre en la calle: se escribe en la terminal y se caminan las pisadas en orden, sin flecha hasta el primer error.
- [x] En pareja, lo que resuelve una persona en la misma parte le sirve a la otra después de comprobarlo. La pregunta propia no se comparte. No requirió cambios en el servidor.
- [x] Final: Eco tiene dibujo y aparece en la calle, epílogo en el balcón, ventanas encendidas y letrero «Calle del Eco». Se abre «Avisos de Eco».
- [x] Música por lugar, lluvia y efectos, hechos por código. Inglés pasa de tres a seis conversaciones. El laboratorio aclara que no ejecuta Java.
- [x] Pruebas automáticas en `.github/workflows/ci.yml`, sin secretos ni despliegue.
- [ ] Falta que las dos personas lo jueguen y digan si divierte. A solas no se ganan monedas. Las cuatro misiones de casa conservan la fórmula anterior. Nadie ha escuchado la música con atención.

## La ciudad entera: 120 niveles jugables (28-dic-2026, publicado: commit `8fc98d0`, misma entrega)

- [x] 20 distritos, 120 niveles y 241 retos, contados por Nova, Bit, Tía Pixel y Eco. Se abre desde «Misión» y desde el escritorio, en cualquier momento después del capítulo 1.
- [x] Cada caso que pasa enciende una ventana; cada nivel, un piso; cada distrito, su edificio. Con las 120 luces, amanece.
- [x] Java y JavaScript en un intérprete propio dentro del navegador, compatible con la CSP de producción (sin `eval`). SQL en PGlite de solo lectura, comprobado con varios datos. HTML y CSS dibujados y medidos de verdad.
- [x] Playwright jugó los 120 niveles por la interfaz con las cabeceras de `vercel.json`, y comprobó errores, pistas, guardado en la cuenta y teléfono emulado.
- [ ] Nadie ha jugado los niveles todavía: las pruebas dicen que se pueden terminar, no que enseñen o diviertan. No hay versión en pareja de los distritos. Spring, JPA, Angular, Docker y CI no se ejecutan. El catálogo sigue `designed`.

## React del otro lado del río, y pantallas de todos los tamaños (28-dic-2026, publicado: commit `8b13816`, Vercel `dpl_5LNiAm6AjhdrPazVaYqLgAw7MPiX`)

- [x] Los 12 niveles opcionales de React: 25 retos. El componente se dibuja mientras se escribe, se puede tocar, y los relojes corren.
- [x] Teléfono de pie: se lee, se escribe y las luces quedan debajo del editor; antes el editor quedaba tapado. Teléfono acostado: dos columnas. Pantalla grande: crece el contenido. Teclas de símbolos en pantallas táctiles.
- [x] En el mundo, la guía ya no queda debajo del control táctil ni el aviso de girar tapa los botones.
- [x] Playwright juega los 12 por la interfaz y revisa seis tamaños de pantalla.
- [ ] Falta en teléfonos físicos y que alguien los juegue.

## Ocho escenas para los distritos 1 a 8 (29-dic-2026, publicado: commit `4b14e83`, Vercel `dpl_3qszMHqrmieegPRydWU94MYLqDJL`)

- [x] Terminal que arranca, cruce con autos, mercado, antenas, taller de robots, biblioteca, letreros de neón y metro. Cada caso es un objeto: si acierta, funciona; si no, el auto se detiene, el robot queda en piezas o el tren se para a medio túnel.
- [x] El editor recoloca el cursor en el mismo dibujo que el texto; antes, un cambio inmediato después de `{`, Tab o Enter podía caer en otro lugar.
- [ ] Los distritos 9 a 20 conservan el edificio de ventanas. Falta que las dos personas digan si engancha.

## Los retos, comparados con los lenguajes de verdad (29-dic-2026, publicado: commit `cfb36f3`, Vercel `dpl_BJ3qpDFEGDhjHV2uLMmgcQNkm2qA`)

- [x] Las 78 respuestas de Java se compilaron con `javac` 21: mismos resultados en los 241 casos. Las de JavaScript, con Node 24. El primer dibujo de los 18 retos de React, con React 19.
- [x] Se probaron formas distintas de resolver bien. Diez de Java y varias de JavaScript no se entendían (`&`, `>>`, `compute`, iteradores, `break` con etiqueta, varargs, expresiones regulares, campos privados…); ya funcionan.
- [x] 145 casos quedan como prueba permanente, con lo que contestaron `javac` y Node (`interp/real-results.json`).
- [ ] Sigue siendo un intérprete parcial. Los retos de completar código de Spring, Angular, Docker y CI no se ejecutaron contra esas herramientas.
