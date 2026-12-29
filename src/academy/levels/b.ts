// Distritos 5 a 8: objetos, contratos y colecciones, Java moderno y algoritmos.
import { bug, district, gap, java, level, pick } from './make';

export const D5 = district(
  5,
  'Object Syndicate',
  'Objetos',
  22,
  'nova',
  'El taller donde se arman los robots de la ciudad. Los planos están, pero nadie los sigue.',
  [
    level(
      'El plano y el robot',
      'Tenemos el plano de un robot, pero ningún robot. El plano es la clase; el robot, el objeto.',
      'Una clase describe qué datos tiene algo y qué sabe hacer. Con new se construye un objeto a partir de ella.',
      'class Foco {\n  int watts;\n  boolean fuerte() { return watts > 50; }\n}\nFoco f = new Foco();\nf.watts = 60;',
      java(
        'Escribe la clase Robot con un nombre (String), una carga (int) y el método listo(), verdadero si la carga pasa de 20.',
        'class Robot {\n  \n}',
        'class Robot {\n  String nombre;\n  int carga;\n  boolean listo() {\n    return carga > 20;\n  }\n}',
        { nombre: 'r.nombre', 'con 80': 'r.listo()', 'con 20': 'q.listo()' },
        'El primer robot abre los ojos.',
        {
          after: 'Robot r = new Robot();\nr.nombre = "Bit";\nr.carga = 80;\nRobot q = new Robot();\nq.carga = 20;',
          hints: ['Los datos van directo entre las llaves de la clase.', 'boolean listo() { return carga > 20; }'],
        },
      ),
      pick(
        '¿Qué escribe este código?',
        '90',
        [
          ['50', 'b no es una copia: apunta al mismo robot que a.'],
          ['No compila', 'Compila. Dos variables pueden señalar el mismo objeto.'],
        ],
        'Copiar la variable no copia el robot. Son dos nombres para el mismo.',
        'Robot a = new Robot();\na.carga = 50;\nRobot b = a;\nb.carga = 90;\nSystem.out.println(a.carga);',
      ),
    ),
    level(
      'Nacer completo',
      'Ayer salió de la línea un robot sin nombre. Lloró todo el turno. Que no vuelva a pasar.',
      'El constructor se llama igual que la clase y corre al hacer new. this.x es el campo del objeto; x, el dato que llegó.',
      'class Foco {\n  int watts;\n  Foco(int watts) {\n    this.watts = watts;\n  }\n}',
      java(
        'Agrega un constructor que reciba nombre y carga.',
        'class Robot {\n  String nombre;\n  int carga;\n}',
        'class Robot {\n  String nombre;\n  int carga;\n  Robot(String nombre, int carga) {\n    this.nombre = nombre;\n    this.carga = carga;\n  }\n}',
        { 'su nombre': 'new Robot("Tuerca", 70).nombre', 'su carga': 'new Robot("Tuerca", 70).carga' },
        'Cada robot sale de la línea con nombre y energía.',
        { hints: ['No lleva tipo de regreso, ni siquiera void.', 'this.nombre = nombre;'] },
      ),
      bug(
        'Los robots siguen saliendo sin nombre. Toca la línea.',
        'java',
        'class Robot {\n  String nombre;\n  Robot(String nombre) {\n    nombre = nombre;\n  }\n}',
        4,
        'Esa está bien. ¿Dónde se guarda el nombre en el objeto?',
        'Se asignaba a sí mismo. Con this.nombre = nombre el dato sí llega al robot.',
      ),
    ),
    level(
      'No tocar adentro',
      'Alguien metió la mano y le puso carga de 900 a un robot. Tenemos un hoyo en el techo.',
      'private cierra un campo: solo la clase lo toca. Los demás usan métodos, que pueden revisar antes de cambiar algo.',
      'class Caja {\n  private int monedas;\n  int cuantas() { return monedas; }\n}',
      java(
        'Haz privada la carga y escribe cargar(int n), que la suma sin pasar de 100, y getCarga().',
        'class Robot {\n  int carga;\n  void cargar(int n) {\n    carga += n;\n  }\n  int getCarga() {\n    return carga;\n  }\n}',
        'class Robot {\n  private int carga;\n  void cargar(int n) {\n    carga += n;\n    if (carga > 100) carga = 100;\n  }\n  int getCarga() {\n    return carga;\n  }\n}',
        { 'suma 40': 'a.getCarga()', 'suma 900': 'b.getCarga()', 'dos veces': 'c.getCarga()' },
        'El techo está a salvo. Los robots, también.',
        {
          after:
            'Robot a = new Robot(); a.cargar(40);\nRobot b = new Robot(); b.cargar(900);\nRobot c = new Robot(); c.cargar(70); c.cargar(70);',
          must: [
            [
              /private\s+int\s+carga/,
              'El tope funciona, pero cualquiera puede saltárselo escribiendo en carga. Hazla private.',
            ],
          ],
          hints: ['Después de sumar, revisa si te pasaste.', 'private int carga;'],
        },
      ),
      pick(
        '¿Por qué no basta con pedirle a la gente que no toque la carga?',
        'Porque private lo impide antes de que el programa corra',
        [
          ['Porque private la guarda cifrada', 'No esconde el dato: limita desde qué código se puede usar.'],
          ['Porque así corre más rápido', 'La velocidad es la misma. Cambia quién puede equivocarse.'],
        ],
        'Una regla que revisa la máquina no se olvida a las tres de la mañana.',
      ),
    ),
    level(
      'Familias de robots',
      'El robot de limpieza hace todo lo que hace un robot, y además barre. No voy a copiar el plano entero.',
      'extends hereda los campos y métodos de otra clase. super(...) llama al constructor de la clase de la que vienes.',
      'class Lampara extends Foco {\n  Lampara() { super(40); }\n  String apagar() { return "clic"; }\n}',
      java(
        'Escribe Limpiador, que hereda de Robot, recibe un nombre y agrega barrer(): Tuerca barre',
        'class Limpiador {\n  \n}',
        'class Limpiador extends Robot {\n  Limpiador(String nombre) {\n    super(nombre);\n  }\n  String barrer() {\n    return nombre + " barre";\n  }\n}',
        { barre: 'new Limpiador("Tuerca").barrer()', 'saluda como robot': 'new Limpiador("Tuerca").saludar()' },
        'Barre y saluda. Saluda más de lo que barre.',
        {
          before:
            'class Robot {\n  protected String nombre;\n  Robot(String nombre) { this.nombre = nombre; }\n  String saludar() { return "Soy " + nombre; }\n}',
          hints: ['class Limpiador extends Robot', 'El constructor le pasa el nombre a Robot con super(nombre).'],
        },
      ),
      pick(
        'Un robot tiene una batería. ¿Batería debería heredar de Robot?',
        'No: el robot tiene una batería, no es una',
        [
          [
            'Sí, así comparten la carga',
            'Entonces la batería también podría saludar y barrer. Heredar es para «es un».',
          ],
          ['Sí, porque van juntas', 'Ir juntas es tener un campo de ese tipo.'],
        ],
        '«Es un» se hereda. «Tiene un» es un campo. Con esa pregunta se evitan muchos enredos.',
      ),
    ),
    level(
      'Cada quien a su modo',
      'Les digo «trabajen» y cada uno hace lo suyo. No tengo que saber de qué tipo es cada uno.',
      'Una clase hija puede reescribir un método con @Override. Al llamarlo, corre la versión del objeto que tienes enfrente.',
      'class Foco { String usar() { return "luz"; } }\nclass Neon extends Foco {\n  @Override String usar() { return "luz rosa"; }\n}',
      java(
        'Haz que Soldador y Pintor reescriban trabajar(): solda y pinta.',
        'class Soldador extends Robot { }\nclass Pintor extends Robot { }',
        'class Soldador extends Robot {\n  @Override String trabajar() { return "solda"; }\n}\nclass Pintor extends Robot {\n  @Override String trabajar() { return "pinta"; }\n}',
        {
          'toda la línea': 'turno(new Robot[]{new Soldador(), new Pintor(), new Robot()})',
          'solo pintores': 'turno(new Robot[]{new Pintor(), new Pintor()})',
        },
        'Una sola orden, y el taller entero se mueve.',
        {
          before:
            'class Robot {\n  String trabajar() { return "espera"; }\n}\nString turno(Robot[] linea) {\n  String s = "";\n  for (Robot r : linea) s += r.trabajar() + " ";\n  return s.trim();\n}',
          hints: [
            'El método se llama igual y recibe lo mismo que en Robot.',
            '@Override String trabajar() { return "solda"; }',
          ],
        },
      ),
      pick(
        'Llega un robot nuevo, Barrendero. ¿Qué cambias en turno()?',
        'Nada: solo escribes la clase Barrendero',
        [
          ['Un if más para reconocerlo', 'Si cada robot nuevo pide un if, el método no termina de crecer nunca.'],
          ['Le pasas el tipo como texto', 'Con el objeto basta: él sabe cómo trabajar.'],
        ],
        'Eso es polimorfismo: agregar sin tocar lo que ya funcionaba.',
      ),
    ),
    level(
      'El taller completo',
      'Arma el taller de verdad: contrata robots y dime cuántos están listos. Yo reviso el techo.',
      'Un modelo de dominio pone en clases las palabras de la gente que usa el sistema: taller, robot, turno. Cada clase cuida lo suyo.',
      'class Calle {\n  private List<Foco> focos = new ArrayList<>();\n  void poner(Foco f) { focos.add(f); }\n}',
      java(
        'Escribe Taller con contratar(Robot r) y listos(), que cuenta los robots cuyo listo() es verdadero.',
        'class Taller {\n  private List<Robot> robots = new ArrayList<>();\n}',
        'class Taller {\n  private List<Robot> robots = new ArrayList<>();\n  void contratar(Robot r) {\n    robots.add(r);\n  }\n  int listos() {\n    int n = 0;\n    for (Robot r : robots) {\n      if (r.listo()) n++;\n    }\n    return n;\n  }\n}',
        { vacío: 'new Taller().listos()', 'tres robots': 't.listos()' },
        'La línea completa enciende. Object Syndicate abre sus puertas.',
        {
          before:
            'class Robot {\n  private int carga;\n  Robot(int carga) { this.carga = carga; }\n  boolean listo() { return carga > 20; }\n}',
          after:
            'Taller t = new Taller();\nt.contratar(new Robot(80));\nt.contratar(new Robot(5));\nt.contratar(new Robot(21));',
          hints: ['add agrega a la lista.', 'Recorre robots y pregunta r.listo().'],
        },
      ),
      pick(
        '¿Quién debería decidir si un robot está listo?',
        'El propio Robot, con listo()',
        [
          ['El Taller, leyendo la carga', 'Entonces la regla viviría lejos del dato, y pronto habría dos versiones.'],
          ['Quien use el Taller', 'Cada quien pondría su número. Así llegamos al hoyo del techo.'],
        ],
        'La regla vive junto a los datos que cuida.',
      ),
    ),
  ],
);

