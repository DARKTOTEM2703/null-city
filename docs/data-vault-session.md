# Sesión de validación: Data Vault · misión 1 «Estantes vacíos»

**Para quién es:** quien facilita la sesión con las dos personas destinatarias. No es una evaluación; es una observación para decidir qué corregir antes de construir las otras cinco misiones.

**Duración estimada: 45 minutos** (Supuesto: no hay datos de tiempo reales; es una estimación. Si se alarga, pausen y continúen otro día. Anoten cuánto tardaron realmente: ese dato todavía no existe).

## Estado verificado (22-dic-2026)

| Pieza | Estado | Evidencia |
| --- | --- | --- |
| Sitio | https://null-city-tau.vercel.app | Vercel en 200; prueba remota `e2e/vercel-cloud-origin.spec.ts` 1/1 |
| Servidor | Cloud Run `null-city-00005-rey` al 100% | `/health` y `/health/db` en 200 |
| Base | Neon `nullcity-alpha` con migraciones 001–010 | `production` no se toca |
| Misión completa | Probada **solo en local** con 2 navegadores | `e2e/datavault-mission.spec.ts` |
| **Alta con códigos reales y partida remota** | **No probada** | Se guardaron los dos códigos para ustedes |

El único paso sin ensayo remoto es la primera alta con los códigos reales. Es el punto de mayor riesgo del día: planeen para él (ver «Alta de las dos personas»).

## Antes de la sesión (facilitador, 20 min)

| Verificar | Cómo | Nota |
| --- | --- | --- |
| Sitio y servidor vivos | Abrir https://null-city-tau.vercel.app en una ventana normal y otra de incógnito. | Cloud Run baja a 0 instancias: la **primera** carga del día puede tardar varios segundos. Ábranlo 5 min antes. |
| Ensayo sin gastar códigos | Correr el juego en local (README) con dos navegadores y hacer la misión completa. | Da un tiempo real de referencia y revela dudas antes de la sesión. |
| Códigos | Tener a mano los dos códigos de alta (uno por persona) y el enlace de invitación. | No los peguen en chats ni capturas. Si alguno falla, **no reintentar a ciegas**: puede quedar consumido. |
| Equipo | Laptop o PC con Chrome o Chromium para cada persona. | Edge funciona, pero el micrófono de NULL//VOICE falla seguido; no usen voz en esta sesión. Móvil físico no está validado. |
| Primera carga de la misión | Abrirla una vez (la que ensaye el facilitador) para calentar el sitio. | PGlite tarda unos segundos en arrancar en cada navegador nuevo; si pasa de ~10 s, anotarlo. |
| Hoja de registro | Una copia por persona (ver abajo). | No grabar audio ni video salvo que ambas lo acuerden. |
| Plan B | Tener el juego local listo en una laptop. | Si la nube falla, se juega igual sin perder la sesión. |

## Alta de las dos personas (10 min, antes del juego)

1. Persona A abre el sitio → **Nueva partida**, escribe su nombre, ingresa su código de alta y crea la partida.
2. **Anota el código de recuperación** que aparece (una sola vez; rota al usarse). Sin él no se puede entrar desde otro navegador.
3. Persona A pulsa **Invitar a mi pareja** y comparte el enlace (se abre ya con la invitación cargada).
4. Persona B abre el enlace → **Unirse**, escribe su nombre e ingresa **su** código de alta.
5. Confirmar que ambas ven «PAREJA EN LÍNEA».
6. Si el alta falla: no reintentar con el mismo código más de una vez; revisar el mensaje (el juego distingue «código de alta inválido» de «invitación o sala denegada»).

## Cómo llegar a la misión

Desde el capítulo 1 el juego las lleva solo: despiertan, hablan con Bit, salen a la calle, hablan con Nova y entran al Café Lúmen. **No les expliquen el camino**: si se pierden, es el hallazgo más importante de la sesión. Anoten en qué objetivo ocurrió.

## Si algo falla

