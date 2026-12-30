// Java de trabajo real (puertos y adaptadores, errores de API, transacciones, webhooks, sesiones,
// migraciones, reintentos y pruebas) como retos extra de niveles que ya existen. Casos genéricos.
// Lo de Spring, JPA, Flyway y JUnit se lee y se decide: aquí solo se ejecuta Java sin librerías.
import { bug, java, pick } from './make';
import type { Task } from '../types';

export const BACKEND: Record<string, Task[]> = {
  // Puertos y adaptadores
  'D11-N2': [
    java(
      'El caso de uso solo conoce el puerto Avisos. Escribe aprobar(): si el total pasa de 1000 avisa «revisar» y devuelve false; si no, devuelve true sin avisar.',
      'class Aprobar {\n  private final Avisos avisos;\n  Aprobar(Avisos avisos) { this.avisos = avisos; }\n  boolean aprobar(int total) {\n    return true;\n  }\n}',
      'class Aprobar {\n  private final Avisos avisos;\n  Aprobar(Avisos avisos) { this.avisos = avisos; }\n  boolean aprobar(int total) {\n    if (total > 1000) {\n      avisos.enviar("revisar");\n      return false;\n    }\n    return true;\n  }\n}',
      { 'total 200': 'probar(200)', 'total 1000': 'probar(1000)', 'total 1500': 'probar(1500)' },
      'El negocio no sabe si es correo o mensaje. Por eso se prueba con un adaptador en memoria.',
      {
        before:
          'interface Avisos { void enviar(String texto); }\nclass EnMemoria implements Avisos {\n  String dicho = "nada";\n  public void enviar(String texto) { dicho = texto; }\n}',
        after:
          'String probar(int total) {\n  EnMemoria m = new EnMemoria();\n  boolean ok = new Aprobar(m).aprobar(total);\n  return ok + " " + m.dicho;\n}',
        hints: ['El puerto ya está en this.avisos.', '«Pasa de 1000» deja fuera al 1000.'],
      },
    ),
  ],
  'D11-N4': [
    bug(
      'Este archivo es del dominio, en una arquitectura hexagonal. Toca la línea que lo ata a la infraestructura. Aquí solo se lee.',
      'java',
      'package tienda.domain;\nimport java.math.BigDecimal;\nimport org.springframework.data.jpa.repository.JpaRepository;\npublic interface Pedidos {\n  BigDecimal totalDe(long id);\n}',
      3,
      'El dominio define lo que necesita. ¿Qué importación trae una tecnología concreta?',
      'El puerto vive en el dominio sin Spring ni JPA; el adaptador, afuera, es quien usa JpaRepository.',
    ),
  ],
  // Validación y errores de API
  'D11-N3': [
    java(
      'Traduce errores a códigos HTTP: IllegalArgumentException 400, NoSuchElementException 404, IllegalStateException 409 y cualquier otro 500.',
      'int codigo(RuntimeException e) {\n  return 500;\n}',
      'int codigo(RuntimeException e) {\n  if (e instanceof IllegalArgumentException) return 400;\n  if (e instanceof NoSuchElementException) return 404;\n  if (e instanceof IllegalStateException) return 409;\n  return 500;\n}',
      {
        'dato mal': 'codigo(new IllegalArgumentException())',
        'no existe': 'codigo(new NoSuchElementException())',
        choca: 'codigo(new IllegalStateException())',
        otro: 'codigo(new RuntimeException())',
      },
      'Cada falla dice de quién es. En Spring esto va en un @RestControllerAdvice (aquí no se ejecuta).',
      { hints: ['instanceof pregunta de qué clase es el error.', 'Deja el 500 al final.'] },
    ),
  ],
  'D11-N5': [
    bug(
      'El manejador de errores le cuenta al cliente cómo es la base por dentro. Toca la línea. Spring aquí no se ejecuta.',
      'java',
      '@ExceptionHandler(Exception.class)\nResponseEntity<String> falla(Exception e) {\n  log.error("fallo inesperado", e);\n  return ResponseEntity.status(500).body(e.getMessage());\n}',
      4,
      'Guardar el detalle en el registro está bien. ¿Qué línea se lo manda a quien preguntó?',
      'Al cliente, un mensaje fijo y un identificador; el detalle se queda en el registro.',
    ),
  ],
  // Transacciones, aislamiento y bloqueos
  'D09-N6': [
    pick(
      'Queda una pieza y dos pedidos la toman a la vez en PostgreSQL, con READ COMMITTED. Los dos leen 1 y descuentan. ¿Qué eliges?',
      'UPDATE ... SET hay = hay - 1 WHERE id = ? AND hay > 0, y revisar las filas cambiadas',
      [
        [
          'Poner @Transactional y con eso basta',
          'La transacción no impide que dos lean el mismo valor antes de escribir.',
        ],
        ['synchronized en el método de Java', 'Solo ordena a una instancia; otra copia del servidor no se entera.'],
        ['Leer otra vez justo antes de guardar', 'Entre esa lectura y el guardado todavía cabe el otro pedido.'],
      ],
      'La base decide en una sola instrucción. Con reglas más largas: SELECT ... FOR UPDATE o una versión.',
    ),
  ],
  'D12-N3': [
    pick(
      'guardar() llama a this.registrar(), que tiene @Transactional(propagation = REQUIRES_NEW). No se abre otra transacción. ¿Por qué? (Spring se explica, no se ejecuta.)',
      'La llamada interna no pasa por el proxy de Spring; muévelo a otro bean',
      [
        ['REQUIRES_NEW solo funciona con varias bases', 'Funciona con una sola base: suspende la actual y abre otra.'],
        [
          'Falta hacer público el campo del repositorio',
          'La visibilidad de un campo no decide dónde empieza una transacción.',
        ],
      ],
      'La anotación la aplica el proxy, y this lo esquiva. Lo mismo pasa con @Async y @Cacheable.',
    ),
  ],
  // Idempotencia de webhooks
  'D10-N2': [
    java(
      'El aviso de pago puede repetirse. Escribe recibir(id, monto): suma al total solo la primera vez que llega cada id y devuelve el total.',
      'class Caja {\n  private final Set<String> vistos = new HashSet<>();\n  private int total = 0;\n  int recibir(String id, int monto) {\n    total += monto;\n    return total;\n  }\n}',
      'class Caja {\n  private final Set<String> vistos = new HashSet<>();\n  private int total = 0;\n  int recibir(String id, int monto) {\n    if (vistos.add(id)) total += monto;\n    return total;\n  }\n}',
      { 'un aviso': 'probar("a")', repetido: 'probar("a", "a", "a")', 'dos pagos': 'probar("a", "b", "a")' },
      'add() ya dice si era nuevo. En producción ese conjunto es una tabla con id único, no memoria.',
      {
        after:
          'int probar(String... ids) {\n  Caja c = new Caja();\n  int t = 0;\n  for (String id : ids) t = c.recibir(id, 50);\n  return t;\n}',
        hints: ['Set.add devuelve false si ya estaba.'],
      },
    ),
  ],
  'D10-N6': [
    pick(
      'Llega un webhook de pago. ¿Qué haces antes de creerle?',
      'Verificar la firma sobre el cuerpo tal como llegó y rechazar marcas de tiempo viejas',
      [
        [
          'Revisar que el JSON tenga todos los campos',
          'Cualquiera puede inventar un JSON completo y mandarlo a tu URL.',
        ],
        [
          'Mantener en secreto la dirección del webhook',
          'Las direcciones terminan en registros y configuraciones; no prueban quién llama.',
        ],
        [
          'Convertirlo a objeto y firmar ese objeto',
          'Al volver a escribirlo cambian espacios u orden y la firma ya no coincide.',
        ],
      ],
      'Firma válida y reciente dice quién habla; el id único evita aplicarlo dos veces.',
    ),
  ],
  // Autorización y multiempresa
  'D12-N6': [
    java(
      'Escribe puede(u, f): solo facturas de su empresa. ADMIN y CONTADOR pueden borrar; los demás roles no.',
      'boolean puede(Usuario u, Factura f) {\n  return u.rol().equals("ADMIN");\n}',
      'boolean puede(Usuario u, Factura f) {\n  if (u.empresa() != f.empresa()) return false;\n  return u.rol().equals("ADMIN") || u.rol().equals("CONTADOR");\n}',
      {
        'admin propio': 'puede(new Usuario(1, "ADMIN"), new Factura(1))',
        'contador propio': 'puede(new Usuario(1, "CONTADOR"), new Factura(1))',
        'admin ajeno': 'puede(new Usuario(2, "ADMIN"), new Factura(1))',
        'invitado propio': 'puede(new Usuario(1, "INVITADO"), new Factura(1))',
      },
      'Primero la empresa, después el rol. Un ADMIN lo es de su empresa, no de todas.',
      {
        before: 'record Usuario(int empresa, String rol) {}\nrecord Factura(int empresa) {}',
        hints: ['¿Qué pasa con un ADMIN de otra empresa?', 'Compara las empresas antes de mirar el rol.'],
      },
    ),
  ],
  // JWT, cookies y revocación
  'D12-N5': [
    java(
      'Un token firmado sigue vivo tras «cerrar todas mis sesiones». Acéptalo solo si no venció y su versión es la actual del usuario.',
      'boolean sirve(long ahora, long vence, int versionToken, int versionUsuario) {\n  return ahora < vence;\n}',
      'boolean sirve(long ahora, long vence, int versionToken, int versionUsuario) {\n  return ahora < vence && versionToken == versionUsuario;\n}',
      { vigente: 'sirve(10, 20, 3, 3)', vencido: 'sirve(20, 20, 3, 3)', revocado: 'sirve(10, 20, 3, 4)' },
      'Subir la versión en la base invalida todos sus tokens. El precio: consultar ese dato al validar.',
      { hints: ['Deben cumplirse las dos cosas.'] },
    ),
    bug(
      'Esta cookie de sesión la puede leer cualquier script de la página. Toca la línea.',
      'java',
      'ResponseCookie.from("sesion", token)\n  .httpOnly(false)\n  .secure(true)\n  .sameSite("Lax")\n  .build();',
      2,
      'Busca la opción que decide si JavaScript puede ver la cookie.',
      'Con httpOnly(true) el navegador la envía, pero ningún script la lee.',
    ),
  ],
  // JPA y migraciones
  'D12-N1': [
    bug(
      'La migración V3 ya se aplicó en producción y alguien quiere corregirla. Toca el paso que rompe el despliegue. (Flyway se explica, no se ejecuta.)',
      'text',
      'git pull\neditar V3__crear_facturas.sql\ncrear una copia local de la base\ncorrer las pruebas',
      2,
      'Flyway guarda una huella de cada migración aplicada. ¿Qué paso la cambia?',
      'Lo aplicado no se edita: se agrega V4. Si no, la huella no coincide y el arranque falla.',
    ),
  ],
  'D12-N2': [
    pick(
      'Una tabla con un millón de filas necesita una columna obligatoria y la versión anterior sigue corriendo. ¿Cómo migras?',
      'Agregarla opcional, escribirla desde el código, rellenar por lotes y al final exigirla',
      [
        ['ALTER TABLE con NOT NULL y sin valor, en un paso', 'Falla porque las filas que ya existen no tienen valor.'],
        ['Dejar que ddl-auto=update la cree al arrancar', 'No rellena datos ni deja un cambio revisable y repetible.'],
        ['Borrar la tabla y crearla con la columna nueva', 'Se pierden los datos.'],
      ],
      'Ampliar, rellenar y apretar al final: cada paso convive con la versión que todavía corre.',
    ),
  ],
  // Colas y reintentos
  'D19-N5': [
    java(
      'Escribe espera(intento): 1 da 100 ms y cada intento duplica, con tope de 1000. Desde el intento 6 devuelve -1: el mensaje va a la cola de fallidos.',
      'int espera(int intento) {\n  return 100;\n}',
      'int espera(int intento) {\n  if (intento >= 6) return -1;\n  int ms = 100;\n  for (int i = 1; i < intento; i++) ms *= 2;\n  return Math.min(ms, 1000);\n}',
      { 'intento 1': 'espera(1)', 'intento 3': 'espera(3)', 'intento 5': 'espera(5)', 'intento 6': 'espera(6)' },
      'Cada vez se espera más y hay un final. En producción se suma azar para que no vuelvan todos juntos.',
      { hints: ['Empieza en 100 y multiplica por 2 en un ciclo.', 'Math.min pone el tope.'] },
    ),
  ],
  'D19-N6': [
    pick(
      'Guardas el pedido y luego publicas «pedido creado» en la cola. A veces el proceso muere en medio. ¿Qué diseño no pierde el aviso?',
      'Guardar pedido y aviso pendiente en la misma transacción; otro proceso lo publica',
      [
        ['Publicar primero y guardar después', 'Si falla el guardado, avisaste de un pedido que no existe.'],
        [
          'Meter la publicación dentro de @Transactional',
          'La cola no deshace lo publicado cuando la base hace rollback.',
        ],
      ],
      'Es una bandeja de salida (outbox). Puede publicar dos veces: quien consume debe ser idempotente.',
    ),
  ],
  // Pruebas unitarias y de integración
  'D18-N2': [
    bug(
      'Esta prueba pasa aunque la Caja nunca cobre. Toca la línea que no comprueba nada. (JUnit se lee, no se ejecuta.)',
      'java',
      '@Test void cobra() {\n  Banco banco = mock(Banco.class);\n  new Caja(banco).cobrar(50);\n  assertNotNull(banco);\n}',
      4,
      'Una prueba debe poder fallar. ¿Qué comprobación se cumple siempre?',
      'Se comprueba el efecto: verify(banco).cargar(50). Rompe el código a propósito y mírala fallar.',
    ),
  ],
  'D18-N3': [
    pick(
      'Tu consulta usa FOR UPDATE y restricciones de PostgreSQL. ¿Con qué base la pruebas?',
      'Un PostgreSQL desechable de la misma versión mayor, por ejemplo con Testcontainers',
      [
        ['H2 en memoria, porque es más rápida', 'H2 no se comporta igual en bloqueos, tipos ni restricciones.'],
        ['Un mock del repositorio', 'El mock no ejecuta SQL: la consulta queda sin probar.'],
        ['La base de producción, con datos de prueba', 'Una prueba que falla puede dañar datos reales.'],
      ],
      'Unitarias para las reglas, integración con la base real para lo que solo la base hace.',
    ),
  ],
  // Java 21
  'D11-N6': [
    pick(
      'Con Java 21 activas hilos virtuales. Las peticiones pasan mucho tiempo esperando a la base, que admite 10 conexiones. ¿Qué cambia?',
      'Caben más peticiones esperando, pero la base sigue limitando: hay que acotar y poner plazos',
      [
        ['Cada consulta se vuelve más rápida', 'El hilo virtual abarata la espera; no acelera la consulta.'],
        ['Ya no hace falta un pool de conexiones', 'La base sigue admitiendo pocas conexiones a la vez.'],
        ['Los cálculos pesados se reparten solos', 'El trabajo de CPU sigue limitado por los núcleos.'],
      ],
      'Sirven para esperar barato, no para tener más base ni más procesador.',
    ),
  ],
};
