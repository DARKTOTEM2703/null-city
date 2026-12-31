// Siete lecciones sobre fallas comunes en sistemas en producción. Se juegan como un nivel, fuera de las 120 luces.
// Los casos son genéricos e inventados: nunca llevan nombres, datos ni código de un sistema real.
import { gap, java, js, level, pick, sql } from './make';
import type { District, Level } from '../types';

const TIENDA = (precios: string, renglones: string) =>
  `CREATE TABLE productos (id INT PRIMARY KEY, nombre TEXT, precio INT); INSERT INTO productos VALUES ${precios}; CREATE TABLE carrito (id INT PRIMARY KEY, producto_id INT, cantidad INT, precio_enviado INT); INSERT INTO carrito VALUES ${renglones};`;
const VENTAS = (filas: string) =>
  `CREATE TABLE ventas (id INT PRIMARY KEY, creado TEXT); INSERT INTO ventas VALUES ${filas};`;

const lesson = (id: string, lang: NonNullable<Level['lang']>, l: Omit<Level, 'id'>): Level => ({ ...l, id, lang });

export const FALLOS: Level[] = [
  lesson(
    'F1',
    'js',
    level(
      'El botón apretado dos veces',
      'Alguien tocó «Pedir» dos veces y ahora hay dos pedidos. Nadie hizo trampa.',
      'La pantalla crea una clave por intento y la repite al reintentar. El servidor la guarda con su resultado: si vuelve, contesta lo mismo sin crear otra cosa. Eso es idempotencia.',
      'const hechas = new Map();\nfunction apartar(clave) {\n  if (!hechas.has(clave)) hechas.set(clave, "R-" + (hechas.size + 1));\n  return hechas.get(clave);\n}',
      pick(
        'Ya se deshabilita el botón al enviar. ¿Por qué no basta?',
        'La red o el cliente pueden reintentar; el servidor tiene que reconocer el intento repetido',
        [
          [
            'Sí basta: sin botón no hay segundo envío',
            'Recargar, reintentar o perder la respuesta manda la petición otra vez.',
          ],
          ['Falta deshabilitarlo por más tiempo', 'Ninguna espera en pantalla controla lo que llega al servidor.'],
        ],
        'El botón ayuda a la persona; la garantía la pone el servidor, con la clave guardada bajo una restricción única.',
      ),
      js(
        'Completa crear(clave): la primera vez guarda un folio nuevo (P-1, P-2…); si la clave ya llegó, devuelve el mismo folio sin crear otro.',
        'function crear(clave) {\n  pedidos.set(clave, "P-" + (pedidos.size + 1));\n  return pedidos.get(clave);\n}',
        'function crear(clave) {\n  if (!pedidos.has(clave)) pedidos.set(clave, "P-" + (pedidos.size + 1));\n  return pedidos.get(clave);\n}',
        {
          'primer envío': 'crear("a")',
          'doble clic': 'crear("a") + " " + crear("a")',
          'otro pedido': 'crear("a") + " " + crear("b")',
          'total creado': '[crear("a"), crear("b"), crear("a"), pedidos.size].join(" ")',
          'reintento tardío': '[crear("a"), crear("b"), crear("a")].join(" ")',
        },
        'Repetir ya no cambia el resultado. En una base real, la clave va con UNIQUE en la misma transacción.',
        { before: 'const pedidos = new Map();', hints: ['pedidos.has(clave) dice si ya llegó.'] },
      ),
    ),
  ),
  lesson(
    'F2',
    'sql',
    level(
      'Dos cobros al mismo tiempo',
      'Dos cajas leyeron el mismo saldo y las dos dijeron que alcanzaba.',
      'Leer, decidir y luego escribir deja un hueco: otra petición entra en medio. Haz que la condición y el cambio sean una sola instrucción y revisa cuántas filas cambiaron.',
      "UPDATE boletos\nSET libres = libres - 1\nWHERE funcion = 'F1' AND libres > 0;\n-- 0 filas: ya no quedaba",
      pick(
        'Saldo 50 y dos cobros de 40 a la vez. Cada uno hace SELECT, ve 50 y luego UPDATE saldo = 10. ¿Qué falló?',
        'Entre leer y escribir, el otro cobro usó el mismo dato: se vendió dos veces con un solo saldo',
        [
          ['La base calculó mal la resta', 'Cada resta fue correcta; el problema es el dato con el que se decidió.'],
          ['Faltaba validar el saldo en la pantalla', 'Las dos pantallas verían 50 y las dos dejarían pasar.'],
        ],
        'Es una condición de carrera: el resultado depende de quién llegue en medio.',
      ),
      gap(
        'Cobra 40 de la cuenta 7 solo si alcanza, en una sola instrucción.',
        'sql',
        'UPDATE cuentas\nSET saldo = ___\nWHERE id = 7 AND ___;',
        [
          ['saldo - 40', /^saldo ?- ?40$/i],
          ['saldo >= 40', /^(saldo ?>= ?40|40 ?<= ?saldo)$/i],
        ],
        'La base revisa y cambia en un paso. Si afecta 0 filas, no alcanzó y no se entrega nada.',
        { hints: ['Resta sobre el valor actual, no sobre uno leído antes.', 'La condición va en el WHERE.'] },
      ),
    ),
  ),
  lesson(
    'F3',
    'sql',
    level(
      'El precio que mandó la pantalla',
      'El carrito llegó con precios puestos por el navegador. Alguien pagó muy poco.',
      'Todo lo que viene del cliente se puede cambiar. Del carrito se toma qué y cuántos; el precio sale de tu catálogo y el total lo calcula el servidor.',
      'SELECT SUM(b.tarifa * r.noches) AS total\nFROM reserva r\nJOIN cuartos b ON b.id = r.cuarto_id;',
      pick(
        'La petición trae producto, cantidad y total. ¿Qué haces con el total?',
        'Ignorarlo para cobrar: calcularlo con los precios del catálogo y validar las cantidades',
        [
          ['Cobrarlo si es mayor que cero', 'Un total de 1 es mayor que cero y sigue siendo falso.'],
          ['Cobrarlo si la página lo firmó con JavaScript', 'Lo que corre en el navegador lo controla quien lo usa.'],
        ],
        'El cliente pide; el servidor pone el precio. Las cantidades también se revisan.',
      ),
      sql(
        'Calcula total: cantidad por el precio del catálogo, sin usar precio_enviado. Los renglones con cantidad de cero o menos no cuentan.',
        'carrito',
        [
          TIENDA("(1,'Lámpara',300),(2,'Cable',50),(3,'Silla',900)", '(1,1,2,1),(2,2,3,1),(3,3,-1,900)'),
          TIENDA("(1,'Libro',120),(2,'Pluma',15)", '(1,1,1,0),(2,2,10,2),(3,1,0,120)'),
        ],
        'SELECT SUM(p.precio * c.cantidad) AS total FROM carrito c JOIN productos p ON p.id = c.producto_id WHERE c.cantidad > 0',
        'El total sale de tus datos. En un sistema real, además, se rechaza el pedido con cantidades inválidas.',
        { hints: ['JOIN productos ON productos.id = carrito.producto_id.', 'WHERE cantidad > 0 y SUM(…) AS total.'] },
      ),
    ),
  ),
  lesson(
    'F4',
    'java',
    level(
      'Lo que vio la sesión anterior',
      'Cerraste sesión, entró otra persona y apareció tu perfil. Era la caché.',
      'La caché de datos privados lleva al usuario en su clave y se vacía al salir. 401: no sé quién eres, inicia sesión. 403: sé quién eres y no puedes; entrar de nuevo no lo arregla.',
      'String claveDeAvisos(int usuario) {\n  return "u" + usuario + ":avisos";\n}',
      pick(
        'La app guarda en memoria la respuesta de /perfil usando solo la ruta. Al cambiar de cuenta se ve el perfil anterior. ¿Qué corriges?',
        'Incluir al usuario en la clave y vaciar la caché al cerrar sesión o al expirar',
        [
          ['Recargar la imagen de perfil', 'Los demás datos privados siguen en la caché.'],
          ['Responder 403 en /perfil', 'El nuevo usuario sí puede ver su perfil; lo que sobra es la copia vieja.'],
        ],
        'La clave separa a quién pertenece cada copia, y al salir no queda nada.',
      ),
      java(
        'Completa estado(sesion, dueno): sin sesión (0) responde 401; con sesión de otra persona, 403; si es suyo, 200.',
        'int estado(int sesion, int dueno) {\n  if (sesion != dueno) return 401;\n  return 200;\n}',
        'int estado(int sesion, int dueno) {\n  if (sesion == 0) return 401;\n  if (sesion != dueno) return 403;\n  return 200;\n}',
        { 'sin sesión': 'estado(0, 5)', ajeno: 'estado(3, 5)', propio: 'estado(5, 5)' },
        'Primero quién eres (401), después si te toca (403). El cliente solo borra la sesión con un 401.',
        { hints: ['Revisa primero si hay sesión.'] },
      ),
    ),
  ),
  lesson(
    'F5',
    'js',
    level(
      'El nombre con un renglón de más',
      'El nombre de archivo se veía bien en la primera línea. Traía una segunda.',
      'Para una consola, un salto de línea separa órdenes. No armes comandos con texto ajeno: pasa los datos como argumentos, sin consola, y acepta solo lo permitido, de principio a fin.',
      'function esColor(texto) {\n  return /^#[0-9a-f]{6}$/.test(texto);\n}',
      pick(
        'Un servidor arma "convertir " + nombre y se lo da a una consola. ¿Cuál es el arreglo de fondo?',
        'Ejecutar el programa sin consola, con el nombre como argumento aparte, y validar el formato',
        [
          [
            'Quitar los punto y coma del nombre',
            'Hay más separadores, el salto de línea entre ellos; una lista negra se queda corta.',
          ],
          ['Poner el nombre entre comillas', 'Unas comillas dentro del nombre pueden cerrar las tuyas.'],
        ],
        'Sin consola no hay quien interprete separadores. La validación es la segunda barrera.',
      ),
      js(
        'Esta revisión solo mira cómo empieza. Acepta únicamente nombres completos de letras, números, guion o guion bajo, de 1 a 20 caracteres.',
        'function valido(nombre) {\n  return /^[A-Za-z0-9_-]+/.test(nombre);\n}',
        'function valido(nombre) {\n  return /^[A-Za-z0-9_-]{1,20}$/.test(nombre);\n}',
        {
          normal: 'valido("foto_01")',
          'segundo renglón': 'valido("foto\\notra")',
          espacio: 'valido("foto otra")',
          vacío: 'valido("")',
          largo: 'valido("abcdefghijklmnopqrstu")',
        },
        'Lista de lo permitido, anclada al inicio y al final, y sin la bandera m, que haría valer un solo renglón.',
        { hints: ['$ obliga a llegar hasta el final.', '{1,20} limita el largo.'] },
      ),
    ),
  ),
  lesson(
    'F6',
    'js',
    level(
      'El archivo que no estaba',
      'Faltó un archivo y se cayó el servidor completo, no solo esa descarga.',
      'En Node, un stream que emite «error» sin nadie escuchando tumba el proceso. Escucha el error de cada stream, o usa pipeline, y responde esa petición. Aquí se simula con Flujo.',
      'const alarma = new Flujo();\nalarma.on("error", (e) => anotar(e));\nalarma.emit("error", "sin señal");',
      pick(
        'El código es try { createReadStream(ruta).pipe(res) } catch {}. El archivo no existe. ¿Qué pasa?',
        'El error llega después como evento del stream; el try no lo atrapa y el proceso puede caerse',
        [
          ['El catch lo atrapa y sigue', 'El try ya terminó cuando el stream intenta abrir el archivo.'],
          ['pipe manda el error a la respuesta', 'pipe no reenvía errores; pipeline sí avisa y limpia.'],
        ],
        'Los errores asíncronos se escuchan donde nacen: on("error") o pipeline.',
      ),
      js(
        'Completa servir(flujo, res): si el flujo emite error, pon res.estado en 404; si emite fin, en 200. Devuelve flujo.',
        'function servir(flujo, res) {\n  flujo.on("fin", () => { res.estado = 200; });\n  return flujo;\n}',
        'function servir(flujo, res) {\n  flujo.on("fin", () => { res.estado = 200; });\n  flujo.on("error", () => { res.estado = 404; });\n  return flujo;\n}',
        { 'archivo que está': 'probar("fin")', 'archivo que falta': 'probar("error")' },
        'La falla se queda en su petición y el servidor sigue. Si ya enviaste parte, solo queda cortar la conexión.',
        {
          before:
            'class Flujo {\n  constructor() { this.oyentes = new Map(); }\n  on(evento, fn) { this.oyentes.set(evento, fn); return this; }\n  emit(evento, dato) {\n    if (this.oyentes.has(evento)) this.oyentes.get(evento)(dato);\n    else if (evento === "error") throw new Error("Error sin manejar: el proceso se cae.");\n  }\n}',
          after:
            'function probar(evento) {\n  const flujo = new Flujo();\n  const res = { estado: 0 };\n  servir(flujo, res).emit(evento, "aviso");\n  return res.estado;\n}',
          hints: ['flujo.on("error", …) igual que con "fin".'],
        },
      ),
    ),
  ),
  lesson(
    'F7',
    'sql',
    level(
      'La venta que cambió de día',
      'El corte del día no cuadra: las ventas de la noche aparecen mañana.',
      'Guarda instantes en UTC y conviértelos a la zona del negocio antes de sacar el día. Cortar el texto UTC en la fecha da el día de Londres, no el tuyo.',
      "SELECT to_char('2030-05-01T02:00Z'::timestamptz\n  AT TIME ZONE 'America/Bogota', 'DD HH24:MI') AS local;",
      pick(
        'Son las 20:00 del día 10 en una zona UTC-6. ¿Qué fecha da new Date().toISOString().slice(0, 10)?',
        'La del día 11, porque toISOString siempre escribe en UTC',
        [
          ['La del día 10, la del equipo', 'toISOString no usa la zona del equipo.'],
          ['Depende del idioma del navegador', 'El formato ISO no cambia con el idioma.'],
        ],
        'A las 20:00 en UTC-6 ya son las 02:00 del día siguiente en UTC.',
      ),
      sql(
        'Muestra el id de las ventas del 10 de marzo de 2030 según America/Mexico_City, ordenadas. «creado» está en UTC.',
        'ventas',
        [
          VENTAS("(1,'2030-03-10T03:00Z'),(2,'2030-03-10T15:00Z'),(3,'2030-03-11T02:30Z'),(4,'2030-03-11T07:00Z')"),
          VENTAS("(1,'2030-03-10T05:59Z'),(2,'2030-03-10T06:00Z'),(3,'2030-03-11T05:59Z'),(4,'2030-03-11T06:00Z')"),
        ],
        "SELECT id FROM ventas WHERE (creado::timestamptz AT TIME ZONE 'America/Mexico_City')::date = DATE '2030-03-10' ORDER BY id",
        'El día se decide en la zona del negocio, incluso si el servidor está en otra.',
        {
          hints: [
            'creado::timestamptz convierte el texto en instante.',
            "(… AT TIME ZONE 'America/Mexico_City')::date",
          ],
        },
      ),
    ),
  ),
];

/** Solo para reutilizar el jugador de niveles: no es un distrito de la ciudad y no tiene escena propia. */
export const FALLOS_PLACE: District = {
  n: 0,
  name: 'Fallas reales',
  topic: 'Errores de producción',
  hue: 20,
  who: 'nova',
  place: 'Siete averías que sí pasan: se entienden, se responden y se reparan.',
  levels: FALLOS,
};
