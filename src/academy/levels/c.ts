// Distritos 9 a 12: SQL, HTTP y REST, Spring Boot, y persistencia con seguridad.
import { bug, district, gap, java, js, level, order, pick, sql, term } from './make';

type Casa = [string, string, number];
type Pago = [number, number, string];
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
/** Casas y pagos. El primer grupo es el que se ve; los otros comprueban que la pregunta sirva con cualquier dato. */
const city = (
  casas: Casa[],
  pagos: Pago[],
) => `CREATE TABLE casas (id INTEGER PRIMARY KEY, dueno TEXT NOT NULL, zona TEXT NOT NULL, watts INTEGER NOT NULL);
CREATE TABLE pagos (id INTEGER PRIMARY KEY, casa_id INTEGER NOT NULL REFERENCES casas(id), monto INTEGER NOT NULL, estado TEXT NOT NULL);
INSERT INTO casas VALUES ${casas.map(([d, z, w], i) => `(${i + 1},${q(d)},${q(z)},${w})`).join(',')};
INSERT INTO pagos VALUES ${pagos.map(([c, m, e], i) => `(${i + 1},${c},${m},${q(e)})`).join(',')};`;
const CITY = [
  city(
    [
      ['ana', 'norte', 300],
      ['beto', 'sur', 120],
      ['caro', 'norte', 90],
      ['dani', 'puerto', 450],
      ['eli', 'sur', 210],
      ['fer', 'puerto', 60],
    ],
    [
      [1, 50, 'pagado'],
      [1, 70, 'pendiente'],
      [2, 30, 'pagado'],
      [4, 200, 'pendiente'],
      [4, 90, 'pagado'],
      [5, 40, 'pagado'],
    ],
  ),
  city(
    [
      ['gus', 'sur', 500],
      ['hugo', 'norte', 200],
      ['iris', 'puerto', 201],
      ['jan', 'sur', 80],
      ['kai', 'sur', 80],
    ],
    [
      [1, 500, 'pagado'],
      [2, 10, 'pendiente'],
      [2, 20, 'pendiente'],
      [3, 100, 'pagado'],
      [4, 5, 'pagado'],
    ],
  ),
  city(
    [
      ['lia', 'norte', 199],
      ['max', 'norte', 700],
      ['noe', 'norte', 350],
      ['oli', 'puerto', 100],
      ['paz', 'sur', 250],
    ],
    [
      [2, 60, 'pagado'],
      [2, 60, 'pagado'],
      [3, 120, 'pendiente'],
      [5, 15, 'pagado'],
      [5, 300, 'pendiente'],
    ],
  ),
];