| Síntoma | Qué hacer |
| --- | --- |
| La página tarda o muestra error al entrar | Esperar 30 s y recargar: Cloud Run arranca desde cero. |
| «Failed to fetch» al crear la partida | Recargar con Ctrl+F5 y reintentar una vez. Si persiste, pasar al plan B local. |
| La consulta dice que superó el límite de tiempo | Es el límite de seguridad (4 s). Revisar que no escriban consultas gigantes; reiniciar la misión no pierde nada. |
| Una persona se desconecta | Vuelve sola; si no, entrar con su código de recuperación. El avance de la misión queda en **su navegador**. |
| Una persona cambia de navegador | Su avance de misión empieza de cero (es local). Avisar y repetir el paso. |
| No se puede escribir en un campo | No debería pasar (corregido el 21-dic). Si ocurre, anotar el navegador exacto. |

## Acuerdos al empezar (3 min)

Léanlos en voz alta.

- Esto prueba el juego, no a ustedes. No hay nota ni puntos; lo que escriban queda como práctica «no evaluada».
- Pueden parar cuando quieran, sin dar explicación.
- Si se traban, está bien: eso es justo lo que necesito ver.
- Responderán las preguntas finales por separado y puedo no usar ninguna respuesta que no quieran compartir.

Pregunten antes de jugar, a cada quien: **¿qué esperan encontrar? ¿qué les preocupa de las bases de datos o de programar?**

## Guion de juego

| Min | Escena | Qué hacen | Qué observar (sin intervenir) |
| --- | --- | --- | --- |
| 0–3 | Café Lúmen | Van al café, hablan con Tía Pixel (`E` o botón) y abren «Ayudar con el inventario». | ¿Encuentran el botón sin ayuda? ¿Entienden el problema de Tía Pixel con sus palabras? |
| 3–8 | Almacén y plano | Abren las cajas, ven las tablas y la relación `product_id → id`. | ¿Dicen con sus palabras que una fila es una caja? ¿Notan las cajas con stock 0? ¿Qué creen que une `orders` con `products`? |
| 8–16 | `SELECT/FROM` y `WHERE` | Predicen, ejecutan las consultas guiadas y editan una columna. | ¿Predicen antes de ejecutar o van directo al botón? ¿Se equivocan en la predicción y qué hacen después? ¿Modifican las consultas guiadas por curiosidad? |
| 16–26 | Ronda 1 cooperativa | Una persona es analista y la otra escribe. Comparten requisitos y consulta, revisan juntas el resultado. | ¿Hablan entre ustedes o solo usan los botones? ¿El analista logra expresar los requisitos? ¿Quién tuvo el teclado? ¿Cómo reaccionan al primer error del analista? |
| 26–32 | Ronda 2 | Intercambian roles. | ¿Cambia cómo se hablan? ¿La persona que antes escribía ahora analiza mejor? |
| 32–38 | Variante individual | **Por separado**, sin hablar entre sí ni ayudarse. Cada quien con sus datos y su enunciado. | ¿Escriben desde cero? ¿Leen los mensajes de error? ¿Cuántos intentos hacen? ¿Qué parte del veredicto («otros datos A/B») entienden? |
| 38–40 | Consecuencia | Ven el café con luces encendidas y a Tía Pixel. | ¿Les importa el resultado en la historia o lo ignoran? |

## Reglas para intervenir

1. Primero pregunten **«¿qué esperabas que pasara?»**, luego esperen 30 segundos en silencio.
2. Después pregunten **«¿qué dice el mensaje?»** y lean juntos.
3. Solo después abran una pista del juego. Nunca dicten la consulta.
4. En la variante individual no se ayuda. Si abandonan, anótenlo y sigan.
5. Anoten cada intervención y por qué hizo falta: cada una es un hallazgo sobre el diseño.

## Qué se está probando

Son hipótesis del diseño; la sesión las confirma o las refuta.

