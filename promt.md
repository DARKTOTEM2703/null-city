Actúa como director artístico especializado en videojuegos RPG 2D y desarrollador Phaser.

Los protagonistas de NULL//CITY ya cuentan con un diseño visible, pero los entornos no tienen la calidad artística esperada.

Prioriza una renovación visual profunda de los escenarios sin reconstruir el videojuego ni cambiar su arquitectura.

### Objetivo artístico

Crear escenarios originales de pixel art cyberpunk, gótico y cozy, con perspectiva top-down y profundidad visual.

No utilizar rectángulos, bloques planos, cuadrículas de depuración o figuras geométricas como arte definitivo.

### Arquitectura de escenarios

- Conservar Phaser, React y TypeScript.
- Utilizar tilemaps y tilesets coherentes.
- Incorporar mapas editables mediante Tiled cuando resulte conveniente.
- Usar capas de suelo, paredes, mobiliario, decoración, colisiones, iluminación y elementos superiores.
- Implementar ordenamiento de profundidad por coordenada Y.
- Mantener pixel art nítido sin interpolación borrosa.
- Incorporar zonas de interacción y transiciones.
- Evitar mezclar perspectivas y escalas incompatibles.

### Recursos gráficos

Crear recursos originales o incorporar recursos con licencias verificadas y compatibles.

Incluir:

- Suelos, paredes y fachadas.
- Ventanas detalladas.
- Puertas.
- Mobiliario.
- Plantas.
- Computadoras.
- Camas y sofás.
- Electrodomésticos.
- Señales holográficas.
- Tuberías y cables.
- Máquinas.
- Farolas.
- Elementos urbanos.
- Decoración gótica y futurista.

No depender de generación artística mediante APIs de pago durante las partidas.

### Ambientes

Renovar primero:

1. Apartamento compartido.
2. Calles de Boot Sequence.
3. Zona de Nova.
4. Terminales educativas.
5. Cafetería.
6. Azotea romántica.

El apartamento debe transmitir que pertenece a una pareja real, con dos estaciones de programación, fotografías, decoración personal y espacios acogedores.

### Atmósfera

Incorporar:

- Iluminación nocturna.
- Neones morados, azules y magenta.
- Luces cálidas en interiores.
- Sombras de contacto.
- Lluvia y reflejos.
- Pantallas animadas.
- Partículas ambientales discretas.
- Sonido ambiental.
- Movimiento visual de elementos del escenario.

Optimizar el rendimiento y ofrecer opciones para reducir efectos gráficos.

### Criterios de calidad

El resultado debe parecer un RPG independiente cuidado artísticamente, no un prototipo técnico.

Los personajes y el entorno deben compartir una dirección artística coherente.

Conservar multijugador, colisiones, persistencia, interacciones, decoración y mecánicas existentes.

Inspeccionar capturas reales de cada escenario antes de darlo por terminado. Comparar visualmente el antes y el después.

Ejecutar build y pruebas E2E para comprobar que la renovación gráfica no rompe las funcionalidades.

No modificar Neon production, desplegar ni contratar infraestructura.

Implementar primero el apartamento completo y una calle de Boot Sequence. No generar los otros 19 distritos hasta aprobar la calidad visual de estos escenarios.


# NULL//CITY — Implementación integral y cierre de funcionalidades

Lee la directiva maestra de NULL//CITY, AGENTS.md, ROADMAP.md, README.md y la documentación existente.

Conserva todo lo implementado y probado. No reconstruyas sistemas funcionales sin justificación.

## 1. Sistemas del videojuego

Completar progresivamente:

- Menú principal animado.
- Introducción cinematográfica.
- Creación y personalización de protagonistas.
- Multijugador privado para dos personas.
- Reconexión y recuperación segura de cuentas.
- Modo individual cuando la pareja no esté conectada.
- Movimiento, colisiones e interacciones.
- Animaciones originales.
- Inventario y economía virtual.
- Tiendas y guardarropa.
- Mapa general de la ciudad.
- Viaje rápido entre distritos desbloqueados.
- Diario de misiones.
- Logros y recompensas.
- Guardado automático.
- Configuración de controles, gráficos, sonido e idioma.

## 2. Vida en pareja

Los protagonistas son una pareja sentimental adulta, con igualdad narrativa y educativa.

Implementar:

- Apartamento compartido personalizable.
- Cocina, habitación, sala y estaciones de programación.
- Mascota robótica.
- Muebles y decoración.
- Cafeterías.
- Azoteas.
- Parques futuristas.
- Paseos nocturnos.
- Abrazos, baile y tomarse de la mano.
- Actividades cooperativas.
- Álbum de recuerdos.
- Modo fotografía.
- Escenas narrativas románticas opcionales.
- Celebraciones por objetivos compartidos.

No imponer actividades románticas como requisitos académicos ni penalizar el descanso.