export const D9 = district(
  9,
  'Data Vault',
  'SQL a fondo',
  38,
  'tia',
  'La bóveda de los datos. Con SQL encendiste mi café; con esto vas a encender un distrito entero.',
  [
    level(
      'Dos tablas se dan la mano',
      'Antes tenías cajas. Ahora hay casas y pagos, en tablas distintas. ¿Cómo saben cuál es de cuál?',
      'Cada casa tiene un id único: su llave primaria. Cada pago guarda en casa_id de qué casa es: su llave foránea. Así no se repite el nombre en cada pago.',
      'SELECT id, dueno FROM casas',
      sql(
        'Muestra casa_id y monto de los pagos de la casa 4.',
        'pagos',
        CITY,
        'SELECT casa_id, monto FROM pagos WHERE casa_id = 4',
        'Cada pago señala su casa con un hilo de luz.',
        { hints: ['Los pagos no guardan el nombre, guardan casa_id.', 'WHERE casa_id = 4'] },
      ),
      pick(
        'Ana se cambia el nombre. ¿En cuántos lugares hay que corregirlo?',
        'En uno: su fila en casas',
        [
          ['En cada uno de sus pagos', 'Los pagos solo guardan casa_id. Por eso conviene separar.'],
          ['En ninguno, se crea otra casa', 'Entonces sus pagos quedarían apuntando a la casa vieja.'],
        ],
        'Un dato, un solo lugar. Lo demás apunta hacia él.',
      ),
    ),
    level(
      'Filtros finos',
      'Ya sabes pedir. Ahora pide con puntería, que la bóveda es grande.',
      'BETWEEN pide un rango, incluidas las orillas. IN acepta varios valores. NOT le da la vuelta. Se combinan con AND y OR.',
      'SELECT dueno FROM casas\nWHERE watts BETWEEN 50 AND 100',
      sql(
        'Muestra dueno, zona y watts de las casas del norte o del puerto que usan 200 o más, de mayor a menor.',
        'casas',
        CITY,
        "SELECT dueno, zona, watts FROM casas WHERE zona IN ('norte', 'puerto') AND watts >= 200 ORDER BY watts DESC",
        'Las casas que más brillan se delatan solas.',
        { hints: ["zona IN ('norte', 'puerto')", 'ORDER BY watts DESC al final.'] },
      ),
      sql(
        'Muestra las zonas que existen, sin repetir y en orden alfabético.',
        'casas',
        CITY,
        'SELECT DISTINCT zona FROM casas ORDER BY zona',
        'El mapa de zonas vuelve al muro.',
        { hints: ['Hay una palabra que quita repetidos justo después de SELECT.', 'SELECT DISTINCT zona …'] },
      ),
    ),
    level(
      'Juntar las mitades',
      'Sé cuánto se pagó, pero no quién. Los nombres están en la otra tabla, los muy cómodos.',
      'JOIN pega dos tablas donde sus llaves coinciden. Las letras c y p son apodos para escribir menos.',
      'SELECT c.zona, p.estado\nFROM pagos p\nJOIN casas c ON c.id = p.casa_id',
      sql(
        'Muestra dueno y monto de los pagos pendientes, por dueno y luego por monto.',
        'pagos',
        CITY,
        "SELECT c.dueno, p.monto FROM pagos p JOIN casas c ON c.id = p.casa_id WHERE p.estado = 'pendiente' ORDER BY c.dueno, p.monto",
        'Cada deuda encuentra a su dueño. Algunos fingen no estar.',
        { hints: ['Une con ON c.id = p.casa_id.', "WHERE p.estado = 'pendiente' va después del JOIN."] },
      ),
      sql(
        '¿Quién no ha hecho ningún pago? Muestra dueno, en orden alfabético.',
        'casas',
        CITY,
        'SELECT c.dueno FROM casas c LEFT JOIN pagos p ON p.casa_id = c.id WHERE p.id IS NULL ORDER BY c.dueno',
        'Aparecen los que siempre dicen «mañana».',
        {
          hints: [
            'LEFT JOIN conserva las casas aunque no tengan pagos.',
            'Donde no hay pago, p.id queda vacío: WHERE p.id IS NULL',
          ],
        },
      ),
    ),
    level(
      'Hacer cuentas',
      'No quiero mil filas. Quiero una por zona, con su total. Soy una mujer ocupada.',
      'GROUP BY hace montones; COUNT, SUM, AVG, MAX y MIN dan un número por montón. HAVING filtra montones; WHERE, filas.',
      'SELECT estado, COUNT(*)\nFROM pagos\nGROUP BY estado',
      sql(
        'Por zona: cuántas casas hay (casas) y cuántos watts suman (total). Ordena por zona.',
        'casas',
        CITY,
        'SELECT zona, COUNT(*) AS casas, SUM(watts) AS total FROM casas GROUP BY zona ORDER BY zona',
        'Tres torres suben, cada una con su consumo.',
        {
          hints: ['Todo lo que no es cuenta va en GROUP BY.', 'SELECT zona, COUNT(*) AS casas, SUM(watts) AS total …'],
        },
      ),
      sql(
        'Esta consulta se queja. Corrígela: zonas cuya suma de watts pasa de 300, por zona.',
        'casas',
        CITY,
        'SELECT zona, SUM(watts) AS total FROM casas GROUP BY zona HAVING SUM(watts) > 300 ORDER BY zona',
        'Las zonas glotonas parpadean en ámbar.',
        {
          start: 'SELECT zona, SUM(watts) AS total\nFROM casas\nWHERE SUM(watts) > 300\nGROUP BY zona\nORDER BY zona',
          hints: [
            'WHERE revisa filas antes de sumar.',
            'Para filtrar ya sumado: HAVING SUM(watts) > 300, después de GROUP BY.',
          ],
        },
      ),
    ),
    level(
      'Que la tabla se defienda',
      'Alguien registró una casa con watts negativos y sin dueño. Y la tabla, tan tranquila.',
      'Las restricciones son reglas que la base cumple siempre: NOT NULL, UNIQUE, CHECK, REFERENCES. Un índice ayuda a encontrar rápido.',
      'CREATE TABLE focos (\n  id INTEGER PRIMARY KEY,\n  color TEXT NOT NULL,\n  watts INTEGER CHECK (watts > 0)\n);',
      gap(
        'Completa las reglas: dueño obligatorio, correo que no se repite, watts nunca negativos y zona que exista.',
        'sql',
        'CREATE TABLE casas (\n  id INTEGER PRIMARY ___,\n  dueno TEXT ___,\n  correo TEXT ___,\n  watts INTEGER ___ (watts >= 0),\n  zona_id INTEGER ___ zonas(id)\n);',
        [
          ['KEY', /^key$/i],
          ['NOT NULL', /^not null$/i],
          ['UNIQUE', /^(not null )?unique( not null)?$/i],
          ['CHECK', /^(not null )?check$/i],
          ['REFERENCES', /^(not null )?references$/i],
        ],
        'La tabla ya dice que no por sí sola.',
        {
          hints: [
            'Obligatorio: NOT NULL. Sin repetir: UNIQUE.',
            'CHECK revisa una condición; REFERENCES apunta a otra tabla.',
          ],
        },
      ),
      pick(
        'Buscar por correo tarda mucho, y se hace mil veces por hora. ¿Qué haces?',
        'Crear un índice sobre correo',
        [
          ['Crear un índice en cada columna', 'Cada índice hace más lento guardar. Se ponen donde se busca.'],
          ['Borrar casas viejas', 'Perderías datos y volvería a pasar.'],
        ],
        'Un índice es como el de un libro: directo a la página.',
        'CREATE INDEX idx_casas_correo ON casas (correo);',
      ),
    ),
    level(
      'Todo o nada',
      'Se cobró un pago y se fue la luz antes de anotarlo. El dinero salió. ¿A dónde llegó?',
      'Una transacción junta varios cambios: BEGIN empieza, COMMIT los guarda todos, ROLLBACK los deshace todos. A medias, nunca.',
      'BEGIN;\nUPDATE …;\nUPDATE …;\nCOMMIT;',
      order(
        'Pasa 50 de la cuenta de Ana a la de Beto sin que se pierda nada en el camino.',
        [
          'BEGIN;',
          "SELECT saldo FROM cuentas WHERE dueno = 'ana' FOR UPDATE;",
          "UPDATE cuentas SET saldo = saldo - 50 WHERE dueno = 'ana';",
          "UPDATE cuentas SET saldo = saldo + 50 WHERE dueno = 'beto';",
          'COMMIT;',
        ],
        'O se mueven los 50, o no se movió nada. La bóveda duerme tranquila.',
        { hints: ['Antes de restar, revisa y aparta la fila.', 'COMMIT cierra.'] },
      ),
      sql(
        'Este va por tu cuenta. Por dueno: cuánto debe en pendientes (debe). Solo quienes deben más de 50, de mayor a menor deuda.',
        'pagos',
        CITY,
        "SELECT c.dueno, SUM(p.monto) AS debe FROM casas c JOIN pagos p ON p.casa_id = c.id WHERE p.estado = 'pendiente' GROUP BY c.dueno HAVING SUM(p.monto) > 50 ORDER BY debe DESC",
        'La bóveda se abre de par en par. Data Vault es tuyo.',
        {
          hints: [
            'Une, filtra pendientes, agrupa, filtra la suma, ordena.',
            "WHERE p.estado = 'pendiente' … HAVING SUM(p.monto) > 50",
          ],
        },
      ),
    ),
  ],
);

