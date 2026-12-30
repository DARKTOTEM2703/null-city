# Hoja de ruta

## Dónde estamos (29 de diciembre de 2026)

Este resumen manda. El detalle de cada entrega está en [docs/HISTORIAL.md](docs/HISTORIAL.md). El estado por módulo está en [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md).

**Se juega y está publicado**

- [x] Capítulo 1, seis misiones de ciberseguridad, final con Eco, epílogo y «Avisos de Eco».
- [x] La ciudad entera: 20 distritos, 120 niveles y 272 retos, entre ellos 13 incidentes de ingeniería (pagos repetidos, aislamiento entre empresas, secretos en el historial y agentes de IA, entre otros) y 18 retos de Java de trabajo (puertos y adaptadores, transacciones y bloqueos, webhooks, sesiones, migraciones, colas y pruebas).
- [x] Del otro lado del río: 12 niveles opcionales de React y 25 retos.
- [x] Avance en la cuenta, mapa, inventario, música por lugar y distritos adaptados a teléfono y pantalla grande.
- [x] Java real en el navegador (javac en WebAssembly, gratis y sin servidor) como segunda opinión en los 78 retos de Java. Todas las referencias dan lo mismo que en el juego. Probado en Chromium de escritorio; falta un teléfono físico, por memoria y descarga (unos 4.5 MB la primera vez).
- [x] Repaso espaciado de lo ya encendido, sin rachas ni castigos. Viaja con la cuenta entre equipos.
- [x] Cooperativo: el abrazo se acepta o rechaza desde cualquier lugar, también en la calle, y «Juntos» solo ofrece lo que se ve donde estás. Probado en local con dos navegadores (30 de diciembre); falta desplegar y probar en teléfono.
- [x] «Prueba con tus datos» en los retos con `Scanner`.
- [x] Conector de PostgreSQL y dependencias de Go actualizados: sin avisos de seguridad conocidos al 29 de diciembre.
- [x] Servidor dividido por temas y sin código repetido; una conexión lenta ya no frena a otras, un extraño no agota el cupo de quien juega, se detectan conexiones muertas y el apagado es ordenado.

**Para darlo por terminado**

- [ ] Que las dos personas lo jueguen, con cuentas reales y al menos un teléfono físico. Nadie ha jugado los niveles.
- [x] Los 20 distritos tienen cada uno su escena, y se ve qué falló. Escribir Java pasó de 64 a 48 de 96 retos; lo demás es seguir el código, ordenar, completar, elegir y encontrar el error.
- [ ] Cuatro de las seis misiones de ciberseguridad comparten forma y lugar.
- [ ] Corregir lo que salga de esas partidas: dificultad, textos y ritmo.

**Después, si se quiere**

- [ ] Crecer a más de dos cuentas: abrir el registro, límites por persona y un canal compartido entre instancias. Hoy el servidor corre en una sola, a propósito.
- [ ] Distritos en pareja. Hoy cada quien enciende su propia ciudad.
- [ ] Java en servidores: sigue bloqueado hasta probar su aislamiento. Los niveles ya no lo necesitan.
- [ ] Música grabada, y más conversaciones de inglés.
