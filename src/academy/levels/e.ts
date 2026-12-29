// Distritos 17 a 20: reactividad, pruebas, nube y el cierre.
import { bug, district, gap, java, js, level, order, pick, sql, term } from './make';

export const D17 = district(
  17,
  'Reactive Grid',
  'RxJS y Signals',
  178,
  'bit',
  'La red eléctrica que reacciona sola. O reaccionaba. Ahora solo mira.',
  [
    level(
      'El río de datos',
      'Una promesa trae un paquete. Un observable es un río: sigue trayendo hasta que le cierras la llave.',
      'Un Observable emite valores con el tiempo. subscribe los escucha; pipe pone filtros en medio; unsubscribe cierra la llave.',
      'pulsos$.pipe(\n  map((n) => n * 2),\n).subscribe((n) => ver(n));',
      js(
        'Escribe tú el corazón de un río: emitir(v) le avisa a todos los que se suscribieron.',
        'class Rio {\n  oyentes = [];\n  suscribir(fn) { }\n  emitir(v) { }\n}',
        'class Rio {\n  oyentes = [];\n  suscribir(fn) { this.oyentes.push(fn); }\n  emitir(v) { this.oyentes.forEach((fn) => fn(v)); }\n}',
        { 'dos oyentes': 'visto.join(" ")', 'sin oyentes': 'new Rio().oyentes.length' },
        'Una gota, y toda la red se entera.',
        {
          after:
            'const visto = [];\nconst r = new Rio();\nr.suscribir((v) => visto.push(`a${v}`));\nr.suscribir((v) => visto.push(`b${v}`));\nr.emitir(1); r.emitir(2);',
          hints: ['suscribir guarda la función.', 'emitir recorre las funciones y las llama.'],
        },
      ),
      gap(
        'Buscador: espera a que dejen de teclear, ignora repetidos y cancela la búsqueda anterior.',
        'ts',
        'this.texto$.pipe(\n  ___(300),\n  ___(),\n  ___((t) => this.api.buscar(t)),\n).subscribe((r) => (this.resultados = r));',
        [['debounceTime'], ['distinctUntilChanged'], ['switchMap']],
        'Teclear ya no provoca una tormenta.',
        {
          hints: [
            'Esperar: debounceTime. Sin repetir: distinctUntilChanged.',
            'Quedarse solo con la última petición: switchMap.',
          ],
        },
      ),
    ),
    level(
      'Señales',
      'Un número que avisa cuando cambia. Quien lo usa se actualiza solo. Yo quiero uno para mi plato.',
      'signal guarda un valor y se lee con (). set lo reemplaza, update lo calcula a partir del actual. computed se deriva de otras señales.',
      'const watts = signal(60);\nconst doble = computed(() => watts() * 2);\nwatts.set(80);   // doble() ahora da 160',
      gap(
        'Contador de casas encendidas, con su porcentaje sobre 50.',
        'ts',
        'encendidas = ___(0);\nporcentaje = ___(() => (this.encendidas___ / 50) * 100);\n\nencender() {\n  this.encendidas.___((n) => n + 1);\n}',
        [['signal'], ['computed'], ['()'], ['update']],
        'El tablero cambia sin que nadie lo empuje.',
        { hints: ['Una señal se lee como si fuera función.', 'A partir del valor actual: update.'] },
      ),
      js(
        'Haz una señal pequeña: leer(), poner(v), y alCambiar(fn), que solo avisa si el valor es distinto.',
        'function señal(inicial) {\n  let valor = inicial;\n  return {\n    leer: () => valor,\n    poner: (v) => { },\n    alCambiar: (fn) => { },\n  };\n}',
        'function señal(inicial) {\n  let valor = inicial;\n  const oyentes = [];\n  return {\n    leer: () => valor,\n    poner: (v) => {\n      if (v === valor) return;\n      valor = v;\n      oyentes.forEach((fn) => fn(v));\n    },\n    alCambiar: (fn) => { oyentes.push(fn); },\n  };\n}',
        { 'valor final': 's.leer()', avisos: 'avisos.join(" ")' },
        'Mi plato avisa cuando está vacío. Al fin.',
        {
          after:
            'const avisos = [];\nconst s = señal(1);\ns.alCambiar((v) => avisos.push(v));\ns.poner(5); s.poner(5); s.poner(8);',
          hints: ['Si v es igual al valor, no hagas nada.', 'Guarda las funciones en una lista.'],
        },
      ),
    ),
    level(
      'Formularios que piensan',
      'El formulario te deja llenar cuarenta campos y al final dice «hay un error». ¿Dónde? Sorpresa.',
      'En un formulario reactivo, cada campo es un FormControl con su valor y sus reglas. Juntos forman un FormGroup, que sabe si todo es válido.',
      "nombre = new FormControl('', [Validators.required]);",
      gap(
        'Registro de medidor: código obligatorio y consumo de 0 o más. El botón se apaga si algo falta.',
        'ts',
        'f = new ___({\n  codigo: new FormControl(\'\', Validators.___),\n  consumo: new FormControl(0, Validators.___(0)),\n});\n\n// en la plantilla\n<button [disabled]="f.___">Guardar</button>',
        [['FormGroup'], ['required'], ['min'], ['invalid']],
        'Cada campo se defiende solo.',
      ),
      js(
        'Escribe un validador: el código debe ser dos letras mayúsculas y tres números, como AB123. Devuelve null si está bien o un mensaje.',
        'function validar(codigo) {\n  return null;\n}',
        'function validar(codigo) {\n  if (codigo.length !== 5) return "Deben ser 5 caracteres";\n  const letras = [...codigo.slice(0, 2)].every((c) => c >= "A" && c <= "Z");\n  const numeros = [...codigo.slice(2)].every((c) => c >= "0" && c <= "9");\n  return letras && numeros ? null : "Usa 2 letras y 3 números";\n}',
        {
          AB123: 'validar("AB123") === null',
          ab123: 'validar("ab123") === null',
          AB12: 'validar("AB12") === null',
          '12ABC': 'validar("12ABC") === null',
          ZZ999: 'validar("ZZ999") === null',
        },
        'El error aparece donde está el error. Revolucionario.',
        { hints: ['Revisa primero que mida 5.', 'c >= "A" && c <= "Z"'] },
      ),
    ),
    level(
      'Guardias y mensajeros',
      'Alguien escribió /admin en la barra y entró. Sin llave, sin nada. Yo pido contraseña hasta para mi caja.',
      'Un guard decide si se puede entrar a una ruta. Un interceptor revisa todas las peticiones: ahí se agrega el token una sola vez.',
      "export const conLlave: CanActivateFn = () =>\n  inject(Sesion).activa() || inject(Router).parseUrl('/entrar');",
      gap(
        'Interceptor que agrega el token a cada petición, sin modificar la original.',
        'ts',
        'export const conToken: HttpInterceptorFn = (req, ___) => {\n  const token = inject(Sesion).token();\n  const copia = req.___({\n    setHeaders: { ___: `Bearer ${token}` },\n  });\n  return next(___);\n};',
        [['next'], ['clone'], ['Authorization'], ['copia']],
        'Cada carta sale con su sello.',
      ),
      pick(
        'El guard ya impide abrir /admin. ¿El servidor debe revisar también?',
        'Sí: el guard solo cuida la pantalla',
        [
          ['No, ya está protegido', 'Cualquiera puede hablarle a la API sin pasar por tu pantalla.'],
          ['Solo si hay muchos usuarios', 'Basta con uno que sepa usar curl.'],
        ],
        'La pantalla orienta. El servidor decide.',
      ),
    ),
    level(
      'Un solo estado',
      'Cargando, error y datos, los tres a la vez en pantalla. Parecía mi cabeza en lunes.',
      'Un estado claro es uno solo a la vez. Una función toma el estado y lo que pasó, y devuelve el nuevo, sin tocar el anterior.',
      "type Vista =\n  | { tipo: 'cargando' }\n  | { tipo: 'error'; texto: string }\n  | { tipo: 'listo'; datos: Foco[] };",
      js(
        'Escribe siguiente(estado, evento): pedir → cargando, llego → listo con sus datos, fallo → error. Lo demás no cambia nada.',
        'function siguiente(estado, evento) {\n  return estado;\n}',
        'function siguiente(estado, evento) {\n  switch (evento.tipo) {\n    case "pedir": return { tipo: "cargando" };\n    case "llego": return { tipo: "listo", datos: evento.datos };\n    case "fallo": return { tipo: "error" };\n    default: return estado;\n  }\n}',
        {
          pedir: 'siguiente({ tipo: "listo", datos: [] }, { tipo: "pedir" }).tipo',
          llego: 'JSON.stringify(siguiente({ tipo: "cargando" }, { tipo: "llego", datos: [1, 2] }))',
          fallo: 'siguiente({ tipo: "cargando" }, { tipo: "fallo" }).tipo',
          'algo raro': 'siguiente({ tipo: "cargando" }, { tipo: "baile" }).tipo',
        },
        'Una cosa a la vez. Mi cabeza toma nota.',
        { hints: ['Un switch sobre evento.tipo.', 'default devuelve el estado como estaba.'] },
      ),
      pick(
        'Falla la carga de un panel de seis. ¿Qué muestra la pantalla?',
        'Los otros cinco, y en ese un mensaje con «Reintentar»',
        [
          ['Una página de error completa', 'Cinco paneles servían. Los apagaste por uno.'],
          ['Nada: que recarguen', 'Nadie sabe que hay que recargar si nadie lo dice.'],
        ],
        'Que falle una casa no apaga la calle.',
      ),
    ),
    level(
      'Ligera como gato',
      'La pantalla recalcula todo cada vez que alguien respira. Hazla ligera. Va por tu cuenta.',
      'OnPush revisa un componente solo si cambian sus datos. track evita redibujar listas enteras. Y todo lo que se abre, se cierra.',
      'changeDetection: ChangeDetectionStrategy.OnPush\n@for (f of focos; track f.id) { … }',
      bug(
        'Esta pantalla se hace más lenta cada vez que entras y sales. Toca la línea culpable.',
        'ts',
        'export class Medidor {\n  consumo = signal(0);\n  constructor() {\n    interval(1000).subscribe(() => this.leer());\n  }\n  leer() { this.consumo.set(medir()); }\n}',
        4,
        'Esa no se acumula. ¿Qué sigue corriendo cuando te vas?',
        'Cada visita dejaba un reloj andando. Con takeUntilDestroyed() antes de suscribirse, se cierra solo.',
      ),
      js(
        'Escribe recordar(fn): guarda resultados y no vuelve a calcular con el mismo dato.',
        'function recordar(fn) {\n  return (x) => fn(x);\n}',
        'function recordar(fn) {\n  const visto = new Map();\n  return (x) => {\n    if (!visto.has(x)) visto.set(x, fn(x));\n    return visto.get(x);\n  };\n}',
        { 'el resultado': 'r1 + r2 + r3', 'cuántas veces calculó': 'veces' },
        'La red reacciona sola otra vez, y sin despeinarse.',
        {
          after:
            'let veces = 0;\nconst cuadrado = recordar((n) => { veces++; return n * n; });\nconst r1 = cuadrado(4), r2 = cuadrado(4), r3 = cuadrado(5);',
          hints: ['Un Map une cada dato con su resultado.', 'Si no lo has visto, calcúlalo y guárdalo.'],
        },
      ),
    ),
  ],
);

