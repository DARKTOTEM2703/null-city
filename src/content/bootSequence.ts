export type ActivityKind = 'write' | 'rebuild' | 'debug' | 'predict' | 'transfer';
export type BootActivity = {
  kind: ActivityKind;
  title: string;
  instruction: string;
  starter?: string;
  prediction?: boolean;
};
export type BootLevel = {
  id: string;
  title: string;
  mission: string;
  englishBand: 'A1' | 'A2';
  concepts: string[];
  explanation: string;
  example: string;
  activities: BootActivity[];
  hints: string[];
  english: { term: string; translation: string; dialogue: string }[];
  worldEffect: string;
  reward: string;
  roles: { owner: string; guest: string };
};

export const bootSequence: BootLevel[] = [
  {
    id: 'D01-N1',
    englishBand: 'A1',
    title: 'El primer mensaje',
    mission:
      'La terminal del callejón perdió su programa de arranque. Escribe la estructura mínima de una aplicación y haz que salude a la ciudad.',
    concepts: ['class', 'main', 'llaves', 'punto y coma', 'System.out.println'],
    explanation:
      'Un programa es una lista de instrucciones. Java necesita una clase llamada Main y comienza a leer desde main. Las llaves muestran dónde empieza y termina cada parte. `System.out.println` enseña un mensaje y baja a la siguiente línea. No hace falta comprender todas las palabras de la firma de main en el primer intento.',
    example:
      '// Punto de entrada de la aplicación\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Hola, Boot Sequence!");\n    }\n}',
    activities: [
      {
        kind: 'write',
        title: 'Escritura desde cero',
        instruction:
          'En un archivo vacío, crea la clase pública Main, su método main y muestra “Hola, Boot Sequence!”.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstruye la estructura',
        instruction: 'Reescribe el ejemplo sin consultarlo. Incluye clase, método principal, llaves y salida.',
      },
      {
        kind: 'debug',
        title: 'Repara el arranque',
        instruction: 'Corrige el código hasta que la clase compile; explica qué delimitador faltaba.',
        starter:
          'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Terminal lista")\n  }\n',
      },
      {
        kind: 'predict',
        title: 'Predice antes de correr',
        instruction: 'Escribe la salida exacta y luego reconstruye el programa que la produce.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Mensaje para otra terminal',
        instruction:
          'Crea otro programa desde cero que muestre dos líneas: el nombre de tu agente y “Conexión segura”.',
      },
    ],
    hints: [
      'Comienza por `public class Main {` y cierra la llave al final.',
      'El método principal vive dentro de la clase.',
      'Revisa la pareja de llaves y el punto y coma de cada instrucción.',
    ],
    english: [
      { term: 'source code', translation: 'código fuente', dialogue: 'The terminal needs source code.' },
      { term: 'run', translation: 'ejecutar', dialogue: 'Run the program to start the signal.' },
    ],
    worldEffect:
      'La terminal residencial recibe un mensaje de arranque cuando la solución supere compilación y pruebas.',
    reward: 'Insignia: Primera señal',
    roles: {
      owner: 'Programador/a: escribe el arranque.',
      guest: 'Revisor/a: predice la salida y revisa llaves y punto y coma.',
    },
  },
  {
    id: 'D01-N2',
    englishBand: 'A1',
    title: 'Datos para el relé',
    mission:
      'El relé enciende, pero no conoce su energía ni temperatura. Declara variables, una constante y tipos adecuados.',
    concepts: ['int', 'double', 'String', 'final', 'inicialización'],
    explanation:
      'Una variable es como una cajita con etiqueta. La etiqueta explica qué guardamos. `int` acepta números enteros, `double` acepta números con decimales y `String` guarda texto. Primero elegimos el tipo, luego el nombre y después el valor.',
    example:
      '// Cada tipo representa un dato distinto\npublic class Main {\n    public static void main(String[] args) {\n        int energia = 3;\n        double temperatura = 21.5;\n        final String SECTOR = "Boot Sequence";\n        System.out.println("energia=" + energia);\n        System.out.println("temperatura=" + temperatura);\n        System.out.println("sector=" + SECTOR);\n    }\n}',
    activities: [
      {
        kind: 'write',
        title: 'Escritura desde cero',
        instruction:
          'Declara int energia=3, double temperatura=21.5 y una constante String sector. Imprime cada valor con su etiqueta.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstruye las declaraciones',
        instruction: 'Escribe de memoria el ejemplo comentado y marca cuál valor no debe cambiar.',
      },
      {
        kind: 'debug',
        title: 'Repara los tipos',
        instruction:
          'Corrige las declaraciones para que el texto no se asigne a un entero y la constante se inicialice.',
        starter: 'int energia = "3";\nfinal double temperatura;\nString sector = 21.5;',
      },
      {
        kind: 'predict',
        title: 'Predice el valor',
        instruction:
          'Predice las tres líneas de salida de las variables mostradas en el ejemplo. Después escribe el programa.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Estado del dispositivo',
        instruction:
          'Agrega una variable boolean conectado y una constante con el nombre del relé; imprime ambos datos sin cambiar los tipos.',
      },
    ],
    hints: [
      'Asocia cada dato con un tipo que lo pueda representar.',
      '`final` debe recibir un valor al declararse.',
      'Para unir etiquetas y variables con texto, usa el operador `+`.',
    ],
    english: [
      { term: 'variable', translation: 'variable', dialogue: 'Store the energy in a variable.' },
      { term: 'constant', translation: 'constante', dialogue: 'The sector name is a constant.' },
      { term: 'integer', translation: 'número entero', dialogue: 'Three is an integer.' },
    ],
    worldEffect: 'Los indicadores del dispositivo muestran energía y temperatura correctas.',
    reward: 'Componente: Célula de energía',
    roles: {
      owner: 'Revisor/a: identifica el tipo de cada dato.',
      guest: 'Programador/a: declara e imprime variables.',
    },
  },
  {
    id: 'D01-N3',
    englishBand: 'A1',
    title: 'Energía y conversiones',
    mission:
      'El generador calcula mal la energía restante. Corrige la operación y convierte la división entera a decimal.',
    concepts: ['+', '-', '*', '/', '%', 'cast', 'división entera'],
    explanation:
      'Los operadores son signos que hacen cuentas: `+` suma, `-` resta, `*` multiplica, `/` divide y `%` muestra lo que sobra. Dos int se dividen sin decimales. Para conservarlos convertimos uno a double antes de dividir. No dividimos entre cero.',
    example:
      '// El cast conserva la parte decimal\nint energia = 17;\nint consumo = 5;\nint restante = energia - consumo;\ndouble tasa = (double) energia / consumo;\nSystem.out.println("restante=" + restante);\nSystem.out.println("tasa=" + tasa);',
    activities: [
      {
        kind: 'write',
        title: 'Escritura desde cero',
        instruction:
          'Usa energia=17 y consumo=5. Imprime su suma y su división entera; después convierte energia a double antes de dividir para conservar decimales.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstruye la expresión',
        instruction:
          'Escribe una expresión para energía restante y otra para tasa decimal. Explica por qué el cast va antes de dividir.',
      },
      {
        kind: 'debug',
        title: 'Corrige la división',
        instruction:
          'Repara el cálculo para conservar decimales con 8 y 3. Explica qué entrada no permitirías porque causa una división por cero; aquí no necesitas programar esa validación.',
        starter: 'int energia = 8;\nint consumo = 3;\ndouble tasa = energia / consumo;\nSystem.out.println(tasa);',
      },
      {
        kind: 'predict',
        title: 'Predice los resultados',
        instruction: 'Para 17 y 5, predice suma=22 y división=3.4 antes de escribir el programa.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Calcula una reparación',
        instruction:
          'Cambia los números por 8 y 3. Calcula el restante y compara el resultado con tu predicción. No uses Scanner ni condiciones: todavía no los necesitamos para esta práctica.',
      },
    ],
    hints: [
      'Lee cada número como int si el ejercicio lo pide.',
      'En Java, `int / int` trunca el decimal.',
      'Para división decimal, usa `double division = (double) a / b;`. Deja el caso de divisor cero para el ejercicio de integración.',
    ],
    english: [
      { term: 'operator', translation: 'operador', dialogue: 'Check the division operator.' },
      { term: 'remainder', translation: 'residuo', dialogue: 'The percent sign returns the remainder.' },
      { term: 'cast', translation: 'conversión de tipo', dialogue: 'Cast one number before division.' },
    ],
    worldEffect: 'El generador marca energía restante con un valor calculado, no escrito a mano.',
    reward: 'Herramienta: Probador de circuitos',
    roles: {
      owner: 'Programador/a: implementa el cálculo.',
      guest: 'Revisor/a: propone casos límite y comprueba el cast.',
    },
  },
  {
    id: 'D01-N4',
    englishBand: 'A2',
    title: 'Mensajes en la lluvia',
    mission:
      'Los letreros del barrio llegan con formatos distintos. Normaliza el texto para que el equipo lea el estado del sistema.',
    concepts: ['String', 'length()', 'toUpperCase', 'concatenación', 'Locale.ROOT'],
    explanation:
      'String representa texto, como una palabra o una frase. Con el punto podemos pedirle una acción: `length()` cuenta el texto y `toUpperCase()` produce una copia en mayúsculas. `+` puede unir dos partes. El texto original no cambia; guardamos el resultado en otra variable.',
    example:
      '// String es inmutable: guarda el resultado\nString mensaje = "Neon azul";\nString normalizado = mensaje.toUpperCase(Locale.ROOT);\nSystem.out.println("longitud=" + mensaje.length());\nSystem.out.println("mayusculas=" + normalizado);',
    activities: [
      {
        kind: 'write',
        title: 'Escritura desde cero',
        instruction: 'Lee una línea de texto y muestra su longitud y una copia en mayúsculas usando Locale.ROOT.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstruye el formato',
        instruction: 'Reescribe el ejemplo y agrega una tercera salida con el texto entre corchetes.',
      },
      {
        kind: 'debug',
        title: 'Repara la normalización',
        instruction: 'Corrige el método y guarda el texto transformado en una nueva variable.',
        starter: 'String mensaje = "Neon azul";\nmensaje.toUpperCase();\nSystem.out.println("mayusculas=" + mensaje);',
      },
      {
        kind: 'predict',
        title: 'Predice la longitud',
        instruction: 'Antes de programar, predice length() para “¡Hola!” y explica por qué el resultado es 6.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Formato de alerta',
        instruction: 'Lee un nombre de dispositivo y presenta “ALERTA: <NOMBRE>” con la etiqueta en mayúsculas.',
      },
    ],
    hints: [
      'Guarda el resultado de toUpperCase; String no cambia en el lugar.',
      'Usa `Locale.ROOT` para resultados previsibles.',
      '`nextLine()` permite leer una frase con espacios.',
    ],
    english: [
      { term: 'string', translation: 'cadena de texto', dialogue: 'The device sends a string.' },
      { term: 'length', translation: 'longitud', dialogue: 'Check the message length.' },
      { term: 'uppercase', translation: 'mayúsculas', dialogue: 'Display the warning in uppercase.' },
    ],
    worldEffect: 'Los letreros muestran alertas uniformes y fáciles de leer.',
    reward: 'Filtro: Lector de señales',
    roles: { owner: 'Revisor/a: predice longitud y salida.', guest: 'Programador/a: normaliza las cadenas.' },
  },
  {
    id: 'D01-N5',
    englishBand: 'A2',
    title: 'Consola de operaciones',
    mission:
      'Una operadora debe ingresar su nombre y la energía disponible para solicitar una reparación. La consola es la única vía de entrada.',
    concepts: ['Scanner', 'nextLine', 'nextInt', 'System.out', 'entrada', 'salida'],
    explanation:
      'Scanner es una herramienta para leer lo que escribe la persona. `System.in` representa la entrada del teclado. `nextLine()` recibe una línea de texto con espacios; `nextInt()` recibe un número entero. `System.out.println` muestra una respuesta. Primero practicamos leer; después combinamos las llamadas.',
    example:
      '// Scanner lee desde la consola\nScanner scanner = new Scanner(System.in);\nString agente = scanner.nextLine();\nint energia = scanner.nextInt();\nSystem.out.println("Hola, " + agente);\nSystem.out.println("energia=" + energia);',
    activities: [
      {
        kind: 'write',
        title: 'Escritura desde cero',
        instruction: 'Crea Scanner, lee un nombre y un entero de energía, y muestra ambos en dos líneas claras.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstruye entrada y salida',
        instruction: 'Reescribe el ejemplo sin mirar y explica qué dato lee cada llamada de Scanner.',
      },
      {
        kind: 'debug',
        title: 'Repara la lectura',
        instruction: 'Corrige el programa para leer primero una frase completa y luego un número.',
        starter:
          'Scanner scanner = new Scanner(System.in);\nint energia = scanner.nextInt();\nString agente = scanner.nextLine();\nSystem.out.println("Hola, " + agente);',
      },
      {
        kind: 'predict',
        title: 'Predice lo que leerá Scanner',
        instruction: 'Con entrada “Kai Neo” y luego 27, predice qué devuelve nextLine y qué devuelve nextInt.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Solicitud de mantenimiento',
        instruction:
          'Lee nombre, dispositivo y energía; devuelve un resumen con los tres valores sin perder los espacios del nombre.',
      },
    ],
    hints: [
      'Importa `java.util.Scanner`.',
      'Usa `new Scanner(System.in)` y conserva el objeto en una variable.',
      'Usa `nextLine()` para nombres con espacios; revisa el salto de línea después de nextInt.',
    ],
    english: [
      { term: 'input', translation: 'entrada', dialogue: 'Enter your name.' },
      { term: 'output', translation: 'salida', dialogue: 'The console prints the result.' },
      { term: 'console', translation: 'consola', dialogue: 'Read the energy from the console.' },
    ],
    worldEffect: 'La consola identifica al operador y transmite el estado real del dispositivo.',
    reward: 'Credencial: Operador de terminal',
    roles: {
      owner: 'Programador/a: construye la lectura.',
      guest: 'Revisor/a: comprueba el caso de un nombre con espacios.',
    },
  },
  {
    id: 'D01-N6',
    englishBand: 'A2',
    title: 'Reactivar el relé',
    mission:
      'El relé central sigue apagado. En pareja, calculen la energía, validen el umbral y devuelvan el dispositivo a operación.',
    concepts: [
      'estructura Java',
      'variables y constantes',
      'operadores y cast',
      'Strings',
      'Scanner',
      'System.out',
      'prueba de casos límite',
    ],
    explanation:
      'Aquí juntamos lo visto: leer datos, guardarlos con nombres claros, restar y mostrar una respuesta amable. Primero predecimos el resultado con números pequeños; después probamos una variante distinta. No hay calificación automática ni una respuesta única memorizada.',
    example:
      '// La puerta solo abre si queda energía\nint restante = energia - costo;\nString estado = restante > 0 ? "activo" : "sin energia";\nSystem.out.println("Agente=" + agente);\nSystem.out.println("energia=" + restante);\nSystem.out.println("rele=" + estado);',
    activities: [
      {
        kind: 'write',
        title: 'Construcción individual',
        instruction:
          'Desde Main vacío, lee nombre, energía y costo. Calcula restante, imprime el agente, el valor y el estado del relé.',
      },
      {
        kind: 'rebuild',
        title: 'Reconstrucción por memoria',
        instruction:
          'Reescribe la solución sin consultar el ejemplo. Incluye validación de energía y mensajes distintos.',
      },
      {
        kind: 'debug',
        title: 'Repara el último intento',
        instruction: 'Corrige errores de lectura, división/tipos y comparación. Conserva nombres claros.',
        starter:
          'int restante = energia + costo;\nString estado = restante >= 0 ? "activo" : "sin energia";\nSystem.out.println(estado)',
      },
      {
        kind: 'predict',
        title: 'Predice tres recorridos',
        instruction: 'Antes de escribir, predice la salida para 10−3, 4−4 y 3−8.',
        prediction: true,
      },
      {
        kind: 'transfer',
        title: 'Caso nuevo de otro barrio',
        instruction:
          'Adapta el programa a una puerta que consume energía. Prueba nombre con espacios, energía cero y costo mayor que energía.',
      },
    ],
    hints: [
      'Reparte primero las entradas entre variables.',
      'Escribe la fórmula de energía restante y comprueba el límite > 0.',
      'El caso de energía igual al costo deja restante 0 y el relé sin energía.',
    ],
    english: [
      { term: 'repair', translation: 'reparar', dialogue: 'Repair the relay.' },
      { term: 'review', translation: 'revisar', dialogue: 'Review the test cases before we run.' },
      { term: 'access granted', translation: 'acceso concedido', dialogue: 'Access granted when energy is available.' },
    ],
    worldEffect:
      'Solo una compilación y validación real puede animar el relé, desbloquear la puerta cooperativa y entregar la recompensa.',
    reward: 'Recompensa: Llave del distrito 01',
    roles: {
      owner: 'Nivel impar: operador/a programa. Nivel par: operador/a revisa.',
      guest: 'Alterna el rol opuesto; cada jugador debe explicar y resolver una variante individual.',
    },
  },
];

export const activityLabel: Record<ActivityKind, string> = {
  write: 'ESCRITURA DESDE CERO',
  rebuild: 'RECONSTRUCCIÓN',
  debug: 'DEPURACIÓN',
  predict: 'PREDICCIÓN',
  transfer: 'TRANSFERENCIA',
};