| Hipótesis | Evidencia a favor | Si falla, cambiar |
| --- | --- | --- |
| La exploración de cajas hace entender «fila/columna». | Lo explican sin leer la pantalla. | Hacer la exploración más guiada o con una pregunta por caja. |
| Predecir antes de ejecutar ayuda. | Ven la diferencia entre lo que esperaban y lo que salió. | Hacer la predicción más corta o dar retroalimentación inmediata. |
| Los roles alternos generan conversación. | Hablan entre ellos al revisar. | Añadir una pregunta obligatoria al analista antes de enviar. |
| La variante individual mide comprensión propia. | Resuelven o fallan por razones distintas entre sí. | Revisar el enunciado o la dificultad. |
| Validar con varios datos se entiende. | Explican por qué falló con «otros datos». | Mensajes más concretos, con un ejemplo de fila que falla. |

## Hoja de registro (una por persona, a mano)

**Nombre o inicial:** ____  **Rol ronda 1:** ____  **Tuvo el teclado en:** ____

| Paso | Intentos | ¿Pidió ayuda? | ¿Qué dijo o preguntó? | Error repetido |
| --- | --- | --- | --- | --- |
| Almacén y plano | | | | |
| `SELECT/FROM` | | | | |
| `WHERE` | | | | |
| Ronda 1 | | | | |
| Ronda 2 | | | | |
| Variante individual | | | | |

Anotar también: tiempos reales por bloque y cualquier momento de frustración o de entusiasmo.

## Preguntas finales (por separado, antes de comparar)

1. ¿En qué momento se sintieron más dentro del juego? ¿Y más confundidas o confundidos?
2. Con tus palabras: ¿para qué sirve `FROM`? ¿Y `WHERE`?
3. **Sin ver la pantalla**, ¿cómo le pedirías a la base de datos «los productos con menos de 10 unidades»? (Puede ser en palabras o en SQL.)
4. ¿El trabajo con roles te hizo hablar con tu pareja? ¿Pudiste aportar sin que la otra persona resolviera todo?
5. La variante individual: ¿se sintió justa? ¿Qué te faltó?
6. ¿Qué mensaje del juego no entendiste?
7. ¿Qué parte quitarías, acortarías o alargarías?
8. De 1 a 5, ¿cuánto quieres jugar la siguiente misión? ¿Qué subiría tu respuesta un punto?

La pregunta 3 es la que más se acerca a medir comprensión; no es una nota.

## Criterio para decidir el siguiente paso

- **Continuar con las otras misiones** si ambas personas: (a) operaron y revisaron de verdad, (b) resolvieron o intentaron con sentido la variante individual sin copiar, y (c) quieren seguir o proponen cambios concretos.
- **Ajustar y repetir** si una condición falla. Corregir antes de agregar contenido.
- Una sesión muestra impresiones iniciales. **No mide retención ni dominio.** Para eso hace falta observar otra vez días después, sin presión de fecha. Si repiten, usar la pregunta 3 con una variante nueva.

## Después de la sesión (facilitador, 15 min)

1. Resumir los hallazgos por hipótesis de la tabla, con la evidencia anotada.
2. Listar cada intervención hecha y por qué: son los puntos del diseño que fallaron.
3. Separar **bloqueos** (no pudieron avanzar) de **fricciones** (avanzaron con molestia).
4. Registrar en `ROADMAP.md` solo lo observado, con el límite «dos personas, una sesión».

## Privacidad y respeto

No publiquen nombres, citas ni respuestas sin permiso expreso. No conviertan nada de esta sesión en una nota, recompensa o certificación. Si alguien no quiere responder o continuar, se respeta sin insistir.

## Estado técnico a tener en cuenta

El progreso de la misión y la práctica quedan en el navegador de cada persona; si cambian de navegador o limpian datos, empiezan de cero. La práctica de SQL corre en el navegador, aislada, y nada de lo que escriban se manda a un servidor. La cooperación solo comparte los requisitos, la consulta y el resultado entre ambas. Java sigue cerrado.