## 3. Narrativa y dirección artística

- Pixel art original y detallado.
- Spritesheets coherentes.
- Protagonista masculino gótico de cabello largo.
- Protagonista femenina alternativa cyberpunk.
- Retratos y expresiones.
- NPC con personalidad.
- Diálogos ramificados.
- Historia principal sobre Nova, NEXUS y el apagón.
- Secretos y acontecimientos narrativos.
- Cinemáticas.
- Iluminación y reflejos.
- Lluvia ambiental.
- Música original o con licencia compatible.
- Efectos sonoros.
- Transiciones entre zonas.

Cada distrito debe tener una identidad visual diferenciada.

## 4. Academia integrada en el mundo

Crear sistemas educativos reutilizables:

- Editor de código manual.
- Consola de resultados.
- Explorador de archivos.
- Laboratorios con múltiples archivos.
- Compilación y ejecución real cuando sea segura.
- Pruebas públicas y ocultas.
- Diagnósticos explicados en español.
- Pistas progresivas.
- Enciclopedia técnica consultable.
- Diario personal de apuntes.
- Historial de errores.
- Historial de intentos.
- Comparación de soluciones.
- Exportación de proyectos.
- Ejercicios de transferencia.
- Repaso espaciado.
- Evaluación individual.
- Dificultad personalizada.

No depender de servicios generativos de IA.

## 5. Arena de programación

Crear un espacio denominado Code Arena, inspirado en el funcionamiento educativo de las plataformas de retos de programación, con identidad visual original.

Reutilizar los conceptos y ejercicios de los niveles existentes sin ampliar la campaña principal.

Incluir:

- Retos Java.
- Algoritmos.
- Estructuras de datos.
- Consultas SQL.
- Depuración.
- Lectura de código.
- Complejidad Big O.
- Diseño de pruebas.
- Casos límite.
- Retos cooperativos.
- Retos individuales.

Registrar resultados, tiempo orientativo, intentos y competencias practicadas.

No confundir velocidad con dominio.

## 6. Taller de ingeniería empresarial

Permitir construir aplicaciones ficticias completas de manera incremental.

Incluir prácticas de:

- Java 21.
- Spring Boot.
- Angular.
- PostgreSQL.
- Flyway.
- Git.
- Docker.
- JUnit.
- Mockito.
- Testcontainers.
- APIs REST.
- Seguridad.
- Multitenancy.
- Idempotencia.
- Multimoneda.
- Concurrencia.
- Arquitectura.
- Integraciones.
- Observabilidad.
- CI/CD.

Crear un proyecto empresarial acumulativo de préstamos, cobranza, pagos, conciliación y reportes utilizando exclusivamente datos ficticios.

Permitir guardar y exportar los proyectos con código, documentación y pruebas.

No utilizar activos privados de la empresa.

## 7. Centro de preparación laboral

Crear un espacio dentro de la ciudad que simule experiencias profesionales.

Implementar:

- Entrevistas técnicas.
- Preguntas Java.
- Retos SQL.
- Entrevistas Full Stack.
- System design.
- Code reviews.
- Resolución de incidentes.
- Simulación de daily meetings.
- Exposición de proyectos.
- Defensa técnica de decisiones.
- Fichas STAR.
- Preparación de portafolio.

Enseñar también a supervisar agentes de programación, revisar diffs, comprobar resultados y detectar errores en código generado.

No inventar experiencia laboral, métricas ni certificaciones.

## 8. Inglés completo

Desarrollar una progresión independiente desde A1 hasta B2.

Incluir:

- Inglés cotidiano.
- Inglés técnico.
- Conversaciones románticas y sociales.
- Cafeterías y tiendas.
- Gramática contextual.
- Comprensión lectora.
- Documentación técnica.
- Vocabulario de programación.
- Mensajes de error.
- Comunicación empresarial.
- Pull requests.
- Entrevistas.
- Presentaciones técnicas.

Permitir traducciones bajo demanda y ejercicios de recuperación activa.

Si se incorpora audio, utilizar recursos preparados o síntesis compatible sin dependencia obligatoria de servicios facturables.

## 9. Progresión y dominio

Mantener separados:

- Nivel narrativo.
- Progreso de campaña.
- Experiencia individual.
- Competencias técnicas.
- Inglés.
- Repasos pendientes.
- Evidencias profesionales.

El progreso cooperativo no debe aprobar automáticamente las competencias de ambos jugadores.

Implementar variantes de ejercicios para demostrar comprensión y evitar memorizar respuestas.

Los rangos internos del juego no equivalen automáticamente a seniority profesional.

## 10. Seguridad y persistencia

Conservar la arquitectura React, Phaser, TypeScript, Go y PostgreSQL.

Mantener:

- Autenticación.
- Autorización.
- Sesiones revocables.
- Invitaciones privadas.
- Aislamiento entre usuarios.
- Validación del servidor.
- Protección WebSocket.
- Rate limiting.
- Migraciones versionadas.
- Persistencia de progreso.
- Recuperación de datos.
- Manejo seguro de secretos.

Completar la recuperación de cuentas y la continuidad entre dispositivos.

No ejecutar código arbitrario hasta comprobar el aislamiento del evaluador.

No relajar AppArmor globalmente, utilizar contenedores privilegiados ni ejecutar el evaluador como root.

Probar límites de CPU, RAM, procesos, disco, tiempo, salida y concurrencia por ejecución.

Reservar las pruebas hostiles para un entorno dedicado y descartable autorizado.

Aplicar las mismas garantías de seguridad a futuros laboratorios Spring Boot, Angular y ejecución de otros lenguajes.

## 11. Costos y rendimiento

El juego debe diseñarse inicialmente para dos personas.

Priorizar:

- Infraestructura mínima.
- Cero dependencia de APIs generativas.
- Uso eficiente de WebSockets.
- Persistencia de eventos relevantes.
- Recursos gráficos comprimidos.
- Carga diferida de zonas.
- Límites de concurrencia.
- Consumo reducido de memoria.
- Pruebas locales reproducibles.

Preparar una estimación real de hosting, base de datos y evaluadores antes de desplegar.

No crear servicios facturables sin autorización.

## 12. Hoja de ruta de entregas

Hito A: corregir el runner Java y completar pruebas confiables.

Hito B: consolidar personajes, historia, sprites, animaciones y NPC.

Hito C: pulir el apartamento y las actividades cozy.

Hito D: completar Boot Sequence con sus seis niveles existentes y evaluación real cuando sea segura.

Hito E: verificar aprendizaje, diversión, rendimiento y cooperación.

Hito F: preparar una alfa privada con acceso seguro, únicamente después de autorización.

Hito G: completar progresivamente los distritos restantes.

Hito H: integrar el taller empresarial, arena de programación y preparación laboral.

Hito I: auditar seguridad, accesibilidad, persistencia, contenido y rendimiento.

No ampliar el alcance de 20 distritos, 120 niveles principales y 12 niveles opcionales de React. Las actividades adicionales son sistemas reutilizables, no nuevos niveles de campaña.

## 13. Verificación obligatoria

Ejecutar las pruebas correspondientes a cada cambio:

- pnpm build
- pnpm content:check
- pnpm test:java-evaluator
- pnpm test:e2e
- go test -race ./...

Usar PostgreSQL local desechable.

Verificar mediante dos contextos reales de navegador:

- Entrada a sala.
- Movimiento.
- Interacciones.
- Personalización.
- Cooperación.
- Reconexión.
- Persistencia.
- Aislamiento de usuarios.
- Progreso independiente.

Inspeccionar capturas reales del juego para detectar problemas visuales.

No considerar que pasar tests demuestra automáticamente diversión o aprendizaje. Realizar sesiones de prueba humana.

## 14. Orden inmediata

Inspecciona el estado del repositorio y genera una matriz de funcionalidades con los estados:

- Diseñado.
- Implementado.
- Probado.
- Bloqueado.
- Pendiente.
- Validado pedagógicamente.

Organiza el trabajo por dependencias y prioridades.

Ejecuta la siguiente tarea funcional prioritaria en lugar de limitarte a redactar documentación.

Si una fase está bloqueada por seguridad, continúa con las tareas artísticas, narrativas y funcionales que no dependan de ella.

No reconstruyas funcionalidades existentes ni repitas investigaciones resueltas.

No conectes Neon production ni realices migraciones remotas o despliegues sin autorización.

Actualiza la documentación con evidencias verificables y comunica los bloqueos reales.

Rediseña integralmente la presentación visual de NULL//CITY para que se sienta como un videojuego indie cyberpunk 2D de calidad, no como un dashboard web.

- Conserva los personajes existentes y su identidad visual.
- Sustituye los escenarios geométricos por assets originales de pixel art detallado, coherentes con la perspectiva y escala de los personajes.
- Diseña el hogar compartido, el café, la azotea, la ciudad y los laboratorios con una dirección artística consistente.
- Implementa iluminación ambiental, sombras, animaciones, profundidad y efectos climáticos.
- Integra las interacciones directamente en el mundo mediante proximidad a objetos y personajes.
- Reduce los paneles externos y transforma la interfaz en un HUD de videojuego.
- Conserva la lógica multijugador, persistencia, economía, misiones y sistema educativo existentes.
- No utilices IA generativa durante la ejecución del juego.
- No consideres terminado un escenario compuesto únicamente por rectángulos, iconos o geometría básica.
- Verifica visualmente cada escenario mediante capturas antes de darlo por terminado.

Prioriza primero un hogar compartido completamente acabado como referencia artística para los demás escenarios.