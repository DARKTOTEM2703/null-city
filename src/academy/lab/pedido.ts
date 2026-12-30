// Laboratorio L1 «El pedido que llegó dos veces». Todo es inventado: la tienda, los avisos y los identificadores.
// Es práctica: la solución viaja en el paquete web, como la de los retos de distrito; nada de esto acredita dominio.
import type { CodeTask, PickTask } from '../types';

export const INCIDENTE =
  'Papelería La Grapa (tienda ficticia) reporta: «El pedido P-204 salió dos veces del almacén. El cliente pagó una sola vez».';

export const LOG = [
  '10:00:01 recibido evento=evt_demo_01 tipo=pago.confirmado pedido=P-203 intento=1',
  '10:00:02 entrega  pedido=P-203 respuesta=200 (0.4 s)',
  '10:04:10 recibido evento=evt_demo_02 tipo=pago.confirmado pedido=P-204 intento=1',
  '10:04:41 entrega  pedido=P-204 respuesta=200 (31 s, el proveedor ya había cortado a los 30 s)',
  '10:09:41 recibido evento=evt_demo_02 tipo=pago.confirmado pedido=P-204 intento=2',
  '10:09:42 entrega  pedido=P-204 respuesta=200 (0.3 s)',
  '10:12:05 recibido evento=evt_demo_03 tipo=pago.confirmado pedido=P-205 intento=1',
  '10:12:06 entrega  pedido=P-205 respuesta=200 (0.5 s)',
];

export const TABLA = {
  columns: ['id', 'pedido', 'enviado'],
  rows: [
    ['1', 'P-203', '10:00:02'],
    ['2', 'P-204', '10:04:41'],
    ['3', 'P-204', '10:09:42'],
    ['4', 'P-205', '10:12:06'],
  ],
  note: 'Tabla entregas. Llave primaria: id (consecutivo). No hay ninguna otra restricción.',
};

export const MANEJADOR = `String recibir(String evento, String pedido, Set<String> procesados, Almacen almacen) {
  if (!almacen.entregar(pedido)) return "500";
  return "200";
}`;

/** Causa y, aparte, la línea del registro que la prueba. */
export const CAUSAS: [texto: string, replica: string][] = [
  [
    'El proveedor reenvió el mismo aviso y el manejador entrega cada vez que lo recibe',
    'La causa se sostiene. Ahora marca la línea que la prueba.',
  ],
  [
    'El cliente pagó dos veces',
    'Dos pagos serían dos avisos distintos. Compara los identificadores de evento de P-204.',
  ],
  [
    'La base duplicó el renglón al guardar',
    'La tabla solo guarda lo que se le pide. Mira cuántas veces se le pidió guardar, y por qué.',
  ],
  [
    'Los avisos llegaron en desorden',
    'El orden del registro es consistente. Fíjate en qué se repite, no en qué se adelantó.',
  ],
];
export const CAUSA = 0;
export const PRUEBA = 4;

export const juzgarHipotesis = (causa: number, linea: number): { ok: boolean; say: string } =>
  causa !== CAUSA
    ? { ok: false, say: CAUSAS[causa][1] }
    : linea !== PRUEBA
      ? {
          ok: false,
          say: 'La causa se sostiene, pero esa línea no la prueba: busca dónde se ve que el aviso ya había llegado.',
        }
      : { ok: true, say: 'Mismo evento, intento 2: el reintento es normal y el manejador no estaba preparado.' };

export const CODIGO: CodeTask = {
  k: 'code',
  lang: 'java',
  task: 'Haz idempotente a recibir: cada evento se entrega una sola vez. Contesta "200" si quedó hecho y "500" si el almacén falla, para que el proveedor reintente.',
  before: `class Almacen {
  List<String> salidas = new ArrayList<>();
  int fallas = 0;
  boolean entregar(String pedido) {
    if (fallas > 0) { fallas--; return false; }
    salidas.add(pedido);
    return true;
  }
}`,
  start: MANEJADOR,
  ref: `String recibir(String evento, String pedido, Set<String> procesados, Almacen almacen) {
  if (procesados.contains(evento)) return "200";
  if (!almacen.entregar(pedido)) return "500";
  procesados.add(evento);
  return "200";
}`,
  after: `String probar(int fallas, String... avisos) {
  Set<String> procesados = new HashSet<>();
  Almacen almacen = new Almacen();
  almacen.fallas = fallas;
  String respuestas = "";
  for (String a : avisos) {
    String[] p = a.split(" ");
    respuestas += " " + recibir(p[0], p[1], procesados, almacen);
  }
  return almacen.salidas + respuestas;
}`,
  cases: [
    { label: 'un aviso', call: 'probar(0, "e1 P-1")' },
    { label: 'repetido', call: 'probar(0, "e1 P-1", "e1 P-1", "e1 P-1")' },
    { label: 'fuera de orden', call: 'probar(0, "e2 P-2", "e1 P-1", "e2 P-2")' },
    { label: 'dos pagos legítimos', call: 'probar(0, "e1 P-1", "e2 P-2")' },
    { label: 'almacén caído', call: 'probar(1, "e1 P-1", "e1 P-1", "e1 P-1")' },
  ],
  win: 'Cada pago sale una vez, y lo que falló se puede reintentar.',
};

export const PRODUCCION: PickTask = {
  k: 'pick',
  task: 'En producción hay dos instancias del servidor y se reinician. ¿Dónde guardas los eventos procesados?',
  options: [
    ['En una tabla con el id del evento único, escrita en la misma transacción que registra la entrega'],
    [
      'En el Set en memoria, con synchronized',
      'synchronized ordena los hilos de un proceso. La otra instancia no lo ve y un reinicio lo borra.',
    ],
    [
      'En una tabla: primero SELECT y, si no está, INSERT, sin restricción única',
      'Dos peticiones simultáneas pueden leer «no está» antes de que cualquiera inserte.',
    ],
    [
      'En la tabla, confirmando el id antes de empezar la entrega, en otra transacción',
      'Si el proceso muere en medio, el id queda marcado y el pedido nunca sale.',
    ],
  ],
  ok: 0,
  win: 'La restricción única decide quién llegó primero, aunque haya dos instancias.',
};

/** De dónde mirar a un ejemplo de otro problema. Ninguna trae la respuesta de este. */
export const PISTAS = [
  'Compara en el registro las dos entregas de P-204: ¿qué campos son iguales y cuál cambia?',
  'Un proveedor de avisos reintenta cuando no recibe respuesta a tiempo. Lo que se busca es idempotencia: repetir no cambia el resultado.',
  'Reconoce el aviso por su identificador. Si ya quedó hecho, contesta sin repetir el trabajo. Márcalo como hecho solo cuando de verdad salió bien.',
  'if (ya está ___) return ___;\nif (falla la entrega) return ___;\nrecordar ___;\nreturn "200";',
  'Otro problema, una sola bienvenida por cuenta:\nif (saludados.contains(cuenta)) return;\nif (correo.enviar(cuenta)) saludados.add(cuenta);',
];

export const RETRO = [
  'Contestar tarde también es fallar: el proveedor reintenta. Contesta rápido y deja el trabajo lento para después.',
  'Ignorar avisos cercanos en el tiempo no sirve: el reintento llegó cinco minutos después.',
  'Marcar antes de entregar pierde el pedido si la entrega falla.',
  'La memoria basta para practicar la lógica. En producción hace falta la restricción única en la base.',
  'Una transacción no deshace lo que pasa fuera de la base (el almacén físico): ahí se registra el envío pendiente y otro proceso lo ejecuta, también de forma idempotente.',
];
