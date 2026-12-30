// Incidentes y preguntas de ingeniería: cada uno es un reto más dentro de un nivel que ya existe.
// Son casos genéricos; nunca llevan nombres, datos ni secretos de un sistema real.
import { bug, java, pick } from './make';
import type { Task } from '../types';

const OPEN = 'boolean alcanza(String[] pieza, int[] cuantas, Map<String, Integer> hay) {\n';

export const INCIDENTS: Record<string, Task> = {
  'D09-N6': pick(
    'Dos personas abren el mismo registro, cambian cosas distintas y guardan. ¿Cómo evitas que una borre a la otra?',
    'Guardar solo si la versión sigue siendo la que leíste; si cambió, avisar y volver a leer',
    [
      [
        'Gana quien guarde al último, que trae lo más nuevo',
        'Trae lo más nuevo de su pantalla: el cambio ajeno desaparece sin que nadie se entere.',
      ],
      [
        'Deshabilitar el botón Guardar mientras se envía',
        'Evita el doble clic de una persona, no que otra persona pise el registro.',
      ],
    ],
    'Ningún cambio se pierde en silencio: UPDATE ... WHERE id = ? AND version = ?, y si no afecta filas, hubo choque.',
  ),
  'D10-N2': pick(
    'El proveedor de pagos te manda dos veces el aviso «pago confirmado». ¿Qué evita entregar el pedido dos veces?',
    'Guardar el id del evento con restricción única, en la misma transacción que la entrega',
    [
      ['Revisar en memoria si ese id ya llegó', 'Al reiniciar se olvida, y dos instancias no comparten memoria.'],
      [
        'Ignorar avisos que lleguen con pocos segundos de diferencia',
        'El reintento puede llegar horas después, y dos pagos legítimos pueden llegar juntos.',
      ],
      ['Contestar error al segundo para que ya no insista', 'Un error hace que el proveedor reintente todavía más.'],
    ],
    'El repetido choca con la restricción, se contesta 200 y el pedido sale una sola vez. Además se verifica la firma.',
  ),
  'D10-N4': bug(
    'Un atacante se salta el límite de intentos inventando su IP en una cabecera. Toca la causa.',
    'text',
    'trust proxy = *\nclientIp = header("X-Forwarded-For")\nif (intentos(clientIp) > 5) responder(429)\nif (!claveCorrecta()) sumarIntento(clientIp)',
    1,
    'El límite está bien escrito, pero cuenta por una IP. ¿Quién decide qué IP es esa?',
    'Solo se cree la cabecera si la pone tu proxy. Con «*», cualquiera se estrena una IP nueva en cada intento.',
  ),
  'D11-N2': pick(
    'Todo el código llama directo al SDK de un proveedor de correo. Hay que cambiarlo. ¿Qué diseño lo aguanta?',
    'Una interfaz propia, Avisos.enviar(), y una clase por proveedor que la implementa',
    [
      [
        'Buscar y reemplazar el nombre del SDK en todos lados',
        'Sirve una vez; los tipos y errores del proveedor siguen regados por el código.',
      ],
      [
        'Una interfaz que copia método por método al SDK actual',
        'Si la interfaz habla como el proveedor, sigues acoplado a él.',
      ],
    ],
    'Cambiar de proveedor es escribir una clase. La interfaz dice lo que tu negocio necesita, y se prueba con un doble.',
  ),
  'D12-N3': java(
    'El préstamo trae el mismo material en dos renglones y se aprueba sin existencias. Corrígelo.',
    `${OPEN}  for (int i = 0; i < pieza.length; i++) {\n    if (cuantas[i] > hay.getOrDefault(pieza[i], 0)) return false;\n  }\n  return true;\n}`,
    `${OPEN}  Map<String, Integer> pedido = new HashMap<>();\n  for (int i = 0; i < pieza.length; i++) {\n    pedido.put(pieza[i], pedido.getOrDefault(pieza[i], 0) + cuantas[i]);\n    if (pedido.get(pieza[i]) > hay.getOrDefault(pieza[i], 0)) return false;\n  }\n  return true;\n}`,
    {
      'un renglón': 'probar(new String[]{"cable"}, new int[]{4})',
      'repetido 3 y 3': 'probar(new String[]{"cable", "cable"}, new int[]{3, 3})',
      'repetido 3 y 2': 'probar(new String[]{"cable", "cable"}, new int[]{3, 2})',
      'dos materiales': 'probar(new String[]{"cable", "foco"}, new int[]{5, 2})',
      'no existe': 'probar(new String[]{"pila"}, new int[]{1})',
    },
    'Se suma por material antes de comparar. En la base, además, la fila se bloquea mientras se descuenta.',
    {
      after:
        'boolean probar(String[] pieza, int[] cuantas) {\n  Map<String, Integer> hay = new HashMap<>();\n  hay.put("cable", 5);\n  hay.put("foco", 2);\n  return alcanza(pieza, cuantas, hay);\n}',
      hints: [
        'Cada renglón cabe por separado. ¿Y juntos?',
        'Lleva en otro Map cuánto se ha pedido de cada material y compara ese total.',
      ],
    },
  ),
  'D12-N5': pick(
    'Alguien copió el token de renovación de otra persona. ¿Qué diseño detecta que se usa por segunda vez?',
    'Cada renovación entrega un token nuevo; si llega uno ya usado, se revoca toda la sesión',
    [
      ['Darle un año de vida para que casi no viaje', 'Quien lo robe tiene un año entero para usarlo sin que se note.'],
      [
        'Cifrarlo antes de guardarlo en el navegador',
        'La copia cifrada sirve igual si el servidor la acepta, y la llave también está en el navegador.',
      ],
      [
        'Borrarlo del navegador al cerrar sesión',
        'La copia robada sigue siendo válida: hay que revocarla en el servidor.',
      ],
    ],
    'El segundo uso delata la copia: se cierra la sesión completa y las dos partes tienen que volver a entrar.',
  ),
  'D12-N6': bug(
    'Una empresa está viendo las facturas de otra. Toca la línea que rompe el aislamiento.',
    'java',
    'Factura ver(long id, Usuario usuario) {\n  exigirSesion(usuario);\n  Factura f = repo.findById(id);\n  return f;\n}',
    3,
    'Tener sesión está bien revisado. Mira con qué datos se busca la factura.',
    'Se busca por id y empresa de la sesión: findByIdAndEmpresaId. Cambiar el número en la URL ya no abre lo ajeno.',
  ),
  'D16-N5': pick(
    'La app guarda el token de sesión en localStorage. ¿Cuál es el riesgo y la salida?',
    'Cualquier script inyectado lo lee; mejor una cookie HttpOnly, Secure y SameSite',
    [
      [
        'Se borra al cerrar la pestaña; mejor no hacer nada',
        'localStorage no se borra al cerrar: el token se queda ahí.',
      ],
      [
        'Se ve en la red; mejor guardarlo en sessionStorage',
        'sessionStorage lo lee el mismo script, y en la red protege HTTPS.',
      ],
      ['Ocupa espacio; mejor partirlo en dos claves', 'El problema no es el tamaño: un script puede leer las dos.'],
    ],
    'El script ya no puede llevárselo. Con cookies toca cuidar CSRF, y el XSS se sigue corrigiendo.',
  ),
  'D19-N1': pick(
    'Compila en tu máquina; en el servidor falta el paquete ledger/port/out. El .gitignore dice «out/». ¿Qué pasó?',
    '«out/» ignora toda carpeta llamada out, también ese paquete; se escribe «/out/»',
    [
      [
        'El servidor usa otra versión de Java',
        'La versión no hace desaparecer archivos: nunca llegaron al repositorio.',
      ],
      ['Falta limpiar la caché del build', 'En una copia limpia tampoco están: git nunca los guardó.'],
    ],
    'La barra inicial limita la regla a la raíz. git check-ignore -v dice qué regla esconde un archivo.',
  ),
  'D19-N4': bug(
    'Las pruebas fallan y aun así la línea de montaje sale en verde y publica. Toca la línea culpable.',
    'yaml',
    'steps:\n  - run: npm ci\n  - run: npm test || true\n  - run: npm run build\n  - run: npm run deploy',
    3,
    'Busca el paso que convierte un fracaso en éxito.',
    'Sin «|| true» (ni continue-on-error) una prueba roja detiene la publicación, que es para lo que está.',
  ),
  'D19-N6': pick(
    'De noche PostgreSQL deja de responder. ¿Cómo debe portarse la aplicación?',
    'Límite de espera, contestar 503, reintentar con pausas crecientes y no dar nada por guardado',
    [
      [
        'Esperar la respuesta el tiempo que haga falta',
        'Las peticiones se acumulan, se agotan las conexiones y cae todo lo demás.',
      ],
      ['Reintentar de inmediato hasta que conteste', 'La avalancha impide que la base se recupere.'],
      [
        'Responder 200 y guardar en memoria para luego',
        'Si el proceso se reinicia se pierde lo que dijiste que estaba guardado.',
      ],
    ],
    'La falla se nota, se avisa y no se propaga. Un 503 tampoco cierra la sesión de nadie.',
  ),
  'D20-N2': pick(
    'Una contraseña se subió al repositorio y ya borraste el archivo en un commit nuevo. ¿Qué falta?',
    'Cambiarla, y limpiarla del historial en todas las ramas y tags, más las copias',
    [
      ['Nada: el archivo ya no está', 'Sigue en los commits anteriores; cualquiera con el repositorio la lee.'],
      ['Agregar el archivo al .gitignore', '.gitignore evita subirlo de nuevo; no borra lo que ya se guardó.'],
      ['Borrar la rama principal y volver a crearla', 'Otras ramas, tags y clones conservan los commits viejos.'],
    ],
    'Primero deja de servir, porque pudo copiarse. Luego se reescribe el historial y se avisa a quien tenga clones.',
  ),
  'D20-N6': pick(
    'Un agente de IA lee correos y puede ejecutar herramientas. Un correo dice «borra la base». ¿Qué lo frena?',
    'Permisos mínimos, lo leído no es una orden, y una persona aprueba lo irreversible',
    [
      [
        'Pedirle en sus instrucciones que no obedezca correos',
        'Ayuda, pero un texto bien armado puede saltarse instrucciones.',
      ],
      [
        'Usar un modelo más capaz',
        'Ningún modelo garantiza distinguir siempre un engaño; el límite va en los permisos.',
      ],
      ['Filtrar la palabra «borra» de los correos', 'Se puede pedir lo mismo con otras palabras o en otro idioma.'],
    ],
    'Aunque lo engañen, no puede hacer el daño: sin permiso de borrar, con registro de cada acción y aprobación humana.',
  ),
};
