# Estado de NULL//CITY

Actualizado: 30 de diciembre de 2026. «Funciona» significa que hay una prueba que lo recorre, no que divierta ni que enseñe: eso solo lo dirán las dos personas que lo jueguen. El detalle de cada entrega está en [ROADMAP.md](../ROADMAP.md).

| Módulo | Estado | Qué hay hoy | Qué falta |
|---|---|---|---|
| Capítulo 1 y reto SQL del café | Funciona, publicado | Historia guiada, a solas o en pareja | Que lo jueguen las dos personas |
| Seis misiones de ciberseguridad | Funciona | Cuatro en casa con puertas, una en la azotea con drones y una rueda de letras, y una en la calle siguiendo pisadas | Las cuatro de casa siguen usando la misma forma de jugar |
| Final | Funciona | Eco en persona, epílogo en el balcón y la calle con nombre y luces | Que lo jueguen las dos personas |
| Avisos de Eco | Funciona | Se abre al terminar: decidir qué aviso merece despertar a alguien. 14 avisos, cinco por ronda, sin puntaje | Más avisos si gusta |
| Juego en pareja | Funciona | En una misma misión, lo que resuelve una persona le sirve a la otra; la pregunta propia es de cada quien. Ronda de puertas y reparación de la calle | No hay chat ni voz: hay que estar juntos o en llamada |
| Inventario | Funciona | Monedas, tres objetos del hogar y ocho recuerdos de la historia | La tabla `inventory` de la primera migración quedó sin uso |
| Mapa | Funciona | El dibujo real de los cinco lugares, con tu posición y el objetivo | No muestra a la pareja |
| Apartamento, café, azotea y balcón | Funciona | Tres objetos que se compran con las 20 monedas de reparar la calle | A solas no se ganan monedas |
| Sonido | Funciona | Un tema por lugar, lluvia y efectos cortos, hechos por código | No hay grabaciones. Falta que alguien los escuche y opine |
| Cuentas, guardado y bitácora | Funciona, publicado | Avance en la cuenta, recuperación con código de un solo uso | Probarlo en línea con cuentas reales |
| Inglés | Funciona | Seis conversaciones en A1 y A2, tres de ellas de trabajo | No califica pronunciación; B1 en adelante no existe |
| Laboratorio | Parcial | Seis retos SQL que se ejecutan; cuatro proyectos Java para descargar | El juego no ejecuta esos proyectos y lo dice en pantalla |
| Boot Sequence (Java) | Parcial | Lecciones y práctica escrita sin calificar | No se compila código de estudiantes |
| Evaluador Java 21 | Bloqueado | Compila ejemplos confiables en local | Pasar la suite hostil en una máquina desechable |
| La ciudad entera: 20 distritos, 120 niveles | Funciona | 241 retos: Java y JavaScript escritos, SQL real, páginas que se dibujan, huecos, consola, orden, errores y decisiones. Los 20 distritos tienen escena propia. Cada nivel enciende un piso y viaja con la cuenta | Java corre en un intérprete propio, no en `javac`. Spring, JPA, Angular, Docker y CI se practican completando código, sin ejecutarlo |
| Del otro lado del río: 12 niveles de React | Funciona | 25 retos en dos muelles opcionales. El componente se dibuja mientras se escribe y se puede tocar | Corre sobre un React pequeño propio, no la librería. `await` de una respuesta pendiente no se puede usar: se practica con `.then()` |
| Evaluación académica del catálogo | Pendiente | Todo sigue `designed`: jugar un nivel no certifica dominio | Evaluador Java aislado y validación con estudiantes |
| Teléfonos y tamaños de pantalla | Parcial | Los distritos se comprueban en seis tamaños, de 360×640 a 1920×1080; teclas de símbolos en pantallas táctiles | Equipos físicos |
| Pruebas automáticas al subir cambios | Funciona | `.github/workflows/ci.yml`: unitarias, contenido, build y servidor con base desechable | Las pruebas de navegador siguen siendo locales |
