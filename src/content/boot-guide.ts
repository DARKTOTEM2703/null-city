export type WalkthroughStep = { title: string; code: string; explanation: string; notice: string; output?: string };
export type SyntaxCard = { token: string; meaning: string; example: string };
export type BootGuide = {
  steps: WalkthroughStep[];
  symbols: SyntaxCard[];
  warmup: string;
  variant: string;
  pairPrompt: string;
  selfCheck: string[];
};

// Recorridos escritos a mano para enseñar la ejecución; no leen ni ejecutan el editor del estudiante.
export const bootGuides: Record<string, BootGuide> = {
  'D01-N1': {
    steps: [
      {
        title: '1 · La clase es el sobre',
        code: 'public class Main {',
        explanation:
          'Java guarda instrucciones dentro de una clase. Por ahora, piensa en Main como el nombre del sobre donde guardamos el programa.',
        notice: 'El archivo se llama Main.java y la clase pública Main; ambos nombres deben coincidir.',
      },
      {
        title: '2 · El punto de entrada',
        code: 'public static void main(String[] args) {',
        explanation:
          'Cuando inicia el programa, Java busca este método llamado main. Al principio memoriza la forma completa; más adelante entenderás cada palabra.',
        notice: 'El método vive dentro de la clase, entre sus llaves.',
      },
      {
        title: '3 · Una instrucción',
        code: 'System.out.println("Hola");',
        explanation:
          'println muestra lo que está entre comillas y después baja a una nueva línea. El punto y coma indica que esta instrucción terminó.',
        notice: 'Las comillas delimitan texto; no aparecen en la salida.',
      },
      {
        title: '4 · Seguir las llaves',
        code: '}  // fin de main\n}  // fin de Main',
        explanation:
          'Cerramos primero el bloque que abrimos al declarar main y después el bloque de la clase. Cada llave que abre necesita su pareja.',
        notice: 'Java lee las líneas en orden: entra a main, muestra Hola y termina.',
        output: 'Hola',
      },
    ],
    symbols: [
      {
        token: 'class',
        meaning: 'Palabra reservada: declara que vas a crear una clase.',
        example: 'class Main { ... }',
      },
      {
        token: 'main',
        meaning: 'Nombre especial que Java busca para comenzar un programa.',
        example: 'public static void main(String[] args)',
      },
      {
        token: 'public',
        meaning: 'Palabra reservada que hace visible una clase o método.',
        example: 'public class Main',
      },
      {
        token: 'static',
        meaning: 'Palabra reservada de la forma de entrada que Java busca.',
        example: 'static void main(...)',
      },
      { token: 'void', meaning: 'Indica que main no devuelve un valor.', example: 'public static void main(...)' },
      { token: 'String', meaning: 'Tipo de dato que representa texto.', example: 'String nombre' },
      { token: '[]', meaning: 'Los corchetes indican que puede llegar una lista de valores.', example: 'String[]' },
      {
        token: 'args',
        meaning: 'Nombre usado para la lista de argumentos que recibe el programa.',
        example: 'String[] args',
      },
      { token: 'Main', meaning: 'Nombre de esta clase; debe coincidir con Main.java.', example: 'public class Main' },
      {
        token: '//',
        meaning: 'Todo lo que sigue en esta línea es un comentario para personas.',
        example: '// punto de entrada',
      },
      { token: '{ }', meaning: 'Abren y cierran un bloque de código.', example: 'main() { ... }' },
      { token: '( )', meaning: 'Agrupan los datos que recibe o usa una instrucción.', example: 'println("Hola")' },
      { token: '" "', meaning: 'Marcan dónde empieza y termina un texto.', example: '"Terminal lista"' },
      { token: ';', meaning: 'Cierra una instrucción Java.', example: 'System.out.println("Listo");' },
      {
        token: 'System.out',
        meaning: 'Parte de Java que representa la salida hacia la consola.',
        example: 'System.out.println("Listo")',
      },
      { token: '.', meaning: 'Une el nombre de un objeto con una acción o propiedad.', example: 'System.out' },
      { token: 'println', meaning: 'Muestra el mensaje y pasa a la línea siguiente.', example: 'println("Listo")' },
    ],
    warmup:
      'Cambia solo el texto de println para que la terminal diga “Terminal lista”. No copies el programa completo.',
    variant: 'Ahora muestra dos mensajes, cada uno en su propia línea.',
    pairPrompt:
      'Una persona dicta qué debe decir la terminal; la otra escribe solo la llamada println. Después intercambien roles.',
    selfCheck: [
      '¿El texto tiene comillas?',
      '¿La instrucción termina con punto y coma?',
      '¿Puedo explicar para qué sirve cada llave?',
    ],
  },
  'D01-N2': {
    steps: [
      {
        title: '1 · Un dato tiene un tipo',
        code: 'int energia = 3;',
        explanation: 'int significa número entero. Aquí guardamos el número 3 con el nombre energia.',
        notice: 'A la izquierda está la etiqueta y el nombre; a la derecha, el valor.',
      },
      {
        title: '2 · Guardar texto',
        code: 'String sector = "Boot Sequence";',
        explanation: 'String sirve para guardar texto. Las comillas muestran dónde empieza y termina el valor escrito.',
        notice: 'String empieza con mayúscula porque es el nombre de una clase de Java.',
      },
      {
        title: '3 · Mostrar un dato',
        code: 'System.out.println(energia);',
        explanation: 'Al imprimir energia sin comillas, Java busca el valor guardado en la variable.',
        notice: 'La variable contiene 3, así que la consola muestra el número 3.',
        output: '3',
      },
      {
        title: '4 · Unir texto y valor',
        code: 'System.out.println("Sector: " + sector);',
        explanation: 'El signo + puede unir texto con el contenido de una variable.',
        notice: 'Primero aparece Sector: y después el valor guardado en sector.',
        output: 'Sector: Boot Sequence',
      },
    ],
    symbols: [
      { token: 'int', meaning: 'Tipo para números enteros, sin parte decimal.', example: 'int vidas = 2;' },
      {
        token: 'double',
        meaning: 'Tipo para números que pueden tener parte decimal.',
        example: 'double temperatura = 21.5;',
      },
      { token: 'String', meaning: 'Tipo para guardar texto.', example: 'String nombre = "Ada";' },
      {
        token: '=',
        meaning: 'Asigna el valor de la derecha a la variable de la izquierda.',
        example: 'int energia = 3;',
      },
      { token: ';', meaning: 'Termina esta instrucción.', example: 'int energia = 3;' },
      {
        token: 'final',
        meaning: 'Palabra reservada que indica que ese nombre no se reasigna.',
        example: 'final int MAX = 10;',
      },
    ],
    warmup: 'Declara una variable int llamada llaves y guárdale el número 2. Luego imprímela.',
    variant: 'Cambia el tipo a double y guarda 2.5. ¿Por qué ya no sirve int?',
    pairPrompt:
      'Quien revisa pregunta qué tipo usaría para “neón”, 4 y 2.5. Quien programa explica cada elección; luego cambien.',
    selfCheck: [
      '¿El tipo representa el dato?',
      '¿El nombre explica qué guardé?',
      '¿Distinguí un nombre de variable de un texto entre comillas?',
    ],
  },
  'D01-N3': {
    steps: [
      {
        title: '1 · Guardar dos cantidades',
        code: 'int energia = 8;\nint consumo = 3;',
        explanation:
          'Cada línea crea una variable entera. Imagina dos fichas con sus nombres: energia contiene 8 y consumo contiene 3.',
        notice: 'Todavía no hemos hecho ninguna cuenta.',
      },
      {
        title: '2 · Restar',
        code: 'int restante = energia - consumo;',
        explanation: 'El signo menos resta el consumo a la energía. Java reemplaza los nombres por sus valores: 8 - 3.',
        notice: 'restante recibe 5.',
        output: 'restante = 5',
      },
      {
        title: '3 · División entera',
        code: 'int partes = energia / consumo;',
        explanation:
          'Con dos enteros, la división también da un entero. 8 dividido entre 3 es 2 y sobran 2; la parte decimal se descarta.',
        notice: 'No redondea: elimina todo lo que queda después del punto.',
        output: 'partes = 2',
      },
      {
        title: '4 · Convertir antes de dividir',
        code: 'double tasa = (double) energia / consumo;',
        explanation:
          '(double) convierte energia a un tipo que conserva decimales antes de dividir. Los paréntesis agrupan el nombre del tipo.',
        notice: 'La tasa es aproximadamente 2.6667. Comprueba que consumo no sea cero.',
        output: 'tasa ≈ 2.6667',
      },
    ],
    symbols: [
      { token: '+', meaning: 'Suma dos cantidades.', example: 'int total = 2 + 3;' },
      { token: '-', meaning: 'Resta la cantidad de la derecha a la izquierda.', example: '8 - 3' },
      { token: '*', meaning: 'Multiplica.', example: '4 * 2' },
      { token: '/', meaning: 'Divide; entre enteros, conserva solo la parte entera.', example: '8 / 3 da 2' },
      { token: '%', meaning: 'Obtiene el residuo de una división entera.', example: '8 % 3 da 2' },
      {
        token: '(double)',
        meaning: 'Conversión: trata ese valor como número decimal.',
        example: '(double) energia / consumo',
      },
      { token: 'int / int', meaning: 'La división de dos enteros descarta la parte decimal.', example: '8 / 3 da 2' },
    ],
    warmup: 'Escribe una sola línea que calcule restante con energia=8 y consumo=3.',
    variant: 'Prueba 3 y 8. Predice el resultado antes de escribir la resta.',
    pairPrompt:
      'La persona revisora propone 8/3 y 8/0. La persona programadora explica qué pasa y cómo evitaría dividir entre cero.',
    selfCheck: ['¿Puedo calcular 8 - 3 sin Java?', '¿Sé por qué 8 / 3 como int da 2?', '¿Convierto antes de dividir?'],
  },
  'D01-N4': {
    steps: [
      {
        title: '1 · Crear un texto',
        code: 'String mensaje = "Neon azul";',
        explanation:
          'String guarda una secuencia de letras. El texto va entre comillas y queda asociado al nombre mensaje.',
        notice: 'Java diferencia mayúsculas: String inicia con S mayúscula.',
      },
      {
        title: '2 · Pedir una característica',
        code: 'int cantidad = mensaje.length();',
        explanation:
          'El punto permite pedirle algo al valor. length() pregunta cuántas unidades de texto contiene mensaje.',
        notice: 'Los paréntesis indican que llamamos a una acción llamada length.',
        output: 'cantidad = 9',
      },
      {
        title: '3 · Hacer una copia en mayúsculas',
        code: 'String alerta = mensaje.toUpperCase();',
        explanation:
          'toUpperCase devuelve una versión en mayúsculas. El texto original no se cambia; guardamos el resultado en alerta.',
        notice: 'Los métodos llevan punto, nombre y paréntesis.',
        output: 'alerta = NEON AZUL',
      },
      {
        title: '4 · Construir una frase',
        code: 'System.out.println("Aviso: " + alerta);',
        explanation: 'El signo + pega el texto “Aviso: ” con el contenido guardado en alerta.',
        notice: 'En programas profesionales se usa Locale.ROOT al normalizar para evitar diferencias de idioma.',
        output: 'Aviso: NEON AZUL',
      },
    ],
    symbols: [
      { token: 'String', meaning: 'Tipo de Java que representa texto.', example: 'String aviso = "Listo";' },
      { token: '" "', meaning: 'Comillas que delimitan el texto literal.', example: '"Neon azul"' },
      { token: '.', meaning: 'Accede a una función disponible en un objeto.', example: 'mensaje.length()' },
      {
        token: 'length()',
        meaning: 'Cuenta las letras y espacios; algunos emojis se cuentan como dos unidades en Java.',
        example: '"casa".length() da 4',
      },
      {
        token: 'toUpperCase()',
        meaning: 'Devuelve otra cadena con letras mayúsculas; el original no se modifica.',
        example: 'mensaje.toUpperCase()',
      },
      {
        token: 'Locale.ROOT',
        meaning: 'Regla estable para mayúsculas en programas profesionales, sin depender del idioma del dispositivo.',
        example: 'mensaje.toUpperCase(Locale.ROOT)',
      },
      { token: '+ ', meaning: 'Une dos textos o texto y valor.', example: '"Aviso: " + alerta' },
    ],
    warmup: 'Guarda la palabra “Luz” en una variable String y crea otra variable con su versión en mayúsculas.',
    variant: 'Usa “Luz cian”. ¿Cuántas unidades informa length()? Recuerda que el espacio también cuenta.',
    pairPrompt:
      'Una persona escribe “puerta abierta”; la otra predice la longitud y luego comprueban contando caracteres, incluido el espacio.',
    selfCheck: [
      '¿El texto literal usa comillas?',
      '¿Guardé el resultado del método en una variable?',
      '¿Conté el espacio dentro del texto?',
    ],
  },
  'D01-N5': {
    steps: [
      {
        title: '1 · Preparar la herramienta',
        code: 'import java.util.Scanner;',
        explanation: 'import le dice a Java que usaremos Scanner, una herramienta que viene en la biblioteca estándar.',
        notice: 'La línea import va antes de la clase y termina con punto y coma.',
      },
      {
        title: '2 · Conectar con la consola',
        code: 'Scanner entrada = new Scanner(System.in);',
        explanation:
          'new crea una herramienta Scanner. System.in significa “entrada del sistema”: lo que la persona escribe.',
        notice: 'entrada es el nombre que elegimos para esta herramienta.',
      },
      {
        title: '3 · Leer una línea completa',
        code: 'String nombre = entrada.nextLine();',
        explanation: 'nextLine espera a que la persona escriba una línea y presione Enter. Puede incluir espacios.',
        notice: 'Si escribes “Ada Lovelace”, el nombre conserva las dos palabras.',
        output: 'nombre = "Ada Lovelace"',
      },
      {
        title: '4 · Mostrar la respuesta',
        code: 'System.out.println("Hola, " + nombre);',
        explanation: 'La salida usa el nombre guardado. Primero se recibe la entrada; después se produce la salida.',
        notice: 'Entrada y salida son dos direcciones distintas de la consola.',
        output: 'Hola, Ada Lovelace',
      },
    ],
    symbols: [
      {
        token: 'import',
        meaning: 'Palabra reservada que permite usar una clase de otra biblioteca.',
        example: 'import java.util.Scanner;',
      },
      { token: 'new', meaning: 'Palabra reservada que crea un objeto.', example: 'new Scanner(System.in)' },
      { token: 'System.in', meaning: 'Fuente de entrada del teclado/consola.', example: 'new Scanner(System.in)' },
      {
        token: 'nextLine()',
        meaning: 'Lee el texto hasta que se presiona Enter.',
        example: 'String nombre = entrada.nextLine();',
      },
      {
        token: 'nextInt()',
        meaning: 'Lee un entero; al mezclarlo con nextLine hay que consumir el salto pendiente.',
        example: 'int energia = entrada.nextInt();',
      },
      {
        token: 'System.out',
        meaning: 'Lugar al que el programa envía sus respuestas.',
        example: 'System.out.println(energia)',
      },
      { token: 'println', meaning: 'Imprime un valor y termina la línea.', example: 'System.out.println(energia);' },
    ],
    warmup: 'Escribe solo la línea que lee un nombre completo en una variable String llamada nombre.',
    variant: 'Luego imprime un saludo que conserve todos los espacios del nombre.',
    pairPrompt:
      'Una persona dicta el nombre “Kai Neo” y la otra dice qué método leerá toda la frase. Intercambien teclado y revisión.',
    selfCheck: [
      '¿Creé Scanner una sola vez?',
      '¿Usé nextLine para texto con espacios?',
      '¿La entrada ocurre antes de usar el dato?',
    ],
  },
  'D01-N6': {
    steps: [
      {
        title: '1 · Preparar y recibir',
        code: 'import java.util.Scanner;\nScanner entrada = new Scanner(System.in);\nString agente = entrada.nextLine();\nint energia = entrada.nextInt();\nint costo = entrada.nextInt();',
        explanation:
          'Primero preparamos Scanner, como practicamos en el nivel anterior. Después leemos tres datos. Imagina que se escriben “Ada”, 10 y 3, cada uno en su línea.',
        notice: 'El nombre es texto; energía y costo son enteros.',
        output: 'agente="Ada", energia=10, costo=3',
      },
      {
        title: '2 · Calcular',
        code: 'int restante = energia - costo;',
        explanation: 'Restamos cuánto cuesta reparar del total disponible: 10 - 3.',
        notice: 'El resultado es 7. Primero calculamos; después decidimos.',
        output: 'restante = 7',
      },
      {
        title: '3 · Elegir un estado',
        code: 'String estado = restante > 0 ? "activo" : "sin energia";',
        explanation:
          'La condición pregunta si queda más de cero. El signo ? separa la respuesta verdadera y : la respuesta cuando no se cumple.',
        notice: 'Con restante=7, el estado será activo.',
        output: 'estado = activo',
      },
      {
        title: '4 · Producir un informe',
        code: 'System.out.println("Agente=" + agente);\nSystem.out.println("energia=" + restante);\nSystem.out.println("rele=" + estado);',
        explanation: 'Imprimimos tres líneas con los resultados calculados. Para 10 y 3, el relé queda activo.',
        notice: 'También prueba 3 y 8: restante negativo y estado sin energía.',
        output: 'Agente=Ada\nenergia=7\nrele=activo',
      },
    ],
    symbols: [
      { token: '>', meaning: 'Pregunta si el valor izquierdo es mayor que el derecho.', example: 'restante > 0' },
      {
        token: '?',
        meaning: 'Empieza el valor elegido cuando la condición es verdadera.',
        example: 'condicion ? "si" : "no"',
      },
      {
        token: ':',
        meaning: 'Separa el resultado alternativo de la condición.',
        example: 'restante > 0 ? "activo" : "apagado"',
      },
      {
        token: '=',
        meaning: 'Guarda el resultado calculado en una variable.',
        example: 'int restante = energia - costo;',
      },
      {
        token: 'nextLine()',
        meaning: 'Lee nombre completo, incluidos espacios.',
        example: 'String agente = entrada.nextLine();',
      },
    ],
    warmup: 'Con energía 10 y costo 3, escribe una línea que calcule cuánto queda.',
    variant: 'Cambia los datos a energía 3 y costo 8. Predice el informe antes de escribirlo.',
    pairPrompt:
      'Quien programa resuelve 10−3; quien revisa propone el caso 3−8. Cada quien explica por qué el relé queda en ese estado.',
    selfCheck: [
      '¿Puedo explicar cada dato de entrada?',
      '¿Calculé antes de elegir el estado?',
      '¿Probé el caso donde el costo supera la energía?',
    ],
  },
};