export const D6 = district(
  6,
  'Black Library',
  'Contratos, errores y colecciones',
  288,
  'eco',
  'La biblioteca a oscuras. Aquí se guardaban las reglas que todos prometían cumplir.',
  [
    level(
      'El contrato',
      'Un contrato dice qué se cumple, no cómo. En esta biblioteca todos firmaban uno.',
      'Una interfaz lista los métodos que alguien promete tener. Con implements, una clase firma y escribe su versión.',
      'interface Sonoro {\n  String sonar();\n}\nclass Campana implements Sonoro {\n  public String sonar() { return "tin"; }\n}',
      java(
        'Libro y Revista deben firmar Prestable. dias() devuelve 14 para el libro y 3 para la revista.',
        'class Libro { }\nclass Revista { }',
        'class Libro implements Prestable {\n  public int dias() { return 14; }\n}\nclass Revista implements Prestable {\n  public int dias() { return 3; }\n}',
        {
          'los dos': 'total(List.of(new Libro(), new Revista()))',
          'tres libros': 'total(List.of(new Libro(), new Libro(), new Libro()))',
        },
        'Dos firmas y el mostrador vuelve a prestar.',
        {
          before:
            'interface Prestable {\n  int dias();\n}\nint total(List<Prestable> cosas) {\n  int s = 0;\n  for (Prestable p : cosas) s += p.dias();\n  return s;\n}',
          hints: ['class Libro implements Prestable', 'El método debe ser public.'],
        },
      ),
      pick(
        'total() recibe List<Prestable>. ¿Qué gana con eso?',
        'Sirve para cualquier cosa prestable, incluso las que aún no existen',
        [
          ['Que solo acepta libros', 'Al revés: acepta todo lo que firme el contrato.'],
          ['Que no hay que escribir dias()', 'Alguien tiene que escribirlo: cada clase que firma.'],
        ],
        'Depender del contrato y no de la clase deja lugar para lo que venga.',
      ),
    ),
    level(
      'A medio escribir',
      'Un libro a medio escribir no se presta. Pero sirve de molde para los demás.',
      'Una clase abstracta no se puede crear con new. Trae partes terminadas y deja otras para sus hijas.',
      'abstract class Aparato {\n  abstract int watts();\n  String nota() { return watts() + " W"; }\n}',
      java(
        'Completa Material: abstracta, con multaPorDia() abstracto y multa(int dias) que multiplica. Pelicula cobra 5 por día.',
        'class Material {\n  \n}\nclass Pelicula extends Material {\n  \n}',
        'abstract class Material {\n  abstract int multaPorDia();\n  int multa(int dias) {\n    return dias * multaPorDia();\n  }\n}\nclass Pelicula extends Material {\n  int multaPorDia() { return 5; }\n}',
        { '3 días': 'new Pelicula().multa(3)', '0 días': 'new Pelicula().multa(0)' },
        'El molde queda en su estante y las copias salen a la calle.',
        {
          must: [
            [
              /abstract\s+class\s+Material/,
              'Calcula bien. Falta que Material sea abstracta, para que nadie preste un molde.',
            ],
            [/abstract\s+int\s+multaPorDia/, 'multaPorDia debe quedar abstracto en Material: cada hija dice el suyo.'],
          ],
          hints: [
            'abstract class Material { abstract int multaPorDia(); … }',
            'multa usa multaPorDia() aunque todavía no tenga cuerpo.',
          ],
        },
      ),
      pick(
        '¿Cuándo conviene una clase abstracta y no una interfaz?',
        'Cuando las hijas comparten datos y código, no solo una promesa',
        [
          ['Siempre: es más completa', 'Solo puedes heredar de una clase, pero firmar muchos contratos.'],
          ['Cuando quieres crear objetos de ella', 'De una abstracta tampoco se crean objetos.'],
        ],
        'Interfaz: qué sabes hacer. Abstracta: de dónde vienes y qué traes ya puesto.',
      ),
    ),
    level(
      'Cuando algo sale mal',
      'Yo gritaba por todo y nadie atendía. Un error bien lanzado dice qué pasó, una vez, a quien puede arreglarlo.',
      'throw lanza una excepción y corta ahí. try prueba algo; catch atiende el error si llega.',
      'try {\n  int n = Integer.parseInt("x");\n} catch (NumberFormatException e) {\n  System.out.println("no era número");\n}',
      java(
        'Convierte el texto a número de páginas. Si no es un número, devuelve 0 en vez de tronar.',
        'int paginas(String s) {\n  return Integer.parseInt(s);\n}',
        'int paginas(String s) {\n  try {\n    return Integer.parseInt(s);\n  } catch (NumberFormatException e) {\n    return 0;\n  }\n}',
        { '320': 'paginas("320")', muchas: 'paginas("muchas")', vacío: 'paginas("")' },
        'Un dato raro ya no apaga toda la sala.',
        { hints: ['Lo que puede fallar va dentro de try.', 'catch (NumberFormatException e) { return 0; }'] },
      ),
      java(
        'Prestar más de 14 días no se permite: lanza IllegalArgumentException con el mensaje Máximo 14 días. Si se puede, devuelve los días.',
        'int prestar(int dias) {\n  return dias;\n}',
        'int prestar(int dias) {\n  if (dias > 14) {\n    throw new IllegalArgumentException("Máximo 14 días");\n  }\n  return dias;\n}',
        { '7 días': 'intento(7)', '14 días': 'intento(14)', '30 días': 'intento(30)' },
        'El mostrador dice que no, y dice por qué.',
        {
          after:
            'String intento(int d) {\n  try {\n    return "ok " + prestar(d);\n  } catch (IllegalArgumentException e) {\n    return e.getMessage();\n  }\n}',
          hints: ['Revisa primero y lanza antes del return.', 'throw new IllegalArgumentException("Máximo 14 días");'],
        },
      ),
    ),
    level(
      'Listas y conjuntos',
      'La lista de socios tiene a la misma persona nueve veces. Pagó una. Creo.',
      'List guarda en orden y acepta repetidos. Set no repite. Los dos crecen solos, sin decir el tamaño.',
      'List<String> l = new ArrayList<>();\nl.add("té");\nSet<String> s = new HashSet<>(l);\ns.size()   // 1',
      java(
        '¿Cuántas personas distintas hay en la lista?',
        'int distintos(List<String> socios) {\n  return socios.size();\n}',
        'int distintos(List<String> socios) {\n  return new HashSet<>(socios).size();\n}',
        {
          'con repetidos': 'distintos(List.of("ana", "beto", "ana"))',
          'todos distintos': 'distintos(List.of("ana", "beto"))',
          nadie: 'distintos(List.of())',
        },
        'Nueve credenciales se vuelven una.',
        { hints: ['Un conjunto tira los repetidos por ti.', 'new HashSet<>(socios).size()'] },
      ),
      java(
        'Devuelve una lista nueva solo con los títulos que pasan de 4 letras. No cambies la original.',
        'List<String> largos(List<String> titulos) {\n  List<String> r = new ArrayList<>();\n  return r;\n}',
        'List<String> largos(List<String> titulos) {\n  List<String> r = new ArrayList<>();\n  for (String t : titulos) {\n    if (t.length() > 4) r.add(t);\n  }\n  return r;\n}',
        { mezcla: 'largos(List.of("Luz", "Neblina", "Mar", "Cables"))', ninguno: 'largos(List.of("Sol", "Mar"))' },
        'Los libros gruesos se quedan en el estante firme.',
        { hints: ['Un texto usa length(), con paréntesis.', 'if (t.length() > 4) r.add(t);'] },
      ),
    ),
    level(
      'El fichero',
      'Buscar libro por libro toma toda la noche. Un fichero va directo a la ficha.',
      'Map une una clave con un valor. put guarda, get busca, y getOrDefault da algo si la clave no está.',
      'Map<String, Integer> edad = new HashMap<>();\nedad.put("Ana", 30);\nedad.getOrDefault("Beto", 0)   // 0',
      java(
        'Cuenta cuántas veces se prestó cada título.',
        'Map<String, Integer> contar(List<String> prestamos) {\n  Map<String, Integer> m = new HashMap<>();\n  return m;\n}',
        'Map<String, Integer> contar(List<String> prestamos) {\n  Map<String, Integer> m = new HashMap<>();\n  for (String t : prestamos) {\n    m.put(t, m.getOrDefault(t, 0) + 1);\n  }\n  return m;\n}',
        { Luz: 'contar(p).get("Luz")', Mar: 'contar(p).get("Mar")', 'cuántos títulos': 'contar(p).size()' },
        'El fichero sabe qué libro no descansa nunca.',
        {
          after: 'List<String> p = List.of("Luz", "Mar", "Luz", "Luz");',
          hints: ['La primera vez no hay nada: usa getOrDefault(t, 0).', 'm.put(t, m.getOrDefault(t, 0) + 1);'],
        },
      ),
      gap(
        'Un método que sirve para listas de cualquier tipo: completa con T.',
        'java',
        '<___> T ultimo(List<___> lista) {\n  return lista.get(lista.size() - ___);\n}',
        [['T'], ['T'], ['1']],
        'T es «el tipo que me des». Un método, todas las listas.',
      ),
    ),
    level(
      'Reglas de la casa',
      'Escribe el mostrador completo: con contrato, con memoria y con errores que se entienden.',
      'Una buena API de dominio es difícil de usar mal: nombres claros, lo imposible se rechaza al entrar y nadie toca lo de adentro.',
      'class Banco {\n  private final Map<String, Integer> saldo = new HashMap<>();\n}',
      java(
        'Escribe prestar(titulo, quien): si ya está prestado lanza IllegalStateException con Ya lo tiene Ana. Y quien(titulo), que devuelve quién lo tiene o nadie.',
        'class Mostrador {\n  private final Map<String, String> fuera = new HashMap<>();\n}',
        'class Mostrador {\n  private final Map<String, String> fuera = new HashMap<>();\n  void prestar(String titulo, String quien) {\n    if (fuera.containsKey(titulo)) {\n      throw new IllegalStateException("Ya lo tiene " + fuera.get(titulo));\n    }\n    fuera.put(titulo, quien);\n  }\n  String quien(String titulo) {\n    return fuera.getOrDefault(titulo, "nadie");\n  }\n}',
        { 'quién tiene Luz': 'm.quien("Luz")', 'y Mar': 'm.quien("Mar")', 'pedir Luz otra vez': 'otra(m)' },
        'Las lámparas de lectura se encienden, una por mesa.',
        {
          after:
            'String otra(Mostrador x) {\n  try {\n    x.prestar("Luz", "Beto");\n    return "se prestó dos veces";\n  } catch (IllegalStateException e) {\n    return e.getMessage();\n  }\n}\nMostrador m = new Mostrador();\nm.prestar("Luz", "Ana");',
          hints: ['containsKey dice si ya está prestado.', 'getOrDefault(titulo, "nadie")'],
        },
      ),
      bug(
        'Este mostrador deja que cualquiera borre los préstamos desde fuera. Toca la línea.',
        'java',
        'class Mostrador {\n  private final Map<String, String> fuera = new HashMap<>();\n  Map<String, String> prestamos() {\n    return fuera;\n  }\n}',
        4,
        'Esa sí protege. ¿Por dónde se escapa lo privado?',
        'Entregaba el mapa original. Se devuelve una copia: new HashMap<>(fuera).',
      ),
    ),
  ],
);

