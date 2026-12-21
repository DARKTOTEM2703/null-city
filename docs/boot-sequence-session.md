# Sesión alfa: 30 minutos para dos personas principiantes

Esta sesión recorre el prólogo jugable de Boot Sequence sin requerir experiencia previa ni evaluador Java habilitado. No es una prueba de aprobación. El tiempo es una guía; si una conversación o exploración se alarga, pueden pausar o dejar el resto para otro día.

| Minutos | Escena | Qué hacer y cómo cooperar |
| --- | --- | --- |
| 0–3 | Apartamento, 02:17 | Elijan protagonista y lean la introducción. Cada quien comparte una pregunta sobre el apagón. El código de invitación se puede copiar desde el hogar. |
| 3–7 | Calle y Nova | Salgan a la calle, acérquense a Nova y pulsen E. Lean ambas ramas de conversación; una persona elige pregunta y la otra cuenta qué pista le llamó la atención. |
| 7–11 | Terminal y misterio | Inspeccionen la terminal. Distingan qué dato aparece en el registro y qué todavía es una sospecha. No necesitan adivinar quién causó el apagón. |
| 11–18 | Robot cooperativo | La persona navegadora ve el mapa y describe la ruta con sus palabras. La persona operadora arma las instrucciones R/F/L. Revisen antes de probar; luego intercambien roles y comparen cómo cambia la tarea. |
| 18–23 | Java 01 | Abran la computadora y recorran la bienvenida de cuatro pasos. Antes de revelar cada ejemplo, predigan qué creen que hará `main` y por qué se necesitan llaves, paréntesis y punto y coma. |
| 23–26 | Turnos individuales | Cada quien escribe por su cuenta `public class Main` y un `System.out.println` para mostrar “Relé listo”. Quien revisa solo hace preguntas. No copien el borrador de su pareja. |
| 26–28 | Relé y recuerdo | Ambas personas aportan su turno narrativo. El servidor concede 20 monedas a cada participante como recompensa social, no como nota. Compren la lámpara cian y comprueben que el hogar compartido se actualice. |
| 28–30 | Café Lúmen | Vayan al café, hablen con Tía Pixel y descansen. Cada persona responde una pregunta, algo que le resultó claro y algo que quiere probar después. La conversación romántica es opcional. |

## Acuerdos de facilitación

- No hay cronómetro obligatorio, puntos por velocidad ni castigo por olvidar.
- Dejen el teclado en manos de quien está practicando; la pareja puede preguntar o describir lo que observa.
- Si una persona se atasca, pregunten “¿qué esperabas que pasara?” antes de abrir una pista.
- El modo autónomo oculta la explicación, ejemplo, código de corrección y pistas visibles. Sigue mostrando el enunciado y el editor. No compila y no registra dominio.
- El simulador del robot valida únicamente una ruta visual sencilla. No acredita Java, lógica dominada ni progreso académico.
- La acción “terminé mi turno” permite seguir la historia, pero es auto declaración; no equivale a una prueba individual real.
- Pueden salir y volver cuando quieran. No hay racha, cronómetro ni actividad afectiva obligatoria.

## Preguntas de devolución para las dos personas

Al terminar, respondan por separado antes de comparar:

1. ¿En qué momento se sintieron más dentro del mundo? ¿En cuál se sintieron más confundidos?
2. ¿El intercambio entre mapa y robot les hizo hablar entre ustedes? ¿Ambos pudieron aportar sin que una persona resolviera todo?
3. ¿Qué símbolo o palabra Java recuerdan sin volver a abrir la lección? ¿Qué quisieran que se explicara de otra manera?
4. ¿El ritmo les dio curiosidad o presión? ¿Qué escena quitarían, acortarían o alargarían?
5. De 1 a 5, ¿cuánto les gustaría volver a jugar? ¿Qué tendría que cambiar para subir un punto?

No interpretar una sesión automatizada como evidencia de diversión, claridad pedagógica o retención. Las respuestas de ambos jugadores deben guiar la siguiente iteración.

## Registro manual de validación (sin guardar datos en el juego)

Usen una copia de esta lista por persona. No hace falta grabar la sesión ni recopilar información sensible; anoten solo observaciones acordadas por quienes juegan. No convertir las respuestas en una nota o recompensa.

**Antes:** preguntar qué esperan encontrar y qué les preocupa de programar. Confirmar que pueden pausar o terminar cuando quieran.

**Durante:** anotar de forma breve quién tuvo el teclado en cada reto; si ambos comunicaron una decisión; dónde pidieron ayuda o repitieron; y cualquier instrucción que interpretaron de forma distinta. No explicar una solución antes de observar su primer intento.

**Al terminar, cada quien responde en privado:**

- ¿Puedo explicar con mis palabras que una secuencia es una lista ordenada de acciones?
- Sin ver el mapa ni el código de mi pareja, ¿puedo proponer una secuencia distinta para un objetivo sencillo y anticipar qué hará el robot?
- ¿Qué parte del circuito o robot me gustaría volver a probar?
- ¿Qué me confundió o me hizo sentir presión?
- En una escala del 1 al 5, ¿quiero volver a jugar? ¿Qué cambiaría mi respuesta?

**Criterio para decidir el siguiente paso:** ambos deben haber tenido oportunidad real de operar y revisar; cada uno debe poder describir una idea de secuencia y ensayar una variante sin copiar la solución de su pareja; ambos deben indicar que desean continuar o proponer cambios concretos que lo harían atractivo. Si una condición falla, ajustar la experiencia y volver a probarla antes de diseñar sistemas de aprendizaje permanente. Una sesión prueba impresiones iniciales, no retención a largo plazo ni dominio; para eso harán falta observaciones posteriores sin presión de fecha.

No publicar nombres, respuestas privadas ni citas sin permiso explícito. Si no quieren responder o continuar, respetar la decisión y no insistir.

## Estado técnico

La narración y los pasos del rompecabezas son estado de la sesión del cliente; al recargar, el prólogo puede comenzar de nuevo. La identidad, salas, personalización y recompensas usan los endpoints autenticados existentes de PostgreSQL. El WebSocket de la ciudad permanece conectado mientras la calle queda fuera de vista en el apartamento, para que movimientos y acciones compartidas sigan llegando.

El editor conserva borradores individuales en el navegador. Java real para estudiantes, validación académica y dominio de conceptos siguen desactivados hasta completar SandboxAcceptance hostil en un guest desechable. No se inventan resultados de compilación, evaluaciones ni aprobaciones.

## Recorrido jugable actual: circuito y robot

- En la calle, Nova envía un diagnóstico de tres líneas: roja activa, azul aislada y puente ámbar activo.
- La persona de diagnóstico mantiene la nota en su pantalla; la operadora manipula los interruptores, envía una lectura y explica por qué la puso así.
- Su pareja revisa o pide un nuevo intento. Al confirmar, el relé pulsa y ambos pasan a dirigir el robot con secuencias R/F/L, también con mapa y operación separados.
- El rompecabezas solo cambia la escena narrativa. No compila Java ni registra una aprobación. Después pueden abrir Java 01 y continuar con su práctica individual; la recreación en el café sigue siendo opcional.

El guion de 30 minutos es una propuesta para una primera sesión, no evidencia de una sesión humana realizada. La automatización local cubre el generador y el robot con dos navegadores; la claridad y diversión aún necesitan feedback separado de ambos jugadores.