export const D10 = district(
  10,
  'Protocol Avenue',
  'HTTP y REST',
  190,
  'nova',
  'La avenida por donde los sistemas se hablan. Hay modales, códigos y formas de contestar.',
  [
    level(
      'Cartas entre sistemas',
      'Los sistemas se mandan cartas: qué quieren, a qué dirección y con qué adentro. Casi siempre en JSON.',
      'JSON guarda datos en texto: nombres con comillas dobles, y valores que son texto, número, true, false, null, lista u objeto.',
      'const carta = { zona: "sur", focos: 4 };\nJSON.stringify(carta)\n// {"zona":"sur","focos":4}',
      js(
        'Escribe leer(texto): convierte el JSON en objeto y devuelve su zona en mayúsculas.',
        'function leer(texto) {\n  return texto;\n}',
        'function leer(texto) {\n  const carta = JSON.parse(texto);\n  return carta.zona.toUpperCase();\n}',
        { sur: 'leer(\'{"zona":"sur","focos":4}\')', norte: 'leer(\'{"zona":"norte"}\')' },
        'La primera carta cruza la avenida.',
        { hints: ['Al revés de stringify es parse.', 'JSON.parse(texto).zona'] },
      ),
      bug(
        'Este JSON no se puede leer. Toca la línea.',
        'json',
        '{\n  "zona": "sur",\n  "encendida": true,\n  \'focos\': 4,\n  "tecnico": null\n}',
        4,
        'Esa es válida. Fíjate en las comillas.',
        'En JSON las comillas siempre son dobles.',
      ),
    ),
    level(
      'Verbos y números',
      'Pides una lámpara y te contestan 404. No es grosería: es un número que dice qué pasó.',
      'GET lee, POST crea, PUT reemplaza, PATCH cambia una parte y DELETE borra. 2xx salió bien, 4xx te equivocaste tú, 5xx falló el servidor.',
      'curl -X DELETE https://api.city/focos/9\n# 204: borrado, sin nada que contar',
      term(
        'Habla con la API usando curl. La dirección es https://api.city/lamparas',
        [
          [
            'Pide todas las lámparas',
            /^curl( -X GET)? ['"]?https:\/\/api\.city\/lamparas\/?['"]?$/,
            'curl https://api.city/lamparas',
            '200 OK\n[{"id":1,"zona":"sur"},{"id":2,"zona":"norte"}]',
          ],
          [
            'Pide solo la lámpara 2',
            /^curl( -X GET)? ['"]?https:\/\/api\.city\/lamparas\/2['"]?$/,
            'curl https://api.city/lamparas/2',
            '200 OK\n{"id":2,"zona":"norte"}',
          ],
          [
            'Borra la lámpara 2',
            /^curl (-X DELETE|--request DELETE) ['"]?https:\/\/api\.city\/lamparas\/2['"]?$|^curl ['"]?https:\/\/api\.city\/lamparas\/2['"]? (-X|--request) DELETE$/,
            'curl -X DELETE https://api.city/lamparas/2',
            '204 No Content',
          ],
        ],
        'Pedir, leer, borrar. La avenida contesta.',
        { hints: ['Sin -X, curl hace un GET.', 'Para borrar: curl -X DELETE y la dirección.'] },
      ),
      js(
        'Devuelve el código correcto: 404 si no hay lámpara, 403 si no es tuya, 200 si todo está bien.',
        'function codigo(lampara, usuario) {\n  return 200;\n}',
        'function codigo(lampara, usuario) {\n  if (!lampara) return 404;\n  if (lampara.dueno !== usuario) return 403;\n  return 200;\n}',
        {
          'no existe': 'codigo(null, "ana")',
          'es de otra persona': 'codigo({ dueno: "beto" }, "ana")',
          'es mía': 'codigo({ dueno: "ana" }, "ana")',
        },
        'Cada puerta contesta con el número justo.',
        { hints: ['Primero revisa si existe.', 'if (!lampara) return 404;'] },
      ),
    ),
    level(
      'Buenas direcciones',
      'Hay una dirección que se llama /dameLasLamparasPorFavor. Tenemos que hablar de eso.',
      'En REST la dirección nombra una cosa, en plural, y el verbo dice qué hacer. Lo que pertenece a otra cosa va detrás de ella.',
      'GET  /zonas/3/focos     los focos de la zona 3\nPOST /zonas/3/focos     agregar uno',
      pick(
        '¿Cómo pides los reportes de la lámpara 7?',
        'GET /lamparas/7/reportes',
        [
          ['GET /obtenerReportes?lampara=7', 'El verbo ya es GET: no hace falta repetirlo en la dirección.'],
          ['POST /lamparas/7/reportes', 'POST es para crear un reporte nuevo.'],
        ],
        'La dirección se lee sola: lámparas, la 7, sus reportes.',
      ),
      js(
        'Escribe rutas(verbo, camino). GET /lamparas → listar, POST /lamparas → crear, GET /lamparas/7 → ver 7, y lo demás → 404.',
        'function rutas(verbo, camino) {\n  const partes = camino.split("/").filter((p) => p);\n  return "404";\n}',
        'function rutas(verbo, camino) {\n  const partes = camino.split("/").filter((p) => p);\n  if (partes[0] !== "lamparas") return "404";\n  if (partes.length === 1 && verbo === "GET") return "listar";\n  if (partes.length === 1 && verbo === "POST") return "crear";\n  if (partes.length === 2 && verbo === "GET") return `ver ${partes[1]}`;\n  return "404";\n}',
        {
          'GET /lamparas': 'rutas("GET", "/lamparas")',
          'POST /lamparas': 'rutas("POST", "/lamparas")',
          'GET /lamparas/7': 'rutas("GET", "/lamparas/7")',
          'GET /gatos': 'rutas("GET", "/gatos")',
        },
        'Cada carta llega a su ventanilla.',
        {
          hints: ['partes es ["lamparas"] o ["lamparas", "7"].', 'Con partes.length distingues la lista de una sola.'],
        },
      ),
    ),
    level(
      'No, y por qué',
      '«Error». Nada más. Eso contestaba el sistema. ¿Error de qué, criatura?',
      'Al validar, junta todos los problemas y contéstalos de una vez, con el campo y la razón. El código es 400: los datos venían mal.',
      '{ "error": "Datos incompletos",\n  "campos": { "color": "Falta el color" } }',
      js(
        'Valida una lámpara y devuelve la lista de campos con problema: zona vacía o que falta; watts que no es número mayor que 0.',
        'function problemas(datos) {\n  const malos = [];\n  return malos;\n}',
        'function problemas(datos) {\n  const malos = [];\n  if (!datos.zona || !datos.zona.trim()) malos.push("zona");\n  if (typeof datos.watts !== "number" || datos.watts <= 0) malos.push("watts");\n  return malos;\n}',
        {
          'todo bien': 'problemas({ zona: "sur", watts: 60 })',
          'sin zona': 'problemas({ watts: 60 })',
          espacios: 'problemas({ zona: "  ", watts: 60 })',
          'todo mal': 'problemas({ zona: "", watts: "60" })',
          'watts en 0': 'problemas({ zona: "sur", watts: 0 })',
        },
        'Ahora el «no» viene con instrucciones.',
        { hints: ['!datos.zona cubre que falte y que esté vacía.', 'typeof datos.watts !== "number"'] },
      ),
      pick(
        'La base de datos se cayó. ¿Qué le contestas a quien preguntó?',
        '503 y un mensaje sin detalles internos',
        [
          ['400: datos incorrectos', 'Los datos estaban bien. La falla es nuestra.'],
          ['500 con el error completo de la base', 'Le estarías contando a cualquiera cómo está hecho por dentro.'],
        ],
        'Quien usa el sistema sabe que puede reintentar. El detalle se queda en el registro.',
      ),
    ),
    level(
      'De veinte en veinte',
      'Alguien pidió «todas las lámparas». Son dos millones. La avenida se detuvo.',
      'Paginar es contestar por partes: cuál página y cuántas por página. Los filtros van después del ? en la dirección.',
      'GET /focos?color=rojo&pagina=2&tam=20',
      js(
        'Escribe pagina(lista, n, tam): devuelve los elementos de la página n, que empieza en 1.',
        'function pagina(lista, n, tam) {\n  return lista;\n}',
        'function pagina(lista, n, tam) {\n  const inicio = (n - 1) * tam;\n  return lista.slice(inicio, inicio + tam);\n}',
        {
          'la primera': 'pagina([1, 2, 3, 4, 5], 1, 2)',
          'la segunda': 'pagina([1, 2, 3, 4, 5], 2, 2)',
          'la última': 'pagina([1, 2, 3, 4, 5], 3, 2)',
          'más allá': 'pagina([1, 2, 3], 9, 2)',
        },
        'Veinte por veinte, la avenida vuelve a moverse.',
        { hints: ['La página 1 empieza en 0; la 2, en tam.', 'lista.slice(inicio, inicio + tam)'] },
      ),
      js(
        'Lee los filtros de una dirección: ?zona=sur&tam=20 se vuelve { zona: "sur", tam: "20" }. Sin filtros, un objeto vacío.',
        'function filtros(url) {\n  const r = {};\n  return r;\n}',
        'function filtros(url) {\n  const r = {};\n  const cola = url.split("?")[1];\n  if (!cola) return r;\n  for (const par of cola.split("&")) {\n    const [k, v] = par.split("=");\n    r[k] = v;\n  }\n  return r;\n}',
        {
          'dos filtros': 'filtros("/focos?zona=sur&tam=20")',
          uno: 'filtros("/focos?zona=norte")',
          ninguno: 'filtros("/focos")',
        },
        'Cada quien recibe solo lo que pidió.',
        { hints: ['Separa por ?, luego por &, luego por =.', 'r[k] = v;'] },
      ),
    ),
    level(
      'Un contrato por escrito',
      'El equipo de la app y el del servidor no se hablan. Un papel firmado lo arregla. Este va por tu cuenta.',
      'OpenAPI describe una API en un archivo: caminos, verbos, qué recibe y qué contesta. De ahí salen la documentación y las pruebas.',
      'paths:\n  /focos:\n    get:\n      responses:\n        "200": { description: Lista de focos }',
      gap(
        'Describe cómo ver una lámpara por su id.',
        'yaml',
        'paths:\n  /lamparas/___:\n    ___:\n      parameters:\n        - name: id\n          in: ___\n          required: true\n      responses:\n        "200": { description: La lámpara }\n        "___": { description: No existe }',
        [['{id}'], ['get', /^get$/i], ['path', /^path$/i], ['404']],
        'El contrato está firmado. Ya nadie adivina.',
        { hints: ['El id va entre llaves en la dirección.', 'Un dato que viaja en la dirección está «in: path».'] },
      ),
      js(
        'Escribe el servidor completo: atender(pedido) con GET y POST a /lamparas. Devuelve { codigo, cuerpo }.',
        'const lamparas = [];\nfunction atender(pedido) {\n  // GET: 200 y la lista\n  // POST sin zona: 400 y "Falta la zona"\n  // POST bien: la guarda y contesta 201 con ella\n  // lo demás: 404 y null\n}',
        'const lamparas = [];\nfunction atender(pedido) {\n  const { verbo, camino, cuerpo } = pedido;\n  if (camino !== "/lamparas") return { codigo: 404, cuerpo: null };\n  if (verbo === "GET") return { codigo: 200, cuerpo: lamparas };\n  if (verbo === "POST") {\n    if (!cuerpo || !cuerpo.zona) return { codigo: 400, cuerpo: "Falta la zona" };\n    lamparas.push(cuerpo);\n    return { codigo: 201, cuerpo: cuerpo };\n  }\n  return { codigo: 404, cuerpo: null };\n}',
        {
          crear: 'JSON.stringify(atender({ verbo: "POST", camino: "/lamparas", cuerpo: { zona: "sur" } }))',
          'sin zona': 'JSON.stringify(atender({ verbo: "POST", camino: "/lamparas", cuerpo: {} }))',
          'crear y listar':
            'atender({ verbo: "POST", camino: "/lamparas", cuerpo: { zona: "sur" } }).codigo + JSON.stringify(atender({ verbo: "GET", camino: "/lamparas" }))',
          'otra calle': 'JSON.stringify(atender({ verbo: "GET", camino: "/gatos" }))',
        },
        'La avenida entera se enciende, carta por carta.',
        { hints: ['Revisa primero el camino, luego el verbo.', '201 significa «creado».'] },
      ),
    ),
  ],
);

export const D11 = district(
  11,
  'Spring Corporation',
  'Spring Boot',
  100,
  'eco',
  'Una torre de oficinas donde todo está conectado y nadie sabe quién conecta qué. Se llama Spring.',
  [
    level(
      'La recepción',
      'Cuarenta pisos y una sola puerta. En Spring también: una clase arranca todo lo demás.',
      '@SpringBootApplication marca la clase que arranca. Spring revisa su paquete y los de abajo, y prepara lo que encuentra.',
      '@SpringBootApplication\npublic class CafeApp {\n  public static void main(String[] args) {\n    SpringApplication.run(CafeApp.class, args);\n  }\n}',
      gap(
        'Completa la clase que enciende la torre.',
        'java',
        '@___\npublic class TorreApp {\n  public static void ___(String[] args) {\n    SpringApplication.___(TorreApp.class, args);\n  }\n}',
        [['SpringBootApplication'], ['main'], ['run']],
        'Las luces del lobby se encienden solas, piso por piso.',
      ),
      pick(
        'TorreApp vive en city.torre. Un controlador en city.cafe no responde. ¿Por qué?',
        'Spring solo revisa city.torre y lo que hay debajo',
        [
          ['Le falta un main', 'Solo la aplicación lleva main, no cada clase.'],
          ['Los controladores van en el mismo archivo', 'Pueden ir en cualquier paquete que Spring revise.'],
        ],
        'La clase que arranca va en el paquete de más arriba. Así ve toda la torre.',
      ),
    ),
    level(
      'Quién conecta a quién',
      'Cada oficina compraba su propia cafetera. Ahora una sola, y quien la necesita la pide.',
      'Inyectar es recibir lo que necesitas en el constructor en vez de crearlo con new. Spring busca la pieza y te la entrega.',
      '@Service\nclass Avisos {\n  private final Correo correo;\n  Avisos(Correo correo) { this.correo = correo; }\n}',
      java(
        'Reporte crea su propio Reloj, y así no se puede probar. Haz que lo reciba en el constructor.',
        'class Reporte {\n  private final Reloj reloj = new RelojReal();\n  String firmar() {\n    return "Firmado a las " + reloj.hora();\n  }\n}',
        'class Reporte {\n  private final Reloj reloj;\n  Reporte(Reloj reloj) {\n    this.reloj = reloj;\n  }\n  String firmar() {\n    return "Firmado a las " + reloj.hora();\n  }\n}',
        {
          'reloj de mentira': 'new Reporte(() -> "02:17").firmar()',
          'otro reloj': 'new Reporte(() -> "08:00").firmar()',
        },
        'Una sola cafetera para toda la torre. Y buen café.',
        {
          before:
            'interface Reloj { String hora(); }\nclass RelojReal implements Reloj {\n  public String hora() { return "ahora"; }\n}',
          hints: ['Quita el new y agrega un constructor.', 'Reporte(Reloj reloj) { this.reloj = reloj; }'],
        },
      ),
      bug(
        'Spring no encuentra Bitacora y la torre no arranca. Toca la línea donde falta algo.',
        'java',
        '@Service\nclass Turnos {\n  private final Bitacora bitacora;\n  Turnos(Bitacora bitacora) { this.bitacora = bitacora; }\n}\n\nclass Bitacora {\n  void anotar(String s) { }\n}',
        7,
        'Esa está bien. ¿Cuál de las dos clases no se presentó con Spring?',
        'A Bitacora le falta @Component o @Service. Sin eso, Spring no sabe que existe.',
      ),
    ),
    level(
      'La ventanilla',
      'La ventanilla recibe a la gente, entiende qué pide y pasa el recado. No hace el trabajo de atrás.',
      '@RestController contesta con datos. @GetMapping y @PostMapping unen una dirección con un método. @PathVariable toma un pedazo de la dirección.',
      '@GetMapping("/focos")\nList<Foco> todos() {\n  return servicio.todos();\n}',
      gap(
        'Completa la ventanilla que muestra un piso.',
        'java',
        '@___\n@RequestMapping("/pisos")\nclass PisoController {\n  @___("/{numero}")\n  Piso ver(@___ int numero) {\n    return servicio.buscar(numero);\n  }\n}',
        [['RestController'], ['GetMapping'], ['PathVariable']],
        'La ventanilla abre. Hay fila, pero avanza.',
        { hints: ['El número viene dentro de la dirección.', '@PathVariable int numero'] },
      ),
      gap(
        'Ahora para dar de alta un piso: los datos vienen en el cuerpo y se contesta 201.',
        'java',
        '@___\n@ResponseStatus(HttpStatus.___)\nPiso crear(@___ NuevoPiso datos) {\n  return servicio.crear(datos);\n}',
        [
          ['PostMapping', /^PostMapping(\("?\/?"?\))?$/],
          ['CREATED'],
          ['RequestBody', /^(Valid @)?RequestBody( @Valid)?$/],
        ],
        'Piso 41, recién inaugurado.',
      ),
    ),
    level(
      'Cada piso, lo suyo',
      'En esta torre el recepcionista hacía cuentas, cobraba y barría. No duró.',
      'Controlador: habla HTTP. Servicio: decide las reglas. Repositorio: guarda. Un DTO lleva solo los datos que deben salir.',
      'record FocoDto(int id, String color) { }\n// sin el costo, que es asunto interno',
      java(
        'Convierte una Persona en PersonaDto sin que salga la clave.',
        'PersonaDto aDto(Persona p) {\n  return null;\n}',
        'PersonaDto aDto(Persona p) {\n  return new PersonaDto(p.nombre(), p.piso());\n}',
        { Nova: 'aDto(new Persona("Nova", 12, "luna7"))', Bit: 'aDto(new Persona("Bit", 3, "calcetin"))' },
        'Sale el nombre y el piso. La clave se queda adentro.',
        {
          before:
            'record Persona(String nombre, int piso, String clave) { }\nrecord PersonaDto(String nombre, int piso) { }',
          hints: ['Crea un PersonaDto con lo que sí puede salir.', 'new PersonaDto(p.nombre(), p.piso())'],
        },
      ),
      pick(
        '«Nadie puede reservar más de 3 salas.» ¿Dónde va esa regla?',
        'En el servicio',
        [
          ['En el controlador', 'Si mañana se reserva desde otra parte, la regla no estaría.'],
          ['En la página web', 'Ayuda a la gente, pero cualquiera puede saltarse la página.'],
        ],
        'La regla vive en un lugar, y todos pasan por ahí.',
      ),
    ),
    level(
      'Revisar en la puerta',
      'Entró un registro sin nombre, con edad de −4 y correo «jaja». La puerta lo dejó pasar.',
      'Con @Valid, Spring revisa las reglas escritas en el DTO antes de llegar a tu código. Si algo falla, contesta 400.',
      'record NuevoFoco(\n  @NotBlank String color,\n  @Positive int watts\n) { }',
      gap(
        'Escribe las reglas: nombre que no esté vacío, correo válido, edad de 18 o más.',
        'java',
        'record Registro(\n  @___ String nombre,\n  @___ String correo,\n  @___(18) int edad\n) { }\n\n@PostMapping\nvoid alta(@___ @RequestBody Registro r) { }',
        [['NotBlank'], ['Email', /^(NotBlank @)?Email$/], ['Min'], ['Valid', 'Validated']],
        '«Jaja» se queda afuera, con una explicación.',
        { hints: ['Vacío o puros espacios: NotBlank.', 'Sin @Valid, las reglas no se revisan.'] },
      ),
      java(
        'Spring usa esto por dentro. Escríbelo a mano: devuelve los errores separados por coma, en el orden nombre, edad. Vacío si todo está bien.',
        'String errores(String nombre, int edad) {\n  return "";\n}',
        'String errores(String nombre, int edad) {\n  List<String> e = new ArrayList<>();\n  if (nombre == null || nombre.isBlank()) e.add("nombre");\n  if (edad < 18) e.add("edad");\n  return String.join(",", e);\n}',
        {
          'todo mal': 'errores("  ", -4)',
          'sin nombre': 'errores(null, 30)',
          menor: 'errores("Sol", 17)',
          bien: 'errores("Ana", 18)',
        },
        'Sabes qué hace la magia. Ya no es magia.',
        { hints: ['Revisa null antes de llamar a isBlank().', 'nombre == null || nombre.isBlank()'] },
      ),
    ),
    level(
      'Un traje para cada ocasión',
      'Las pruebas le mandaron correos a la gente de verdad. A las tres de la mañana. Yo sé de eso.',
      'La configuración vive fuera del código. Un perfil elige cuál usar: dev en tu equipo, prod en la ciudad. Las claves llegan por variables de entorno.',
      'correo:\n  activo: false\n  clave: ${CORREO_CLAVE}',
      gap(
        'En producción: el correo sí se envía, la clave viene del entorno (DB_CLAVE) y el registro no muestra detalles de más.',
        'yaml',
        '# application-___.yml\ncorreo:\n  activo: ___\nspring:\n  datasource:\n    password: ___\nlogging:\n  level:\n    root: ___',
        [
          ['prod', 'produccion', 'production'],
          ['true'],
          ['${DB_CLAVE}', '"${DB_CLAVE}"'],
          ['INFO', 'WARN', /^(info|warn)$/i],
        ],
        'Cada ambiente con su traje. Spring Corporation abre a las nueve.',
        { hints: ['El nombre del archivo lleva el perfil.', '${DB_CLAVE} lee una variable de entorno.'] },
      ),
      pick(
        'Un compañero subió la clave de la base al repositorio y luego la borró. ¿Qué falta?',
        'Cambiar la clave: sigue en el historial',
        [
          ['Nada, ya no está', 'Git recuerda todas las versiones. Cualquiera puede ir atrás.'],
          ['Hacer privado el repositorio', 'Quien ya la copió, la tiene.'],
        ],
        'Una clave que se vio, se cambia. Siempre. Este va por mi experiencia.',
      ),
    ),
  ],
);

const T = [
  `CREATE TABLE facturas (id INTEGER PRIMARY KEY, empresa TEXT NOT NULL, folio TEXT NOT NULL, total INTEGER NOT NULL); INSERT INTO facturas VALUES (1,'lumen','L-1',500),(2,'torre','T-1',900),(3,'lumen','L-2',120),(4,'lumen','L-3',80),(5,'metro','M-1',300),(6,'lumen','L-4',640);`,
  `CREATE TABLE facturas (id INTEGER PRIMARY KEY, empresa TEXT NOT NULL, folio TEXT NOT NULL, total INTEGER NOT NULL); INSERT INTO facturas VALUES (1,'torre','T-9',10),(2,'lumen','L-7',70),(3,'lumen','L-8',990),(4,'lumen','L-9',15),(5,'lumen','L-10',400);`,
  `CREATE TABLE facturas (id INTEGER PRIMARY KEY, empresa TEXT NOT NULL, folio TEXT NOT NULL, total INTEGER NOT NULL); INSERT INTO facturas VALUES (1,'lumen','L-5',33),(2,'metro','M-4',44),(3,'metro','M-5',55),(4,'lumen','L-6',66),(5,'torre','T-2',77);`,
];
export const D12 = district(
  12,
  'Persistence Network',
  'JPA y seguridad',
  0,
  'nova',
  'Cables bajo tierra que unen el código con los datos. Y a cada empresa con lo suyo, solo lo suyo.',
  [
    level(
      'Clases que son tablas',
      'De un lado hay objetos, del otro filas. Alguien tiene que traducir, y no quiero ser yo.',
      'JPA une una clase con una tabla. @Entity la marca, @Id es su llave, @ManyToOne dice «muchos de estos pertenecen a uno de aquellos».',
      '@Entity\nclass Zona {\n  @Id @GeneratedValue Long id;\n  String nombre;\n}',
      gap(
        'Una Casa pertenece a una Zona, y una zona tiene muchas casas.',
        'java',
        '@___\nclass Casa {\n  @___ @GeneratedValue Long id;\n  @Column(nullable = ___) String dueno;\n  @___(fetch = FetchType.LAZY)\n  Zona zona;\n}',
        [['Entity'], ['Id'], ['false'], ['ManyToOne']],
        'Objetos y filas hablan por el mismo cable.',
        { hints: ['Muchas casas, una zona.', 'nullable = false hace obligatorio el dueño.'] },
      ),
      pick(
        '¿En qué tabla queda guardada la relación?',
        'En casas, con una columna zona_id',
        [
          ['En zonas, con una lista de casas', 'Una columna no guarda listas. Quien es «muchos» guarda la llave.'],
          ['En las dos, por seguridad', 'Dos copias del mismo dato terminan por no coincidir.'],
        ],
        'Es la llave foránea de siempre. JPA solo la escribe por ti.',
      ),
    ),
    level(
      'El repositorio',
      'Pides «facturas por empresa» y Spring escribe la consulta con solo leer el nombre del método. Da un poco de miedo.',
      'Un repositorio es una interfaz. Con JpaRepository ya trae guardar, buscar y borrar. findBy + campo arma una consulta sola.',
      'interface FocoRepo extends JpaRepository<Foco, Long> {\n  List<Foco> findByColor(String color);\n}',
      gap(
        'Repositorio de facturas: buscar por empresa y saber si ya existe un folio.',
        'java',
        'interface FacturaRepo extends ___<Factura, Long> {\n  List<Factura> ___(String empresa);\n  boolean ___(String folio);\n}',
        [['JpaRepository'], ['findByEmpresa', 'findAllByEmpresa'], ['existsByFolio']],
        'Tres líneas y la red ya sabe buscar.',
        { hints: ['findBy + el nombre del campo.', 'Para sí o no: existsBy…'] },
      ),
      sql(
        '¿Qué SQL escribiría Spring para findByEmpresaOrderByTotalDesc("lumen")? Muestra folio y total.',
        'facturas',
        T,
        "SELECT folio, total FROM facturas WHERE empresa = 'lumen' ORDER BY total DESC",
        'Debajo de la magia sigue estando tu SQL.',
        {
          hints: [
            'Lee el nombre por partes: by empresa, order by total desc.',
            "WHERE empresa = 'lumen' ORDER BY total DESC",
          ],
        },
      ),
    ),
    level(
      'A prueba de apagones',
      'Se guardó la factura pero no el cobro. ¿Te suena? En Java también pasa.',
      '@Transactional envuelve un método: si termina bien se guarda todo; si lanza una excepción que no revisas, se deshace todo.',
      '@Transactional\npublic void mover(Long de, Long a) {\n  restar(de);\n  sumar(a);\n}',
      java(
        'Simula la transacción: si cobrar falla, la cuenta debe quedar como estaba y el error debe seguir su camino.',
        'void pagar(Cuenta c, int monto) {\n  c.saldo -= monto;\n  cobrar(monto);\n}',
        'void pagar(Cuenta c, int monto) {\n  int antes = c.saldo;\n  try {\n    c.saldo -= monto;\n    cobrar(monto);\n  } catch (RuntimeException e) {\n    c.saldo = antes;\n    throw e;\n  }\n}',
        { 'paga 30': 'probar(100, 30)', 'falla con 500': 'probar(1000, 500)' },
        'Se va la luz y las cuentas siguen cuadrando.',
        {
          before:
            'class Cuenta { int saldo; Cuenta(int s) { saldo = s; } }\nvoid cobrar(int monto) {\n  if (monto > 100) throw new IllegalStateException("sin línea");\n}',
          after:
            'String probar(int saldo, int monto) {\n  Cuenta c = new Cuenta(saldo);\n  try {\n    pagar(c, monto);\n    return "saldo " + c.saldo;\n  } catch (RuntimeException e) {\n    return e.getMessage() + ", saldo " + c.saldo;\n  }\n}',
          hints: ['Guarda el saldo antes de tocarlo.', 'En el catch: c.saldo = antes; y throw e;'],
        },
      ),
      bug(
        'Aquí se cobra pero nunca se deshace. Toca la línea que rompe la transacción.',
        'java',
        '@Transactional\npublic void pagar(Long id) {\n  facturas.marcarPagada(id);\n  try {\n    banco.cobrar(id);\n  } catch (RuntimeException e) {\n    log.warn("falló el cobro");\n  }\n}',
        6,
        'Esa está bien. ¿Quién se queda con el error y no le avisa a Spring?',
        'El catch se traga el error: Spring cree que todo salió bien y guarda. Hay que volver a lanzarlo.',
      ),
    ),
    level(
      'Mil viajes por un café',
      'Para mostrar cien facturas el sistema hacía ciento una consultas. Una por la lista y una por cada empresa.',
      'Ese es el problema N+1. Se arregla trayendo lo relacionado en la misma consulta con JOIN FETCH, y pidiendo por páginas.',
      '@Query("select z from Zona z join fetch z.focos")\nList<Zona> conFocos();',
      gap(
        'Trae las facturas con su empresa en una sola consulta, y por páginas.',
        'java',
        '@Query("select f from Factura f ___ f.empresa")\nList<Factura> conEmpresa();\n\nPage<Factura> findByEmpresaId(Long id, ___ pagina);\n\n// página 1 (la primera), de 20 en 20\nrepo.findByEmpresaId(7L, PageRequest.of(___, ___));',
        [['join fetch', /^(left )?join fetch$/i], ['Pageable'], ['0'], ['20']],
        'De ciento un viajes a uno. El cable se enfría.',
        { hints: ['PageRequest empieza a contar en 0.', 'El parámetro se llama Pageable.'] },
      ),
      sql(
        'Ahora la misma idea en SQL: la segunda página de facturas de lumen, de dos en dos. Muestra id y folio, ordenadas por id.',
        'facturas',
        T,
        "SELECT id, folio FROM facturas WHERE empresa = 'lumen' ORDER BY id LIMIT 2 OFFSET 2",
        'LIMIT y OFFSET: eso es una página por dentro.',
        { hints: ['LIMIT dice cuántas; OFFSET, cuántas saltar.', 'LIMIT 2 OFFSET 2'] },
      ),
    ),
    level(
      '¿Quién eres?',
      'La red dejaba entrar a quien dijera «soy Nova». Yo digo muchas cosas.',
      'Autenticar es comprobar quién eres. La contraseña se guarda como huella con BCrypt; un token firmado demuestra que ya entraste, y vence.',
      'String huella = encoder.encode(clave);\nencoder.matches(clave, huella)   // true',
      java(
        'Revisa un token: sirve si la firma es buena y no ha vencido. Si falta el token, no sirve.',
        'boolean valido(Token t, long ahora) {\n  return true;\n}',
        'boolean valido(Token t, long ahora) {\n  if (t == null) return false;\n  return t.firmaOk() && t.vence() > ahora;\n}',
        {
          bueno: 'valido(new Token("ana", 500, true), 100)',
          vencido: 'valido(new Token("ana", 50, true), 100)',
          'firma falsa': 'valido(new Token("nova", 500, false), 100)',
          'sin token': 'valido(null, 100)',
        },
        'Decir «soy Nova» ya no basta. Ni para Nova.',
        {
          before: 'record Token(String usuario, long vence, boolean firmaOk) { }',
          hints: ['Revisa null antes que nada.', 't.firmaOk() && t.vence() > ahora'],
        },
      ),
      pick(
        '¿Qué no debe ir nunca dentro de un token JWT?',
        'La contraseña o datos privados: cualquiera puede leerlo',
        [
          ['La fecha en que vence', 'Esa sí va, y es importante.'],
          ['El identificador de la persona', 'Sí va: para eso existe.'],
        ],
        'Un JWT va firmado, no cifrado: no se puede cambiar, pero sí leer.',
      ),
    ),
    level(
      '¿Y qué puedes hacer?',
      'La empresa Lumen vio las facturas de la Torre cambiando un número en la dirección. Este va por tu cuenta.',
      'Autorizar es decidir qué puede hacer cada quien. El dueño del dato sale de la sesión, nunca de lo que mande quien pregunta.',
      '@PreAuthorize("hasRole(\'ADMIN\')")\n@DeleteMapping("/{id}")\nvoid borrar(@PathVariable Long id) { }',
      java(
        'Busca la factura solo si es de la empresa de la sesión. Si no existe o es ajena, contesta igual: lanza NoSuchElementException con No encontrada.',
        'Factura buscar(List<Factura> todas, int id, String miEmpresa) {\n  return todas.stream()\n    .filter(f -> f.id() == id)\n    .findFirst()\n    .orElseThrow(() -> new NoSuchElementException("No encontrada"));\n}',
        'Factura buscar(List<Factura> todas, int id, String miEmpresa) {\n  return todas.stream()\n    .filter(f -> f.id() == id && f.empresa().equals(miEmpresa))\n    .findFirst()\n    .orElseThrow(() -> new NoSuchElementException("No encontrada"));\n}',
        { 'la mía': 'ver(1, "lumen")', 'la ajena': 'ver(2, "lumen")', 'no existe': 'ver(9, "lumen")' },
        'Cada empresa ve su propia luz, y nada más.',
        {
          before: 'record Factura(int id, String empresa, int total) { }',
          after:
            'List<Factura> F = List.of(new Factura(1, "lumen", 500), new Factura(2, "torre", 900));\nString ver(int id, String e) {\n  try {\n    return "total " + buscar(F, id, e).total();\n  } catch (NoSuchElementException x) {\n    return x.getMessage();\n  }\n}',
          hints: ['Al filtro le falta una condición.', 'f.empresa().equals(miEmpresa)'],
        },
      ),
      bug(
        'Por aquí se puede colar una inyección. Toca la línea.',
        'java',
        'String buscar(String folio) {\n  String sql = "select total from facturas"\n    + " where empresa = ?"\n    + " and folio = \'" + folio + "\'";\n  return db.query(sql, sesion.empresa());\n}',
        4,
        'Esa usa un parámetro o no toca datos ajenos. Busca texto pegado a mano.',
        'El folio se pegaba al texto de la consulta. Va como ? igual que la empresa. Persistence Network, en línea.',
      ),
    ),
  ],
);