export const D18 = district(
  18,
  'Quality District',
  'Pruebas',
  84,
  'tia',
  'El barrio de las inspectoras. Aquí nada se daba por bueno hasta verlo funcionar dos veces.',
  [
    level(
      'La primera prueba',
      'Yo pruebo la sopa antes de servirla. Tú prueba tu código antes de que lo pruebe alguien más.',
      'Una prueba tiene tres partes: preparar, hacer y comprobar. @Test la marca; assertEquals compara lo esperado con lo que salió.',
      '@Test\nvoid sumaDosPrecios() {\n  int r = caja.sumar(2, 3);\n  assertEquals(5, r);\n}',
      java(
        'descuento quita 10% desde 100, pero tiene un error. Escribe probar(): devuelve true solo si descuento(100) da 90 y descuento(99) da 99.',
        'boolean probar(Caja c) {\n  return true;\n}',
        'boolean probar(Caja c) {\n  return c.descuento(100) == 90 && c.descuento(99) == 99;\n}',
        {
          'caja buena': 'probar(new Buena())',
          'falla en 100': 'probar(new Mala())',
          'descuenta siempre': 'probar(new Peor())',
        },
        'La sopa está buena. Y ahora lo sabemos.',
        {
          before:
            'interface Caja { int descuento(int t); }\nclass Buena implements Caja { public int descuento(int t) { return t >= 100 ? t * 90 / 100 : t; } }\nclass Mala implements Caja { public int descuento(int t) { return t > 100 ? t * 90 / 100 : t; } }\nclass Peor implements Caja { public int descuento(int t) { return t * 90 / 100; } }',
          hints: ['Comprueba justo en la orilla: 100 y 99.', 'Las dos cosas a la vez: &&.'],
        },
      ),
      gap(
        'Ahora con JUnit: comprueba el resultado y también que un total negativo lance un error.',
        'java',
        '@___\nvoid descuentaDesdeCien() {\n  ___(90, caja.descuento(100));\n}\n\n@Test\nvoid rechazaNegativos() {\n  ___(IllegalArgumentException.class, () -> caja.descuento(-1));\n}',
        [['Test'], ['assertEquals'], ['assertThrows']],
        'Dos inspectoras vuelven a su puesto.',
      ),
    ),
    level(
      'Dobles de acción',
      'No voy a llamar al banco de verdad cada vez que pruebo la caja. Me cobran. Y me regañan.',
      'Un mock finge ser otra pieza: le dices qué contestar con when y revisas si lo llamaron con verify. Así pruebas solo lo tuyo.',
      'when(clima.grados("sur")).thenReturn(24);\nverify(correo).enviar("hola");',
      gap(
        'Prueba la Caja con un Banco de mentira que aprueba el cobro.',
        'java',
        '@___ Banco banco;\n@InjectMocks Caja caja;\n\n@Test\nvoid cobraUnaVez() {\n  ___(banco.cobrar(50)).___(true);\n  assertTrue(caja.pagar(50));\n  ___(banco, times(1)).cobrar(50);\n}',
        [['Mock'], ['when'], ['thenReturn'], ['verify']],
        'El banco de mentira nunca pone música de espera.',
      ),
      java(
        'Escribe tu propio doble, sin librería: BancoFalso aprueba siempre y cuenta cuántas veces lo llamaron en veces.',
        'class BancoFalso implements Banco {\n  int veces = 0;\n  public boolean cobrar(int monto) {\n    return false;\n  }\n}',
        'class BancoFalso implements Banco {\n  int veces = 0;\n  public boolean cobrar(int monto) {\n    veces++;\n    return true;\n  }\n}',
        { 'se pagó': 'pago', 'una sola llamada': 'b.veces', 'monto 0 no llama': 'otro.veces' },
        'Un actor perfecto: dice su línea y se cuenta los aplausos.',
        {
          before:
            'interface Banco { boolean cobrar(int monto); }\nclass Caja {\n  private final Banco banco;\n  Caja(Banco banco) { this.banco = banco; }\n  boolean pagar(int m) { return m > 0 && banco.cobrar(m); }\n}',
          after:
            'BancoFalso b = new BancoFalso();\nboolean pago = new Caja(b).pagar(50);\nBancoFalso otro = new BancoFalso();\nboolean nada = new Caja(otro).pagar(0);',
          hints: ['veces++ antes de contestar.', 'Aprobar es devolver true.'],
        },
      ),
    ),
    level(
      'Piezas juntas',
      'La puerta abre. La llave gira. Y juntas, no. Eso no lo ves probando cada una por su lado.',
      'Una prueba de integración usa varias piezas reales: el servidor, la base. Es más lenta, así que se hacen pocas y con lo importante.',
      '@SpringBootTest\n@AutoConfigureMockMvc\nclass FocosTest { @Autowired MockMvc mvc; }',
      gap(
        'Pide una casa que no existe y comprueba que conteste 404.',
        'java',
        '@___\n@AutoConfigureMockMvc\nclass CasasTest {\n  @Autowired MockMvc mvc;\n\n  @Test\n  void casaQueNoExiste() throws Exception {\n    mvc.___(get("/casas/999"))\n       .___(status().___());\n  }\n}',
        [['SpringBootTest'], ['perform'], ['andExpect'], ['isNotFound']],
        'Puerta y llave, por fin, en la misma prueba.',
      ),
      pick(
        'Tus pruebas usan la misma base y a veces fallan según el orden. ¿Qué haces?',
        'Cada prueba prepara sus datos y los limpia',
        [
          ['Correrlas siempre en el mismo orden', 'Entonces una depende de otra. Quita una y se caen todas.'],
          ['Repetirlas hasta que pasen', 'Eso no es probar: es tirar una moneda.'],
        ],
        'Una prueba que no necesita a otra dice la verdad.',
      ),
    ),
    level(
      'Probar lo que se ve',
      'A la gente no le importa tu clase. Le importa que el botón diga «Pagar» y pague.',
      'Una prueba de interfaz hace lo que haría una persona: busca por el nombre visible, pulsa y mira qué cambió. No revisa variables internas.',
      "await page.getByRole('button', { name: 'Entrar' }).click();\nawait expect(page.getByText('Hola')).toBeVisible();",
      order(
        'Ordena la prueba: agregar un té al pedido.',
        [
          "await page.goto('/menu');",
          "const total = page.getByTestId('total');",
          "await expect(total).toHaveText('$0');",
          "await page.getByRole('button', { name: 'Agregar té' }).click();",
          "await expect(total).toHaveText('$35');",
        ],
        'La inspectora invisible pide un té y revisa la cuenta.',
        { hints: ['Primero comprueba cómo empieza.', 'Lo último es lo que cambió.'] },
      ),
      pick(
        '¿Cuál de estas búsquedas aguanta mejor un cambio de diseño?',
        "getByRole('button', { name: 'Pagar' })",
        [
          ["locator('.btn-verde')", 'El día que el botón sea azul, la prueba truena aunque todo funcione.'],
          ["locator('div > div:nth-child(3)')", 'Basta con mover una caja para que apunte a otra cosa.'],
        ],
        'Busca como busca la gente: por lo que dice.',
      ),
    ),
    level(
      'Lo que se huele',
      'Este código pasa las pruebas, pero huele. Y yo, mi amor, tengo buena nariz.',
      'El análisis estático lee sin ejecutar y avisa de olores: nombres vacíos, repeticiones, errores ignorados. La cobertura dice qué no se probó.',
      'catch (Exception e) { }   // olor: error ignorado',
      java(
        'Tres if hacen lo mismo. Déjalo sin repetir, con el mismo resultado: vip 20, socio 10, y cualquier otro 0.',
        'int descuento(String tipo, int total) {\n  if (tipo.equals("vip")) { int d = total * 20 / 100; return total - d; }\n  if (tipo.equals("socio")) { int d = total * 10 / 100; return total - d; }\n  if (tipo.equals("nuevo")) { int d = total * 5 / 100; return total - d; }\n  return total;\n}',
        'int descuento(String tipo, int total) {\n  int p = switch (tipo) {\n    case "vip" -> 20;\n    case "socio" -> 10;\n    default -> 0;\n  };\n  return total - total * p / 100;\n}',
        {
          vip: 'descuento("vip", 200)',
          socio: 'descuento("socio", 200)',
          nuevo: 'descuento("nuevo", 200)',
          visita: 'descuento("visita", 200)',
        },
        'Menos líneas, mismo sabor.',
        {
          must: [
            [
              /^(?![^]*return\s+total\s*-[^;]*;[^]*return\s+total\s*-)[^]*$/,
              'El resultado es correcto, pero la resta sigue repetida. Déjala una sola vez.',
            ],
          ],
          hints: ['Lo único que cambia es el porcentaje.', 'Primero decide el porcentaje; luego resta una vez.'],
        },
      ),
      pick(
        'La cobertura dice 100%. ¿Está todo probado?',
        'No: dice qué líneas corrieron, no si alguien comprobó el resultado',
        [
          ['Sí, no puede haber más', 'Una prueba sin assert también cubre líneas.'],
          ['Sí, si son muchas pruebas', 'Mil pruebas que no comprueban nada son cero.'],
        ],
        'La cobertura enseña lo que falta. No presume lo que hay.',
      ),
    ),
    level(
      'El plan de la inspectora',
      'No se prueba todo igual. Se prueba más lo que más duele. ¿Qué te duele a ti?',
      'Muchas pruebas chicas y rápidas, algunas de integración, pocas de punta a punta. Y donde se mueve dinero o permisos, más.',
      'chicas:        cientos, en segundos\nintegración:   decenas\nde punta a punta: unas pocas',
      java(
        'Encuentra las orillas: escribe entrada(edad), que cobra 0 a menores de 12, 50 de 12 a 64, y 25 desde 65. Una edad negativa lanza IllegalArgumentException.',
        'int entrada(int edad) {\n  if (edad < 12) return 0;\n  if (edad > 65) return 25;\n  return 50;\n}',
        'int entrada(int edad) {\n  if (edad < 0) throw new IllegalArgumentException("edad");\n  if (edad < 12) return 0;\n  if (edad >= 65) return 25;\n  return 50;\n}',
        {
          '11 años': 'entrada(11)',
          '12 años': 'entrada(12)',
          '64 años': 'entrada(64)',
          '65 años': 'entrada(65)',
          '-1': 'entrada(-1)',
        },
        'En las orillas viven los errores. Ya no.',
        { hints: ['¿Qué pasa exactamente a los 65?', 'Lo imposible se rechaza primero.'] },
      ),
      order(
        'Llega un reporte de error. ¿En qué orden trabajas?',
        [
          'Repetir el error en tu equipo',
          'Escribir una prueba que falle por ese error',
          'Arreglar el código',
          'Ver pasar la prueba nueva y todas las demás',
          'Publicar y avisar a quien lo reportó',
        ],
        'Ese error no vuelve. Quality District abre sus puertas, dos veces, para estar segura.',
      ),
    ),
  ],
);