export const D7 = district(
  7,
  'Neon Runtime',
  'Java moderno',
  310,
  'bit',
  'La zona nueva, toda neón. Aquí el código dice lo mismo con la mitad de las letras.',
  [
    level(
      'Menos letras',
      'Este letrero tardaba cuarenta líneas en decir su color y su texto. Tengo sueño nada más de verlo.',
      'Un record es una clase para guardar datos: en una línea trae constructor, lectura, equals y toString. No cambia después de nacer.',
      'record Foco(String color, int watts) { }\nFoco f = new Foco("rojo", 60);\nf.watts()   // 60',
      java(
        'Escribe el record Letrero con texto (String) y ancho (int), y dentro el método cabe(int espacio).',
        '// record Letrero ...\n',
        'record Letrero(String texto, int ancho) {\n  boolean cabe(int espacio) {\n    return ancho <= espacio;\n  }\n}',
        {
          completo: 'new Letrero("ABIERTO", 7)',
          'cabe en 10': 'new Letrero("ABIERTO", 7).cabe(10)',
          'cabe en 5': 'new Letrero("ABIERTO", 7).cabe(5)',
          'son iguales': 'new Letrero("A", 1).equals(new Letrero("A", 1))',
        },
        'Un letrero, una línea. Y brilla igual.',
        {
          must: [[/\brecord\s+Letrero/, 'Funciona como clase. Ahora hazlo record: es una sola línea.']],
          hints: ['Los datos van entre paréntesis, junto al nombre.', 'record Letrero(String texto, int ancho) { … }'],
        },
      ),
      pick(
        '¿Cuándo ayuda var?',
        'Cuando el tipo ya se ve del otro lado del =',
        [
          ['Siempre: es más corto', 'var x = calcular(); no dice nada. Quien lea tendrá que ir a buscar.'],
          ['Cuando no sabes el tipo', 'Java sí lo sabe, y no cambia después.'],
        ],
        'var focos = new ArrayList<Foco>() se entiende solo. Lo demás, mejor completo.',
      ),
    ),
    level(
      'Funciones de bolsillo',
      'Quiero darle una instrucción a alguien sin escribir una clase entera. Una notita, pues.',
      'Una lambda es una función sin nombre: datos, flecha y resultado. Se puede guardar en una variable o mandar a otro método.',
      'Function<Integer, Integer> doble = n -> n * 2;\ndoble.apply(4)   // 8',
      java(
        'Crea dos lambdas: brilla (verdadero si los watts pasan de 50) y grita (pasa el texto a mayúsculas).',
        'Predicate<Integer> brilla = null;\nFunction<String, String> grita = null;',
        'Predicate<Integer> brilla = w -> w > 50;\nFunction<String, String> grita = s -> s.toUpperCase();',
        { '60 brilla': 'brilla.test(60)', '50 no': 'brilla.test(50)', grita: 'grita.apply("abierto")' },
        'Dos notitas y el tubo de neón obedece.',
        { hints: ['Predicate responde sí o no.', 'w -> w > 50'] },
      ),
      java(
        'Ordena los letreros del más corto al más largo.',
        'void ordenar(List<String> l) {\n  l.sort((a, b) -> 0);\n}',
        'void ordenar(List<String> l) {\n  l.sort((a, b) -> a.length() - b.length());\n}',
        { 'tres letreros': 'l' },
        'Los letreros se acomodan como una escalera de luz.',
        {
          after: 'List<String> l = new ArrayList<>(List.of("FARMACIA", "BAR", "HOTEL"));\nordenar(l);',
          hints: ['Un número negativo pone a antes que b.', 'a.length() - b.length()'],
        },
      ),
    ),
    level(
      'La corriente',
      'Los datos pasan como agua por un tubo: unos se quedan, otros cambian de color, y al final hay un vaso.',
      'Un stream procesa por pasos: filter deja pasar, map transforma y toList junta el resultado. La lista original no cambia.',
      'List.of(1, 2, 3).stream()\n  .filter(n -> n > 1)\n  .map(n -> n * 10)\n  .toList()   // [20, 30]',
      java(
        'De los letreros, quédate con los de más de 3 letras y pásalos a minúsculas.',
        'List<String> suaves(List<String> l) {\n  return l;\n}',
        'List<String> suaves(List<String> l) {\n  return l.stream()\n    .filter(s -> s.length() > 3)\n    .map(s -> s.toLowerCase())\n    .toList();\n}',
        { tres: 'suaves(List.of("HOTEL", "BAR", "CINE"))', ninguno: 'suaves(List.of("BAR", "SOL"))' },
        'La corriente corre y los tubos cambian de color.',
        {
          must: [[/\.stream\s*\(/, 'Sale bien. Ahora hazlo con stream, filter y map.']],
          hints: ['Empieza con l.stream().', '.filter(s -> s.length() > 3).map(String::toLowerCase).toList()'],
        },
      ),
      java(
        'Suma los watts de los focos encendidos.',
        'int consumo(List<Foco> focos) {\n  return focos.stream().mapToInt(f -> f.watts()).sum();\n}',
        'int consumo(List<Foco> focos) {\n  return focos.stream().filter(f -> f.encendido()).mapToInt(f -> f.watts()).sum();\n}',
        {
          'dos de tres': 'consumo(List.of(new Foco(60, true), new Foco(40, false), new Foco(15, true)))',
          'todos apagados': 'consumo(List.of(new Foco(60, false)))',
          'sin focos': 'consumo(List.of())',
        },
        'La cuenta de luz baja justo lo que debía.',
        {
          before: 'record Foco(int watts, boolean encendido) { }',
          hints: ['Falta un paso antes de sumar.', '.filter(f -> f.encendido())'],
        },
      ),
    ),
    level(
      'Quizá sí, quizá no',
      '¿Hay leche? «null». Eso no es una respuesta, es un susto.',
      'Optional avisa que quizá no haya nada. orElse da un plan B; map trabaja solo si hay algo.',
      'Optional<String> o = Optional.of("té");\no.map(s -> s.length()).orElse(0)   // 2',
      java(
        'Busca el primer letrero que empiece con la letra. Si no hay, devuelve apagado.',
        'String buscar(List<String> l, String letra) {\n  return l.stream()\n    .filter(s -> s.startsWith(letra))\n    .findFirst()\n    .get();\n}',
        'String buscar(List<String> l, String letra) {\n  return l.stream()\n    .filter(s -> s.startsWith(letra))\n    .findFirst()\n    .orElse("apagado");\n}',
        { 'con H': 'buscar(List.of("BAR", "HOTEL"), "H")', 'con Z': 'buscar(List.of("BAR", "HOTEL"), "Z")' },
        'Donde no hay letrero, queda uno que dice «apagado». Con honestidad.',
        { hints: ['get() truena si no hay nada.', '.orElse("apagado")'] },
      ),
      pick(
        '¿Qué debería devolver un método que busca y puede no encontrar?',
        'Optional<Foco>, para que quien llame lo tenga en cuenta',
        [
          ['null, y que se fijen', 'No se fijan. Nadie se fija. Por eso existe NullPointerException.'],
          ['Un Foco vacío', 'Alguien intentará encenderlo.'],
        ],
        'El tipo ya lo dice: «puede que no haya». Nadie se lleva un susto.',
      ),
    ),
    level(
      'El calendario',
      'La renta de los letreros vence hoy. O ayer. Contar días con los dedos ya no me está funcionando.',
      'LocalDate guarda una fecha sin hora. No cambia: plusDays devuelve otra. isBefore compara.',
      'LocalDate d = LocalDate.of(2026, 12, 30);\nd.plusDays(3)   // 2027-01-02',
      java(
        'La renta dura 30 días. ¿Ya venció hoy? Vence si hoy es después del último día.',
        'boolean vencida(LocalDate inicio, LocalDate hoy) {\n  return false;\n}',
        'boolean vencida(LocalDate inicio, LocalDate hoy) {\n  return hoy.isAfter(inicio.plusDays(30));\n}',
        {
          'a los 10 días': 'vencida(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 11))',
          'el día 30': 'vencida(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31))',
          'el día 31': 'vencida(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 2, 1))',
        },
        'El calendario de neón avanza un día, puntual.',
        { hints: ['Primero calcula el último día.', 'hoy.isAfter(inicio.plusDays(30))'] },
      ),
      java(
        'Escribe la etiqueta con formato: el nombre, dos puntos y el precio con dos decimales. HOTEL: $12.50',
        'String etiqueta(String nombre, double precio) {\n  return nombre + ": $" + precio;\n}',
        'String etiqueta(String nombre, double precio) {\n  return String.format("%s: $%.2f", nombre, precio);\n}',
        { '12.5': 'etiqueta("HOTEL", 12.5)', '3': 'etiqueta("BAR", 3)', '0.999': 'etiqueta("CINE", 0.999)' },
        'Los precios dejan de bailar.',
        {
          hints: [
            'String.format usa %s para texto y %.2f para dos decimales.',
            'String.format("%s: $%.2f", nombre, precio)',
          ],
        },
      ),
    ),
    level(
      'El gran reporte',
      'Junta todo: datos, corriente y un reporte que se lea. Yo cuido el enchufe.',
      'Collectors junta de formas distintas: joining une textos; groupingBy hace montones por clave.',
      'Stream.of("a", "bb", "cc")\n  .collect(Collectors.groupingBy(s -> s.length()))\n// {1=[a], 2=[bb, cc]}',
      java(
        'Devuelve los nombres de los locales abiertos, por orden alfabético y unidos con " · ".',
        'String abiertos(List<Local> l) {\n  return "";\n}',
        'String abiertos(List<Local> l) {\n  return l.stream()\n    .filter(x -> x.abierto())\n    .map(x -> x.nombre())\n    .sorted()\n    .collect(Collectors.joining(" · "));\n}',
        { 'la calle': 'abiertos(calle)', nadie: 'abiertos(List.of())' },
        'La calle entera escribe sus nombres en neón.',
        {
          before: 'record Local(String nombre, String tipo, boolean abierto) { }',
          after:
            'List<Local> calle = List.of(new Local("Sol", "bar", true), new Local("Luna", "cine", false), new Local("Eco", "bar", true), new Local("Mar", "hotel", true));',
          hints: ['filter, map, sorted, collect. En ese orden.', 'Collectors.joining(" · ")'],
        },
      ),
      java(
        'Cuenta cuántos locales hay de cada tipo.',
        'Map<String, Long> porTipo(List<Local> l) {\n  return new HashMap<>();\n}',
        'Map<String, Long> porTipo(List<Local> l) {\n  return l.stream().collect(Collectors.groupingBy(x -> x.tipo(), Collectors.counting()));\n}',
        { bares: 'porTipo(calle).get("bar")', cines: 'porTipo(calle).get("cine")', tipos: 'porTipo(calle).size()' },
        'Neon Runtime corre. Y yo, a dormir.',
        {
          before: 'record Local(String nombre, String tipo) { }',
          after:
            'List<Local> calle = List.of(new Local("Sol", "bar"), new Local("Luna", "cine"), new Local("Eco", "bar"));',
          hints: [
            'groupingBy acepta qué hacer con cada montón.',
            'Collectors.groupingBy(Local::tipo, Collectors.counting())',
          ],
        },
      ),
    ),
  ],
);

export const D8 = district(
  8,
  'Algorithm Underground',
  'Algoritmos',
  142,
  'nova',
  'El metro. Los trenes son rápidos; las decisiones, no tanto. Aquí se aprende a no caminar de más.',
  [
    level(
      'Contar los pasos',
      'Dos técnicos buscan la misma fuga. Uno termina en siete pasos; el otro, en mil. Yo contrato al de siete.',
      'Big O dice cómo crece el trabajo cuando crecen los datos. Un ciclo: O(n). Un ciclo dentro de otro: O(n²). Ir directo: O(1).',
      'for (int a : x)        // n vueltas\n  for (int b : x)      // n vueltas por cada una\n    pasos++;           // n × n',
      java(
        '¿Hay algún boleto repetido? Esto compara todos con todos. Hazlo con un solo ciclo y un Set.',
        'boolean repetido(int[] b) {\n  for (int i = 0; i < b.length; i++)\n    for (int j = i + 1; j < b.length; j++)\n      if (b[i] == b[j]) return true;\n  return false;\n}',
        'boolean repetido(int[] b) {\n  Set<Integer> vistos = new HashSet<>();\n  for (int x : b) {\n    if (!vistos.add(x)) return true;\n  }\n  return false;\n}',
        {
          'con repetido': 'repetido(new int[]{4, 8, 4})',
          'todos distintos': 'repetido(new int[]{1, 2, 3})',
          vacío: 'repetido(new int[]{})',
        },
        'La fila de boletos avanza de un jalón.',
        {
          ban: [
            [/for[^]*for/, 'Funciona, pero compara todos con todos. Con mil boletos son casi medio millón de vueltas.'],
          ],
          hints: ['Un Set recuerda lo que ya viste.', 'add devuelve false si ya estaba.'],
        },
      ),
      pick(
        'Con 10 datos tarda 100 pasos; con 100, tarda 10 000. ¿Qué es?',
        'O(n²)',
        [
          ['O(n)', 'Si fuera O(n), diez veces más datos serían diez veces más pasos.'],
          ['O(1)', 'Sería el mismo trabajo con 10 que con un millón.'],
        ],
        'Diez veces más datos, cien veces más trabajo. Ahí es donde se cae un sistema.',
      ),
    ),
    level(
      'Pilas y filas',
      'En el andén hay fila: el primero en llegar sube primero. En la bodega hay pila: sale lo último que pusiste.',
      'Una pila (push, pop) saca lo último. Una cola (offer, poll) saca lo primero. En Java, ArrayDeque sirve para las dos.',
      'Deque<String> pila = new ArrayDeque<>();\npila.push("a"); pila.push("b");\npila.pop()   // "b"',
      java(
        '¿Los paréntesis están bien cerrados? Usa una pila: cada ( entra y cada ) saca uno.',
        'boolean cerrados(String s) {\n  Deque<Character> pila = new ArrayDeque<>();\n  return true;\n}',
        "boolean cerrados(String s) {\n  Deque<Character> pila = new ArrayDeque<>();\n  for (char c : s.toCharArray()) {\n    if (c == '(') pila.push(c);\n    if (c == ')') {\n      if (pila.isEmpty()) return false;\n      pila.pop();\n    }\n  }\n  return pila.isEmpty();\n}",
        {
          '(())': 'cerrados("(())")',
          '(()': 'cerrados("(()")',
          ')(': 'cerrados(")(")',
          'sin nada': 'cerrados("tren")',
        },
        'Las puertas del túnel abren y cierran en pares.',
        {
          hints: [
            'Si llega un ) y la pila está vacía, ya falló.',
            'Al final no debe quedar nada: return pila.isEmpty();',
          ],
        },
      ),
      pick(
        'Atiendes reportes en el orden en que llegan. ¿Qué usas?',
        'Una cola: sale el primero que entró',
        [
          ['Una pila', 'El reporte más viejo se quedaría al fondo para siempre.'],
          ['Un Set', 'Un conjunto no promete ningún orden.'],
        ],
        'Primero en llegar, primero en salir. Como debería ser la vida.',
      ),
    ),
    level(
      'Directo al andén',
      'El tablero de salidas revisa mil trenes para encontrar uno. Un mapa va directo.',
      'Un HashMap encuentra por clave casi en un paso, sin importar cuántos datos haya. Cambia memoria por tiempo.',
      'Map<String, Integer> anden = new HashMap<>();\nanden.put("L1", 4);\nanden.get("L1")   // 4',
      java(
        'Encuentra dos tramos que sumen la distancia justa. Devuelve sus lugares, por ejemplo [0, 2]. Con un solo ciclo.',
        'int[] par(int[] t, int meta) {\n  Map<Integer, Integer> visto = new HashMap<>();\n  return new int[]{-1, -1};\n}',
        'int[] par(int[] t, int meta) {\n  Map<Integer, Integer> visto = new HashMap<>();\n  for (int i = 0; i < t.length; i++) {\n    int falta = meta - t[i];\n    if (visto.containsKey(falta)) return new int[]{visto.get(falta), i};\n    visto.put(t[i], i);\n  }\n  return new int[]{-1, -1};\n}',
        {
          'suma 9': 'par(new int[]{2, 5, 7}, 9)',
          'suma 6': 'par(new int[]{3, 3}, 6)',
          'no hay': 'par(new int[]{1, 2}, 50)',
        },
        'Dos vías se unen justo en la estación.',
        {
          ban: [[/for[^]*for/, 'Sale, pero con dos ciclos. El mapa ya recuerda lo que viste.']],
          hints: ['Para cada tramo, pregunta: ¿ya vi lo que le falta?', 'int falta = meta - t[i];'],
        },
      ),
      pick(
        'Dos claves distintas caen en el mismo cajón del HashMap. ¿Qué pasa?',
        'Se guardan las dos y se distinguen con equals',
        [
          ['Se pierde la primera', 'Solo se reemplaza si las claves son iguales, no si comparten cajón.'],
          ['Truena', 'Es normal y está previsto. Se llama colisión.'],
        ],
        'Por eso, si escribes equals en una clase, también escribes hashCode.',
      ),
    ),
    level(
      'El mapa del metro',
      'La red es un árbol: de cada estación salen ramales. ¿Qué tan profundo llega?',
      'Un árbol son nodos con hijos. Casi todo se resuelve igual: qué hago aquí y qué le pregunto a cada hijo.',
      'int contar(Nodo n) {\n  if (n == null) return 0;\n  return 1 + contar(n.izq) + contar(n.der);\n}',
      java(
        'Calcula la profundidad: cuántas estaciones hay en el camino más largo hacia abajo.',
        'int profundidad(Nodo n) {\n  return 0;\n}',
        'int profundidad(Nodo n) {\n  if (n == null) return 0;\n  return 1 + Math.max(profundidad(n.izq), profundidad(n.der));\n}',
        { 'red completa': 'profundidad(red)', 'un ramal': 'profundidad(red.izq)', 'sin red': 'profundidad(null)' },
        'La luz baja hasta la última estación.',
        {
          before:
            'class Nodo {\n  int valor;\n  Nodo izq, der;\n  Nodo(int v, Nodo i, Nodo d) { valor = v; izq = i; der = d; }\n}',
          after:
            'Nodo red = new Nodo(8, new Nodo(3, new Nodo(1, null, null), new Nodo(5, new Nodo(4, null, null), null)), new Nodo(9, null, null));',
          hints: ['Un nodo que no existe mide 0.', '1 + el más profundo de sus dos hijos: Math.max'],
        },
      ),
      java(
        'En este árbol lo menor va a la izquierda y lo mayor a la derecha. Busca un valor sin recorrerlo todo.',
        'boolean esta(Nodo n, int v) {\n  return false;\n}',
        'boolean esta(Nodo n, int v) {\n  if (n == null) return false;\n  if (n.valor == v) return true;\n  return v < n.valor ? esta(n.izq, v) : esta(n.der, v);\n}',
        { 'el 4': 'esta(red, 4)', 'el 9': 'esta(red, 9)', 'el 7': 'esta(red, 7)' },
        'Cada paso descarta la mitad de la ciudad.',
        {
          before:
            'class Nodo {\n  int valor;\n  Nodo izq, der;\n  Nodo(int v, Nodo i, Nodo d) { valor = v; izq = i; der = d; }\n}',
          after:
            'Nodo red = new Nodo(8, new Nodo(3, new Nodo(1, null, null), new Nodo(5, new Nodo(4, null, null), null)), new Nodo(9, null, null));',
          hints: [
            'Tres casos: no hay nodo, es este, o hay que bajar.',
            'v < n.valor ? esta(n.izq, v) : esta(n.der, v)',
          ],
        },
      ),
    ),
    level(
      'La mitad de la mitad',
      'Los trenes están ordenados por número. Abre a la mitad y pregunta: ¿antes o después?',
      'La búsqueda binaria parte en dos una lista ordenada en cada paso. Mil datos, diez pasos. Si no está ordenada, no sirve.',
      'int medio = (0 + 9) / 2;   // 4\n// ¿el que busco va antes o después del 4?',
      java(
        'Completa la búsqueda binaria: devuelve el lugar o -1.',
        'int buscar(int[] a, int v) {\n  int ini = 0, fin = a.length - 1;\n  while (ini <= fin) {\n    int medio = (ini + fin) / 2;\n    if (a[medio] == v) return medio;\n    // mueve ini o fin\n    fin = -1;\n  }\n  return -1;\n}',
        'int buscar(int[] a, int v) {\n  int ini = 0, fin = a.length - 1;\n  while (ini <= fin) {\n    int medio = (ini + fin) / 2;\n    if (a[medio] == v) return medio;\n    if (a[medio] < v) ini = medio + 1;\n    else fin = medio - 1;\n  }\n  return -1;\n}',
        {
          'el 7': 'buscar(new int[]{1, 3, 5, 7, 9}, 7)',
          'el 1': 'buscar(new int[]{1, 3, 5, 7, 9}, 1)',
          'el 9': 'buscar(new int[]{1, 3, 5, 7, 9}, 9)',
          'el 4': 'buscar(new int[]{1, 3, 5, 7, 9}, 4)',
        },
        'Diez mil trenes, catorce preguntas.',
        {
          hints: [
            'Si el de en medio es menor, lo que buscas está a la derecha.',
            'if (a[medio] < v) ini = medio + 1; else fin = medio - 1;',
          ],
        },
      ),
      bug(
        'Esta búsqueda a veces se queda dando vueltas. Toca la línea.',
        'java',
        'while (ini <= fin) {\n  int medio = (ini + fin) / 2;\n  if (a[medio] == v) return medio;\n  if (a[medio] < v) ini = medio;\n  else fin = medio - 1;\n}',
        4,
        'Esa avanza bien. ¿Cuál puede dejar todo igual que antes?',
        'Si ini = medio, puede no moverse nunca. Con medio + 1 siempre avanza.',
      ),
    ),
    level(
      'Escoger la herramienta',
      'Última estación. No te voy a decir qué usar. Eso es justo lo que tienes que decidir.',
      'Primero pregunta qué operación se repite más: buscar, agregar, sacar el menor, conservar el orden. Esa manda.',
      'PriorityQueue<Integer> q = new PriorityQueue<>();\nq.add(5); q.add(1);\nq.poll()   // 1, siempre el menor',
      java(
        'Las urgencias se atienden de menor a mayor número. Devuelve en qué orden se atienden, separadas por espacio.',
        'String atender(int[] urgencias) {\n  String r = "";\n  return r.trim();\n}',
        'String atender(int[] urgencias) {\n  PriorityQueue<Integer> q = new PriorityQueue<>();\n  for (int u : urgencias) q.add(u);\n  String r = "";\n  while (!q.isEmpty()) r += q.poll() + " ";\n  return r.trim();\n}',
        {
          cuatro: 'atender(new int[]{3, 1, 4, 2})',
          repetidas: 'atender(new int[]{2, 1, 2})',
          una: 'atender(new int[]{7})',
        },
        'Lo urgente primero. El metro vuelve a circular.',
        {
          must: [
            [/PriorityQueue/, 'Da el orden. Pruébalo con PriorityQueue: siguen llegando urgencias mientras atiendes.'],
          ],
          hints: ['Mete todas y sácalas con poll.', 'while (!q.isEmpty()) r += q.poll() + " ";'],
        },
      ),
      pick(
        'Hay que mostrar los últimos 10 trenes, del más nuevo al más viejo, y tirar los anteriores. ¿Qué usas?',
        'ArrayDeque: agrega al frente y tira por atrás',
        [
          ['HashMap', 'Encuentra rápido, pero no recuerda el orden de llegada.'],
          ['TreeSet', 'Ordena por valor, no por cuándo llegó.'],
        ],
        'Entra por un lado, sale por el otro. La herramienta justa hace el código corto.',
      ),
    ),
  ],
);
