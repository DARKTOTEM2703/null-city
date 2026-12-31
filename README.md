# NULL//CITY

Juego web para aprender SQL, ciberseguridad básica y programación, a solas o en pareja. Una ciudad perdió sus nombres; se recupera consultando sus datos, reparando fallas y escribiendo código que enciende sus edificios.

![La ciudad entera: 20 distritos, cada nivel enciende un piso](docs/img/ciudad.png)

## Qué se juega

| Parte | Contenido |
|---|---|
| Historia | Capítulo 1, seis misiones de ciberseguridad, final y epílogo |
| La ciudad entera | 20 distritos, 120 niveles y 272 retos de Java, SQL, web y oficio, con una escena animada por distrito |
| Del otro lado del río | 12 niveles opcionales de React, 25 retos |
| En pareja | Sala privada de dos, movimiento y acciones por WebSocket, apartamento compartido y retos cooperativos |
| Fallas reales | 7 lecciones opcionales sobre errores de producción (pregunta y ejercicio en Java, SQL o JavaScript); avance solo en el equipo |
| Además | Repaso espaciado, inglés A1–A2, bitácora y tablero de tareas; sin rachas ni castigos |

![Un reto de Java con su escena](docs/img/reto-java.png)

## El problema

Aprender a programar y asegurar sistemas suele quedarse en leer o ver videos. Aquí cada respuesta tiene una consecuencia visible en una ciudad, y se puede jugar en pareja.

**Estado:** alfa privada desplegada (crear cuenta exige invitación); en desarrollo; sin validación con estudiantes. Detalle por módulo en la [matriz de funciones](docs/FEATURE_MATRIX.md).

## Qué se evalúa de verdad y qué es ejercicio educativo

| Contenido | Cómo se comprueba | ¿Ejecuta la tecnología real? |
|---|---|---|
| SQL | PGlite (PostgreSQL en WebAssembly) en el navegador | Sí |
| Java de los niveles | Intérprete propio; `javac` en WebAssembly como segunda opinión | Parcial: el intérprete no es `javac` |
| JavaScript y React de los niveles | Intérprete y React pequeños, propios | No son Node ni la librería React |
| Spring, JPA, Angular, Docker, CI | Completar y elegir código | No se ejecutan |
| Práctica escrita de Boot Sequence | Sin calificar | No |
| Proyectos Java del laboratorio | Se descargan | El juego no los ejecuta |
| Evaluador Java 21 en servidor (`evaluator-java/`) | Ejemplos confiables en local | Desactivado y sin conectar al juego hasta probar su aislamiento |

Terminar un nivel es avance de juego, no certifica dominio.

## Cómo está hecho

```mermaid
flowchart LR
  subgraph Navegador
    UI[React + Phaser]
    INT[Intérprete propio de Java, JavaScript y React]
    WASM[javac en WebAssembly]
    PG[PGlite: SQL educativo]
  end
  UI -->|REST y WebSocket| GO[Servidor Go]
  GO --> DB[(PostgreSQL)]
```

- **El código de quien juega nunca se ejecuta en el servidor.** Corre en el navegador: un intérprete propio sin `eval`, con topes de pasos, salida y profundidad; `javac` en WebAssembly como segunda opinión para Java; PGlite para SQL.
- **Las respuestas esperadas se calculan** ejecutando una solución de referencia. Las pruebas comparan el intérprete con resultados de `javac` y Node.
- **Servidor autoritativo:** valida sesión, pertenencia a la sala, forma de cada mensaje, saldo y recompensas. Tokens guardados como hash, límites de peticiones, CSP y CORS por lista.
- **Avance en la cuenta** con número de versión: dos equipos que guardan a la vez no se pisan.

Tecnologías: TypeScript, React 19, Phaser 4, Vite, Go, PostgreSQL, Playwright, Vitest, Docker. Publicado como frontend en Vercel y backend en Cloud Run.

## Correrlo en local

Requisitos: Node.js 22.12+, pnpm, Go 1.27.5+ y Docker.

```sh
# Base de datos desechable
docker run --rm -d --name nullcity-local -e POSTGRES_USER=nullcity -e POSTGRES_PASSWORD=nullcity_local_only -e POSTGRES_DB=nullcity_test -p 127.0.0.1:55453:5432 postgres:16-alpine

# Servidor
cd server-go
export DATABASE_URL='postgres://nullcity:nullcity_local_only@127.0.0.1:55453/nullcity_test?sslmode=disable'
ALLOW_LOCAL_MIGRATIONS=YES MIGRATION_DATABASE_URL="$DATABASE_URL" go run . migrate
ADDR=127.0.0.1:8080 go run .

# Cliente, en otra terminal desde la raíz
pnpm install
pnpm dev
```

Abre `http://127.0.0.1:5173`. En local no se piden invitaciones. Para detener la base: `docker stop nullcity-local`.

La [versión publicada](https://null-city-tau.vercel.app) es una alfa privada: se puede ver la portada, pero crear cuenta exige invitación.

## Pruebas

```sh
pnpm format:check && pnpm content:check && pnpm build
pnpm test        # unitarias
pnpm test:e2e    # navegador; necesita el servidor local
cd server-go && TEST_DATABASE_URL="$DATABASE_URL" go test -race ./...   # solo con una base desechable
```

CI corre formato, contenido, build, unitarias y las pruebas del servidor. Las de navegador se corren en local.

Verificación del 30-dic-2026: formato, contenido y build correctos, 403/403 unitarias y `go test -race` con PostgreSQL 16 desechable. Las pruebas de navegador no se ejecutaron en esta revisión.

## Uso de IA y arte

El desarrollo se hizo en gran parte con agentes de IA: 70 de los 79 commits previos a esta documentación llevan marca de coautoría. Las comprobaciones de arriba (pruebas, referencias ejecutadas y comparación con `javac` y Node) son las que sostienen el resultado.

## English summary

A web game for one or two players to learn SQL, basic cybersecurity and programming. React + Phaser client, Go + PostgreSQL authoritative server over WebSockets; learner code runs only in the browser. Private alpha.

## Límites conocidos

- El Java de los niveles corre en un intérprete propio; `javac` en WebAssembly es una segunda opinión y se ha probado en Chromium de escritorio, no en teléfonos físicos.
- Spring, JPA, Angular, Docker y CI se practican completando código, sin ejecutarlo. React usa una implementación pequeña propia.
- Las pruebas automáticas cubren el comportamiento, no la diversión ni el aprendizaje: falta validarlo con personas. Terminar un nivel no certifica dominio.
- El servidor mantiene las salas en memoria: corre en una sola instancia.

Más detalle: [estado por módulo](docs/FEATURE_MATRIX.md), [hoja de ruta](ROADMAP.md) e [historial de entregas](docs/HISTORIAL.md).