export const D19 = district(
  19,
  'Cloud Resistance',
  'Git, Linux y la nube',
  230,
  'nova',
  'La última resistencia: la gente que mantuvo servidores vivos con cinta y café. Te están esperando.',
  [
    level(
      'La memoria del equipo',
      'Cuando se borró la ciudad, un solo repositorio sobrevivió. Tenía historia. Por eso pudimos empezar.',
      'Git guarda versiones. Trabajas en una rama, eliges cambios con add, los guardas con commit y los subes con push para pedir revisión.',
      'git status\ngit log --oneline',
      term(
        'Vas a arreglar un faro sin tocar main. Usa git.',
        [
          [
            'Crea la rama arreglo-faro y pásate a ella',
            /^git (switch -c|checkout -b) arreglo-faro$/,
            'git switch -c arreglo-faro',
            "Switched to a new branch 'arreglo-faro'",
          ],
          ['Prepara el archivo faro.js', /^git add (\.\/)?faro\.js$/, 'git add faro.js', ''],
          [
            'Guarda el cambio con el mensaje Arregla el faro',
            /^git commit -m (["'])Arregla el faro\1$/,
            'git commit -m "Arregla el faro"',
            '[arreglo-faro 3f9c1a2] Arregla el faro\n 1 file changed, 2 insertions(+), 1 deletion(-)',
          ],
          [
            'Sube la rama a origin',
            /^git push( -u| --set-upstream)? origin (arreglo-faro|HEAD)$/,
            'git push -u origin arreglo-faro',
            'branch arreglo-faro set up to track origin/arreglo-faro',
          ],
        ],
        'Tu cambio ya puede revisarlo alguien más.',
        { hints: ['Rama nueva: git switch -c nombre.', 'El mensaje va entre comillas después de -m.'] },
      ),
      pick(
        'Dos personas cambiaron la misma línea. Git marca un conflicto. ¿Qué haces?',
        'Leer las dos versiones, decidir y hablarlo si hace falta',
        [
          ['Quedarte con la tuya', 'Acabas de borrar el trabajo de alguien sin preguntarle.'],
          ['Borrar la rama y empezar de nuevo', 'El conflicto te va a esperar ahí mismo.'],
        ],
        'Un conflicto no es un error: son dos personas trabajando.',
      ),
    ),
    level(
      'A oscuras en el servidor',
      'Aquí no hay ventanitas. Hay un cursor que parpadea y un servidor que se está llenando.',
      'La consola se maneja con comandos cortos: ls lista, cd entra, cat muestra, grep busca. Con | el resultado de uno entra al siguiente.',
      'ls -la\ngrep "aviso" notas.txt | head -5',
      term(
        'Algo está fallando en el servidor. Encuéntralo.',
        [
          ['Entra a la carpeta /var/log', /^cd \/var\/log\/?$/, 'cd /var/log', ''],
          ['Mira qué archivos hay', /^ls( -[a-zA-Z]+)?$/, 'ls', 'app.log  auth.log  nginx'],
          [
            'Busca ERROR en app.log',
            /^grep( -[a-zA-Z]+)? ["']?ERROR["']? app\.log$/,
            'grep ERROR app.log',
            '02:11 ERROR disco lleno\n02:12 ERROR disco lleno\n02:17 ERROR no se pudo guardar',
          ],
          [
            'Cuenta cuántas líneas tienen ERROR',
            /^grep( -[a-zA-Z]+)? ["']?ERROR["']? app\.log \| wc -l$|^grep -c ["']?ERROR["']? app\.log$/,
            'grep ERROR app.log | wc -l',
            '3',
          ],
          [
            'Revisa el espacio en disco, en unidades legibles',
            /^df -h( \/)?$/,
            'df -h',
            '/dev/sda1   20G   20G     0  100% /',
          ],
        ],
        'El disco estaba lleno. Llevaba tres días gritándolo en un archivo.',
        { hints: ['wc -l cuenta líneas.', 'df muestra discos; -h lo hace legible.'] },
      ),
      pick(
        'Un archivo tiene permisos rw-------. ¿Quién puede leerlo?',
        'Solo su dueño',
        [
          ['Todo el grupo', 'Los tres del medio son del grupo, y están vacíos.'],
          ['Nadie', 'El dueño tiene r y w: leer y escribir.'],
        ],
        'Dueño, grupo, los demás. Así deben estar las llaves: solo para ti.',
      ),
    ),
    level(
      'Contenedores',
      '«En mi máquina sí funciona.» Muy bien: entonces mandemos tu máquina. Eso es un contenedor.',
      'Una imagen lleva tu app con todo lo que necesita. El Dockerfile es la receta; un contenedor es esa imagen corriendo.',
      'docker build -t cafe .\ndocker run -p 8080:8080 cafe',
      order(
        'Ordena la receta. Lo que casi nunca cambia va primero, para no repetirlo cada vez.',
        [
          'FROM node:24-alpine',
          'WORKDIR /app',
          'COPY package.json package-lock.json ./',
          'RUN npm ci --omit=dev',
          'COPY . .',
          'USER node',
          'CMD ["node", "server.js"]',
        ],
        'La misma receta sabe igual en cualquier cocina.',
        {
          hints: [
            'Primero de dónde partes, al final cómo se enciende.',
            'Las dependencias se instalan antes de copiar todo el código.',
          ],
        },
      ),
      bug(
        'Esta receta funciona, pero deja un secreto adentro. Toca la línea.',
        'dockerfile',
        'FROM node:24-alpine\nWORKDIR /app\nCOPY . .\nENV DB_CLAVE=luna7\nRUN npm ci\nUSER node\nCMD ["node", "server.js"]',
        4,
        'Esa puede mejorar, pero no regala nada. ¿Dónde está la llave?',
        'Quien tenga la imagen tiene la clave. Se pasa al arrancar, no se guarda en la receta.',
      ),
    ),
    level(
      'La línea de montaje',
      'Antes publicábamos los viernes, a mano, rezando. Ya no rezamos. Bueno, menos.',
      'Una línea de integración corre sola con cada cambio: instala, revisa, prueba y arma. Si algo falla, no avanza.',
      'on: [push]\njobs:\n  saludo:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo hola',
      gap(
        'Pruebas en cada pull request.',
        'yaml',
        'on: [___]\njobs:\n  pruebas:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/___@v4\n      - uses: actions/setup-node@v4\n      - ___: npm ci\n      - run: npm ___',
        [['pull_request'], ['checkout'], ['run'], ['test', 'run test', 't']],
        'Las bandas se mueven solas, y se detienen solas.',
        { hints: ['Primero hay que traer el código: checkout.', 'npm test corre las pruebas.'] },
      ),
      order(
        'Del cambio a la ciudad. Ordena la línea.',
        [
          'Traer el código',
          'Instalar dependencias',
          'Revisar estilo y tipos',
          'Correr las pruebas',
          'Armar la imagen',
          'Publicar en ensayo',
          'Publicar en producción',
        ],
        'Lo barato primero: si va a fallar, que falle en el segundo uno.',
      ),
    ),
    level(
      'La nube es la compu de alguien',
      'Pagamos por servidores que nadie usa y uno se cae los lunes. Bienvenido a la nube.',
      'En la nube rentas lo que usas. La app no guarda nada en su disco, lee su configuración del entorno y contesta si está sana.',
      'GET /health  →  200 OK',
      js(
        'Escribe config(entorno): PUERTO como número (8080 si falta) y DB_URL obligatoria: si no está, lanza un Error con Falta DB_URL.',
        'function config(entorno) {\n  return { puerto: 8080, db: "" };\n}',
        'function config(entorno) {\n  if (!entorno.DB_URL) throw new Error("Falta DB_URL");\n  return { puerto: Number(entorno.PUERTO ?? 8080), db: entorno.DB_URL };\n}',
        {
          completo: 'JSON.stringify(config({ PUERTO: "9000", DB_URL: "pg" }))',
          'sin puerto': 'config({ DB_URL: "pg" }).puerto',
          'sin base': 'intento({})',
        },
        'La app no arranca a medias: o tiene todo, o avisa.',
        {
          after: 'const intento = (e) => { try { config(e); return "arrancó"; } catch (x) { return x.message; } };',
          hints: [
            'Lo obligatorio se revisa al arrancar, no después.',
            'entorno.PUERTO ?? 8080 da un valor por defecto.',
          ],
        },
      ),
      pick(
        'Los lunes a las 9 entra diez veces más gente. ¿Qué haces?',
        'Que suba y baje solo el número de copias, con un tope',
        [
          ['Rentar diez servidores todo el mes', 'Pagarías nueve para que duerman de martes a domingo.'],
          ['Pedir que entren a las 10', 'Todos entrarían a las 10.'],
        ],
        'Crecer cuando hace falta y encoger después. Con tope, para que la cuenta no asuste.',
      ),
    ),
    level(
      'Guardia de noche',
      'Hoy la guardia es tuya. Son las 02:17. Ya sabes cómo empieza esta historia.',
      'Operar es ver, decidir y anotar: registros, métricas, alertas que importan, respaldos probados y permisos mínimos.',
      'SELECT now() - max(fecha) FROM respaldos;',
      js(
        'Decide a partir de las lecturas: tasa de error de 5% o más, o si no hay lecturas → despertar. Si no, → anotar.',
        'function decidir(lecturas) {\n  return "anotar";\n}',
        'function decidir(lecturas) {\n  if (lecturas.length === 0) return "despertar";\n  const total = lecturas.reduce((s, l) => s + l.total, 0);\n  const malas = lecturas.reduce((s, l) => s + l.errores, 0);\n  return malas / total >= 0.05 ? "despertar" : "anotar";\n}',
        {
          'todo tranquilo': 'decidir([{ total: 100, errores: 1 }, { total: 100, errores: 2 }])',
          'justo 5%': 'decidir([{ total: 100, errores: 10 }, { total: 100, errores: 0 }])',
          silencio: 'decidir([])',
          desastre: 'decidir([{ total: 10, errores: 9 }])',
        },
        'Eco escucha, y esta vez alguien le contesta.',
        { hints: ['El silencio también es una alarma.', 'Suma todo antes de dividir.'] },
      ),
      pick(
        'Hay respaldo cada noche desde hace un año. ¿Estás a salvo?',
        'Solo si alguna vez probaste restaurarlo',
        [
          ['Sí, son 365 copias', '365 copias que nadie ha abierto pueden ser 365 archivos vacíos.'],
          ['Sí, están en el mismo servidor', 'El día que se queme, se queman juntas.'],
        ],
        'Un respaldo que no se ha probado es un deseo. Cloud Resistance: tu turno terminó. Bien hecho.',
      ),
    ),
  ],
);

const FIN = [
  `CREATE TABLE tickets (id INTEGER PRIMARY KEY, zona TEXT NOT NULL, estado TEXT NOT NULL, horas INTEGER NOT NULL); INSERT INTO tickets VALUES (1,'norte','cerrado',4),(2,'norte','cerrado',8),(3,'sur','abierto',30),(4,'sur','cerrado',2),(5,'puerto','abierto',5),(6,'sur','abierto',12),(7,'norte','abierto',1);`,
  `CREATE TABLE tickets (id INTEGER PRIMARY KEY, zona TEXT NOT NULL, estado TEXT NOT NULL, horas INTEGER NOT NULL); INSERT INTO tickets VALUES (1,'sur','cerrado',9),(2,'puerto','abierto',50),(3,'puerto','abierto',10),(4,'sur','abierto',3),(5,'norte','cerrado',7);`,
  `CREATE TABLE tickets (id INTEGER PRIMARY KEY, zona TEXT NOT NULL, estado TEXT NOT NULL, horas INTEGER NOT NULL); INSERT INTO tickets VALUES (1,'centro','abierto',1),(2,'centro','abierto',2),(3,'centro','abierto',3),(4,'norte','abierto',90),(5,'sur','cerrado',1);`,
];
export const D20 = district(
  20,
  'Zero Protocol',
  'El oficio completo',
  46,
  'eco',
  'El centro de todo. Donde se escribió la orden de aquella noche. Hoy se escribe otra cosa.',
  [
    level(
      '¿Qué te están pidiendo?',
      '«Haz que la app sea mejor.» Eso decía el primer encargo de esta ciudad. Nadie preguntó mejor para quién.',
      'Un buen requisito dice quién, qué y para qué, y cómo se sabe que quedó. Lo que no se puede comprobar es un deseo.',
      'Como vecina, quiero reportar un foco fundido\npara que lo cambien sin llamar por teléfono.',
      pick(
        '¿Cuál se puede comprobar?',
        'El reporte se envía en menos de 3 pasos y muestra un número de folio',
        [
          ['El reporte debe ser fácil', '¿Fácil para quién? No hay forma de saber si quedó.'],
          ['El sistema debe ser moderno', 'Dos personas leerán dos cosas distintas.'],
        ],
        'Ahora se sabe cuándo está terminado.',
      ),
      js(
        'Prioriza: ordena los pedidos por valor entre esfuerzo, de mayor a menor, y devuelve sus nombres.',
        'function priorizar(pedidos) {\n  return pedidos.map((p) => p.nombre);\n}',
        'function priorizar(pedidos) {\n  return [...pedidos].sort((a, b) => b.valor / b.esfuerzo - a.valor / a.esfuerzo).map((p) => p.nombre);\n}',
        { 'tres pedidos': 'priorizar(P)', 'sin tocar el original': '(() => { priorizar(P); return P[0].nombre; })()' },
        'Primero lo que más ayuda y menos cuesta.',
        {
          after:
            'const P = [{ nombre: "logo", valor: 1, esfuerzo: 5 }, { nombre: "folio", valor: 8, esfuerzo: 2 }, { nombre: "mapa", valor: 9, esfuerzo: 9 }];',
          hints: ['sort cambia el arreglo original: copia primero.', 'b.valor / b.esfuerzo - a.valor / a.esfuerzo'],
        },
      ),
    ),
    level(
      'Código que nadie se atreve a tocar',
      'Tiene nueve años, no tiene pruebas y lo usa toda la ciudad. Trátalo con cariño.',
      'Con código heredado: primero entiende qué hace, luego escribe pruebas de cómo se porta hoy, y solo entonces cambia, en pasos chicos.',
      '// ¿qué hace hoy con una lista vacía?\n// escríbelo en una prueba antes de cambiarlo',
      java(
        'El promedio de tiempos truena cuando no hay tickets y pierde decimales. Arréglalo: sin datos, 0.0.',
        'double p(int[] x) {\n  int s = 0;\n  for (int i = 0; i < x.length; i++) s = s + x[i];\n  return s / x.length;\n}',
        'double p(int[] x) {\n  if (x.length == 0) return 0;\n  int s = 0;\n  for (int i = 0; i < x.length; i++) s = s + x[i];\n  return (double) s / x.length;\n}',
        { 'dos tickets': 'p(new int[]{4, 8})', 'con decimales': 'p(new int[]{1, 2})', ninguno: 'p(new int[]{})' },
        'Nueve años después, por fin contesta bien.',
        { hints: ['Dos errores distintos: uno por vez.', 'La división entre enteros pierde el decimal.'] },
      ),
      bug(
        'Los folios se repiten a veces, solo cuando hay mucha gente. Toca la línea sospechosa.',
        'java',
        'synchronized void guardar(Ticket t) { db.insertar(t); }\n\nTicket crear(String zona) {\n  int folio = db.maximoFolio() + 1;\n  Ticket t = new Ticket(folio, zona);\n  guardar(t);\n  return t;\n}',
        4,
        'Esa no decide el número. ¿Qué pasa si dos personas preguntan al mismo tiempo?',
        'Las dos leen el mismo máximo. El folio lo debe dar la base, con una secuencia.',
      ),
    ),
    level(
      'Los planos',
      'Antes de construir, dibuja. Borrar una línea es gratis; tirar un muro, no.',
      'Separa por responsabilidad: pantalla, reglas, datos. Cada parte conoce a la de al lado por un contrato. Elige lo más simple que resuelva hoy.',
      'pantalla → API → servicio → repositorio → base',
      order(
        'Una vecina reporta un foco. Ordena el viaje de ese dato.',
        [
          'La pantalla valida y envía el formulario',
          'El controlador recibe la petición y revisa los datos',
          'El servicio aplica las reglas y decide la prioridad',
          'El repositorio guarda en la base de datos',
          'La API contesta 201 con el folio',
          'La pantalla muestra el folio a la vecina',
        ],
        'El dato va y vuelve sin perderse. Eso es arquitectura.',
      ),
      pick(
        'Son tres personas y cien usuarios. ¿Por dónde empiezas?',
        'Una sola aplicación bien ordenada por dentro',
        [
          ['Doce microservicios', 'Doce cosas que publicar, vigilar y despertar de noche. Para cien personas.'],
          ['Todo en un archivo', 'Hoy es rápido. En un mes nadie lo entiende.'],
        ],
        'Lo simple y ordenado se puede partir después. Al revés, casi nunca.',
      ),
    ),
    level(
      'De punta a punta',
      'Ahora sí: datos, reglas y pantalla. Todo tuyo. Esta ciudad la reconstruyes tú.',
      'Un proyecto completo se hace en rebanadas: una función chica que atraviese todas las capas y funcione. Luego la siguiente.',
      'rebanada 1: reportar un foco, de la pantalla a la base',
      sql(
        'La base: por zona, cuántos tickets abiertos hay (abiertos) y cuál lleva más horas (peor). De más a menos abiertos; si empatan, por zona.',
        'tickets',
        FIN,
        "SELECT zona, COUNT(*) AS abiertos, MAX(horas) AS peor FROM tickets WHERE estado = 'abierto' GROUP BY zona ORDER BY abiertos DESC, zona",
        'El mapa muestra dónde hace falta ayuda.',
        { hints: ['Primero filtra los abiertos con WHERE.', 'COUNT(*) AS abiertos, MAX(horas) AS peor'] },
      ),
      java(
        'Las reglas: crear(zona, horas) lanza IllegalArgumentException si la zona está vacía. La prioridad es alta desde 24 horas; si no, normal. Devuelve sur: alta',
        'String crear(String zona, int horas) {\n  return "";\n}',
        'String crear(String zona, int horas) {\n  if (zona == null || zona.isBlank()) {\n    throw new IllegalArgumentException("Falta la zona");\n  }\n  String prioridad = horas >= 24 ? "alta" : "normal";\n  return zona + ": " + prioridad;\n}',
        {
          '30 horas': 'crear("sur", 30)',
          '24 justas': 'crear("norte", 24)',
          '5 horas': 'crear("puerto", 5)',
          'sin zona': 'crear(" ", 5)',
        },
        'Las reglas deciden, y deciden siempre igual.',
        { hints: ['Primero rechaza lo que no se puede.', 'horas >= 24 ? "alta" : "normal"'] },
      ),
      js(
        'La pantalla: convierte la respuesta en texto. Sin tickets, Todo en orden. Si no, una línea por zona: sur · 2, unidas con salto de línea.',
        'function pintar(filas) {\n  return "";\n}',
        'function pintar(filas) {\n  if (filas.length === 0) return "Todo en orden";\n  return filas.map((f) => `${f.zona} · ${f.abiertos}`).join("\\n");\n}',
        {
          'dos zonas': 'pintar([{ zona: "sur", abiertos: 2 }, { zona: "puerto", abiertos: 1 }])',
          ninguna: 'pintar([])',
        },
        'Tres capas, una sola luz. Funciona de punta a punta.',
        { hints: ['El caso vacío va primero.', '.map(…).join("\\n")'] },
      ),
    ),
    level(
      'Cómo lo cuentas',
      'Alguien va a leer tu código. Y alguien te va a preguntar por qué. Las dos cosas se practican.',
      'En una revisión se habla del código, no de la persona: qué ves, por qué importa y qué propones. En una entrevista, piensa en voz alta.',
      '«Si la lista llega vacía, esta línea truena.\n¿Qué tal si regresamos antes?»',
      pick(
        'Revisas un cambio y ves una consulta dentro de un ciclo. ¿Qué escribes?',
        '«Con 100 filas serían 100 consultas. ¿Y si las traemos juntas con un JOIN?»',
        [
          ['«Esto está mal.»', 'No dice qué, ni por qué, ni cómo seguir.'],
          ['Nada, para no molestar', 'La que se va a molestar es la base de datos, el lunes a las 9.'],
        ],
        'Qué viste, por qué importa, qué propones. Así dan ganas de volver a pedirte revisión.',
      ),
      java(
        'Pregunta clásica de entrevista: ¿son anagramas? Mismas letras en otro orden, sin importar mayúsculas.',
        'boolean anagramas(String a, String b) {\n  return a.equals(b);\n}',
        'boolean anagramas(String a, String b) {\n  char[] x = a.toLowerCase().toCharArray();\n  char[] y = b.toLowerCase().toCharArray();\n  Arrays.sort(x);\n  Arrays.sort(y);\n  return Arrays.equals(x, y);\n}',
        {
          'Roma · amor': 'anagramas("Roma", "amor")',
          'faro · ropa': 'anagramas("faro", "ropa")',
          'aab · abb': 'anagramas("aab", "abb")',
          'sol · soles': 'anagramas("sol", "soles")',
        },
        'Y lo explicaste mientras lo hacías. Eso es lo que buscan.',
        { hints: ['Si ordenas las letras de los dos, ¿qué pasa?', 'toCharArray, Arrays.sort, Arrays.equals'] },
      ),
    ),
    level(
      'La orden de las 02:17',
      'Aquí se escribió «borrar». El cursor sigue parpadeando, en la misma línea. Escribe tú lo que sigue.',
      'Entregar es más que terminar: que otra persona pueda encenderlo, entenderlo y seguirlo. Un README, pruebas, y lo que falta dicho con honestidad.',
      '# Cómo encenderlo\n1. pnpm install\n2. pnpm dev',
      order(
        'Tu entrega. Ordénala como la leería alguien que llega nuevo.',
        [
          'Qué es y para quién',
          'Cómo encenderlo en tu equipo',
          'Cómo correr las pruebas',
          'Cómo está hecho por dentro y por qué',
          'Qué falta y qué no hace',
        ],
        'Quien llegue mañana no va a empezar a oscuras.',
      ),
      java(
        'La última orden. Restaura los nombres: del registro, conserva solo el último nombre guardado de cada calle, en orden alfabético de calle. Formato: a=Eco, b=Sol',
        'String restaurar(List<Nota> registro) {\n  return "";\n}',
        'String restaurar(List<Nota> registro) {\n  Map<String, String> m = new TreeMap<>();\n  for (Nota n : registro) {\n    m.put(n.calle(), n.nombre());\n  }\n  return m.entrySet().stream()\n    .map(e -> e.getKey() + "=" + e.getValue())\n    .collect(Collectors.joining(", "));\n}',
        {
          'la ciudad': 'restaurar(R)',
          'una calle': 'restaurar(List.of(new Nota("z", "Lumen")))',
          'registro vacío': 'restaurar(List.of())',
        },
        'Veinte distritos encendidos. La ciudad sabe cómo se llama, y sabe quién la encendió.',
        {
          before: 'record Nota(String calle, String nombre) { }',
          after: 'List<Nota> R = List.of(new Nota("b", "Luna"), new Nota("a", "Eco"), new Nota("b", "Sol"));',
          hints: [
            'Un TreeMap guarda las claves en orden, y put reemplaza lo anterior.',
            'entrySet().stream(), map y Collectors.joining(", ")',
          ],
        },
      ),
    ),
  ],
);
