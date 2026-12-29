// Del otro lado del río: 12 niveles opcionales de React. Se dibujan y se tocan de verdad, sobre interp/react.ts.
import { bug, district, gap, level, order, pick, react } from './make';

const HOOK = "import { useState } from 'react';\n\n";
export const D21 = district(
  21,
  'Component Harbor',
  'React · opcional',
  196,
  'bit',
  'El puerto del otro lado del río. Las pantallas se arman con piezas, como contenedores de colores.',
  [
    level(
      'Piezas de cristal',
      'Un puerto lleno de cajas y ninguna dice qué trae. Haz una que se presente sola.',
      'Un componente es una función con mayúscula que devuelve JSX: etiquetas dentro del código. Entre llaves { } va cualquier valor. La clase se escribe className.',
      'function Barco() {\n  const nombre = "Luna";\n  return <p className="barco">{nombre}</p>;\n}',
      react(
        'Completa Letrero: un article con un h2 que diga el puerto y un p que diga Abierto hasta las 22.',
        '<Letrero />',
        'function Letrero() {\n  const puerto = "Puerto Sur";\n  const cierre = 22;\n  return <article></article>;\n}',
        'function Letrero() {\n  const puerto = "Puerto Sur";\n  const cierre = 22;\n  return (\n    <article>\n      <h2>{puerto}</h2>\n      <p>Abierto hasta las {cierre}</p>\n    </article>\n  );\n}',
        {
          'el título': "pantalla(<Letrero />).cuenta('h2')",
          'lo que dice': 'pantalla(<Letrero />).texto()',
          'un párrafo': "pantalla(<Letrero />).cuenta('p')",
        },
        'El primer letrero del muelle se enciende.',
        { hints: ['Los valores van entre llaves: {puerto}.', 'Si ocupa varias líneas, envuélvelo en paréntesis.'] },
      ),
      react(
        'Muestra un li por cada barco, con su nombre. Cada uno necesita su key.',
        '<Muelle />',
        'const barcos = [{ id: 7, nombre: "Luna" }, { id: 9, nombre: "Eco" }, { id: 12, nombre: "Sal" }];\n\nfunction Muelle() {\n  return <ul></ul>;\n}',
        'const barcos = [{ id: 7, nombre: "Luna" }, { id: 9, nombre: "Eco" }, { id: 12, nombre: "Sal" }];\n\nfunction Muelle() {\n  return (\n    <ul>\n      {barcos.map((b) => <li key={b.id}>{b.nombre}</li>)}\n    </ul>\n  );\n}',
        {
          'tres barcos': "pantalla(<Muelle />).cuenta('li')",
          'sus nombres': 'pantalla(<Muelle />).texto()',
          'sin avisos': 'pantalla(<Muelle />).avisos()',
        },
        'Tres barcos, tres luces, y cada quien sabe cuál es cuál.',
        {
          must: [
            [
              /key=\{b\.id\}|key=\{\w+\.id\}/,
              'Se ve bien. Usa el id como key: si la lista cambia de orden, el lugar ya no sirve.',
            ],
          ],
          hints: ['barcos.map devuelve una etiqueta por barco.', '<li key={b.id}>{b.nombre}</li>'],
        },
      ),
    ),
    level(
      'Cajas dentro de cajas',
      'Una caja que solo carga tornillos sirve una vez. Una que carga lo que le des sirve siempre. Como yo.',
      'Las props son los datos que recibe un componente. Se sacan entre llaves en el parámetro. children es lo que va entre su etiqueta de abrir y la de cerrar.',
      'function Boya({ color, children }) {\n  return <p className={color}>{children}</p>;\n}\n<Boya color="roja">Cuidado</Boya>',
      react(
        'Escribe Carga({ nombre, kilos }): un p con Té: 40 kg. Si pasa de 100 kilos, agrega un strong que diga Pesada.',
        '<div><Carga nombre="Té" kilos={40} /><Carga nombre="Acero" kilos={900} /></div>',
        'function Carga() {\n  return <p></p>;\n}',
        'function Carga({ nombre, kilos }) {\n  return (\n    <p>\n      {nombre}: {kilos} kg {kilos > 100 && <strong>Pesada</strong>}\n    </p>\n  );\n}',
        {
          té: 'pantalla(<Carga nombre="Té" kilos={40} />).texto()',
          acero: 'pantalla(<Carga nombre="Acero" kilos={900} />).texto()',
          '100 justos': 'pantalla(<Carga nombre="Sal" kilos={100} />).cuenta(\'strong\')',
        },
        'Las grúas ya saben cuál pesa.',
        { hints: ['Saca las props: function Carga({ nombre, kilos }).', '{kilos > 100 && <strong>Pesada</strong>}'] },
      ),
      react(
        'Haz Panel: una section con un h2 para el título y, debajo, lo que le pongan adentro.',
        '<Panel titulo="Muelle 3"><p>Libre</p><p>Con sombra</p></Panel>',
        'function Panel({ titulo }) {\n  return <section>{titulo}</section>;\n}',
        'function Panel({ titulo, children }) {\n  return (\n    <section>\n      <h2>{titulo}</h2>\n      {children}\n    </section>\n  );\n}',
        {
          'con dos cosas': 'pantalla(<Panel titulo="Muelle 3"><p>Libre</p><p>Con sombra</p></Panel>).html()',
          vacío: 'pantalla(<Panel titulo="Bodega" />).html()',
        },
        'Una caja, mil contenidos.',
        { hints: ['Lo de adentro llega en la prop children.', '<h2>{titulo}</h2> y después {children}.'] },
      ),
    ),
    level(
      'Memoria de pez',
      'Pulsé el botón cuarenta veces y sigue diciendo cero. Este puerto no recuerda nada.',
      'useState guarda un dato entre un dibujo y otro. Da el valor y una función para cambiarlo; al cambiarlo, React dibuja otra vez. onClick recibe una función, sin llamarla.',
      'const [abierto, setAbierto] = useState(false);\n<button onClick={() => setAbierto(!abierto)}>Puerta</button>',
      react(
        'Cuenta barcos: un p con el número, un botón Llega que suma y uno Sale que resta sin bajar de 0.',
        '<Contador />',
        `${HOOK}function Contador() {\n  let barcos = 0;\n  return (\n    <div>\n      <p>{barcos}</p>\n      <button onClick={() => { barcos++; }}>Llega</button>\n      <button>Sale</button>\n    </div>\n  );\n}`,
        `${HOOK}function Contador() {\n  const [barcos, setBarcos] = useState(0);\n  return (\n    <div>\n      <p>{barcos}</p>\n      <button onClick={() => setBarcos(barcos + 1)}>Llega</button>\n      <button onClick={() => setBarcos(Math.max(0, barcos - 1))}>Sale</button>\n    </div>\n  );\n}`,
        {
          'llegan dos': "pantalla(<Contador />).pulsa('Llega').pulsa('Llega').lee('p')",
          'llega y sale': "pantalla(<Contador />).pulsa('Llega').pulsa('Sale').lee('p')",
          'sale de más': "pantalla(<Contador />).pulsa('Sale').lee('p')",
        },
        'El muelle lleva la cuenta. Yo también, pero de atunes.',
        { hints: ['Una variable normal se pierde en cada dibujo.', 'const [barcos, setBarcos] = useState(0);'] },
      ),
      pick(
        'Con barcos en 0, ¿cuánto vale después de un solo clic?',
        '1',
        [
          ['3', 'Las tres veces barcos vale 0: ese número no cambia hasta el próximo dibujo.'],
          ['0', 'Sí cambia: las tres piden lo mismo, que valga 1.'],
        ],
        'Para contar desde lo último usa setBarcos((b) => b + 1). Esa sí llega a 3.',
        'onClick={() => {\n  setBarcos(barcos + 1);\n  setBarcos(barcos + 1);\n  setBarcos(barcos + 1);\n}}',
      ),
    ),
    level(
      'El formulario del muelle',
      'El registro acepta barcos sin nombre. Tengo tres que se llaman «». Se confunden mucho.',
      'En un campo controlado el estado manda: value muestra el dato y onChange lo cambia. Al enviar, e.preventDefault() evita que la página se recargue.',
      '<label htmlFor="ciudad">Ciudad</label>\n<input id="ciudad" value={ciudad}\n  onChange={(e) => setCiudad(e.target.value)} />',
      react(
        'Campo Nombre y botón Registrar, apagado si el nombre está vacío. Al enviar, muestra en un p: Registrado: Luna',
        '<Registro />',
        `${HOOK}function Registro() {\n  const [nombre, setNombre] = useState('');\n  const [listo, setListo] = useState('');\n  return (\n    <form>\n      <label>Nombre</label>\n      <input />\n      <button>Registrar</button>\n    </form>\n  );\n}`,
        `${HOOK}function Registro() {\n  const [nombre, setNombre] = useState('');\n  const [listo, setListo] = useState('');\n  const enviar = (e) => {\n    e.preventDefault();\n    setListo(nombre);\n  };\n  return (\n    <form onSubmit={enviar}>\n      <label htmlFor="nombre">Nombre</label>\n      <input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />\n      <button disabled={!nombre.trim()}>Registrar</button>\n      {listo && <p>Registrado: {listo}</p>}\n    </form>\n  );\n}`,
        {
          escribir: "pantalla(<Registro />).escribe('Nombre', 'Luna').valor('Nombre')",
          'vacío: apagado': "pantalla(<Registro />).apagado('Registrar')",
          'espacios: apagado': "pantalla(<Registro />).escribe('Nombre', '   ').apagado('Registrar')",
          registrar: "pantalla(<Registro />).escribe('Nombre', 'Luna').pulsa('Registrar').hay('Registrado: Luna')",
        },
        'Ya no quedan barcos sin nombre. Adiós, «».',
        { hints: ['Une la etiqueta con htmlFor e id.', 'disabled={!nombre.trim()} y onSubmit en el form.'] },
      ),
      bug(
        'Al escribir, el campo no muestra nada. Toca la línea culpable.',
        'js',
        'function Buscar() {\n  const [t, setT] = useState(\'\');\n  return (\n    <input\n      aria-label="Buscar"\n      value={t}\n      onChange={(e) => setT(e.target)}\n    />\n  );\n}',
        7,
        'Esa está bien. ¿Qué se guarda exactamente al teclear?',
        'Guardaba el campo entero, no su texto. Es e.target.value.',
      ),
    ),
    level(
      'Cuando algo pasa afuera',
      'Dejaron un reloj encendido en cada bodega que visitaron. Ahora hay cuarenta tictacs. No duermo.',
      'useEffect corre después de dibujar, para lo que vive fuera de React: relojes, avisos, red. La lista del final dice cuándo repetirlo. Lo que devuelve es la limpieza.',
      'useEffect(() => {\n  document.title = nombre;\n}, [nombre]);',
      react(
        'Un p que cuenta segundos: 0 s, 1 s… Usa setInterval y límpialo al irte.',
        '<Reloj />',
        "import { useEffect, useState } from 'react';\n\nfunction Reloj() {\n  const [s, setS] = useState(0);\n  return <p>{s} s</p>;\n}",
        "import { useEffect, useState } from 'react';\n\nfunction Reloj() {\n  const [s, setS] = useState(0);\n  useEffect(() => {\n    const id = setInterval(() => setS((x) => x + 1), 1000);\n    return () => clearInterval(id);\n  }, []);\n  return <p>{s} s</p>;\n}",
        {
          'al empezar': 'pantalla(<Reloj />).texto()',
          'a los 3 s': 'pantalla(<Reloj />).avanza(3000).texto()',
          'al minuto': 'pantalla(<Reloj />).avanza(60000).texto()',
        },
        'Un solo tictac, y se calla al salir.',
        {
          must: [
            [
              /return\s*\(\s*\)\s*=>[^;]*clearInterval|return\s*\(\s*\)\s*=>\s*\{[^}]*clearInterval/,
              'Cuenta bien, pero nadie apaga el reloj al irse. Devuelve una función con clearInterval.',
            ],
          ],
          hints: [
            'La lista vacía [] hace que corra una sola vez.',
            'setS((x) => x + 1) suma a partir del último valor.',
          ],
        },
      ),
      pick(
        '¿Hace falta un efecto para esto?',
        'No: se calcula al dibujar',
        [
          [
            'Sí, porque depende de otro dato',
            'Si sale de lo que ya tienes, calcularlo basta. Con efecto se dibuja dos veces.',
          ],
          ['Sí, o no se actualiza', 'Cada cambio de kilos vuelve a dibujar, y ahí se recalcula solo.'],
        ],
        'const total = kilos * precio; y ya. El mejor efecto es el que no escribes.',
        'const [total, setTotal] = useState(0);\nuseEffect(() => {\n  setTotal(kilos * precio);\n}, [kilos, precio]);',
      ),
    ),
    level(
      'Trucos que se guardan',
      'Escribí el mismo interruptor en seis bodegas. Mis patitas ya no pueden más. Ponlo en un solo lugar.',
      'Un hook propio es una función que empieza con use y usa otros hooks. Comparte la lógica, no el dato: cada componente tiene su propia copia.',
      'function useNombre() {\n  const [n, setN] = useState("");\n  return { n, setN, vacio: !n.trim() };\n}',
      react(
        'Escribe useInterruptor(inicial): devuelve [encendido, cambiar]. La bodega ya lo usa dos veces.',
        '<Bodega />',
        `${HOOK}function useInterruptor(inicial) {\n  return [inicial, () => {}];\n}\n\nfunction Bodega() {\n  const [luz, cambiarLuz] = useInterruptor(false);\n  const [aire, cambiarAire] = useInterruptor(true);\n  return (\n    <div>\n      <button onClick={cambiarLuz}>Luz</button>\n      <button onClick={cambiarAire}>Aire</button>\n      <p>{luz ? 'Con luz' : 'A oscuras'}, {aire ? 'con aire' : 'sin aire'}</p>\n    </div>\n  );\n}`,
        `${HOOK}function useInterruptor(inicial) {\n  const [encendido, setEncendido] = useState(inicial);\n  const cambiar = () => setEncendido((e) => !e);\n  return [encendido, cambiar];\n}\n\nfunction Bodega() {\n  const [luz, cambiarLuz] = useInterruptor(false);\n  const [aire, cambiarAire] = useInterruptor(true);\n  return (\n    <div>\n      <button onClick={cambiarLuz}>Luz</button>\n      <button onClick={cambiarAire}>Aire</button>\n      <p>{luz ? 'Con luz' : 'A oscuras'}, {aire ? 'con aire' : 'sin aire'}</p>\n    </div>\n  );\n}`,
        {
          'prende la luz': "pantalla(<Bodega />).pulsa('Luz').lee('p')",
          'dos veces': "pantalla(<Bodega />).pulsa('Luz').pulsa('Luz').lee('p')",
          'solo el aire': "pantalla(<Bodega />).pulsa('Aire').lee('p')",
        },
        'Un interruptor, seis bodegas. Mis patitas te lo agradecen.',
        { hints: ['Adentro usa useState, como en cualquier componente.', 'return [encendido, cambiar];'] },
      ),
      bug(
        'Al encender el modo noche, todo truena. Toca la línea que rompe la regla.',
        'js',
        'function Faro({ noche }) {\n  const [on, setOn] = useState(false);\n  if (noche) {\n    const [brillo, setBrillo] = useState(80);\n  }\n  return <button onClick={() => setOn(!on)}>Faro</button>;\n}',
        4,
        'Esa puede estar ahí. ¿Qué cosa no puede aparecer a veces sí y a veces no?',
        'React reconoce los hooks por su orden. Van siempre arriba, fuera de if y de ciclos.',
      ),
    ),
  ],
  (i) => `R${String(i + 1).padStart(2, '0')}`,
);

const FOCOS = "const focos = [{ id: 1, zona: 'sur' }, { id: 2, zona: 'norte' }, { id: 3, zona: 'sur' }];";
export const D22 = district(
  22,
  'Render Pier',
  'React · opcional',
  28,
  'nova',
  'El último muelle. Aquí las piezas se vuelven una aplicación, y la aplicación sale a navegar.',
  [
    level(
      'Rutas en el agua',
      'La aplicación es una sola página, pero la gente quiere compartir el enlace de su barco. Con razón.',
      'El router dibuja un componente según la dirección. Link cambia de dirección sin recargar, y useParams lee la parte que cambia, como :id.',
      '<Routes>\n  <Route path="/" element={<Inicio />} />\n  <Route path="/faros/:id" element={<Faro />} />\n</Routes>',
      react(
        'Hazlo a mano una vez: App guarda la ruta. / muestra Inicio, /barcos muestra Barcos, y lo demás, No existe.',
        '<App />',
        `${HOOK}function App() {\n  const [ruta, setRuta] = useState('/');\n  return (\n    <div>\n      <button onClick={() => setRuta('/')}>Ir al inicio</button>\n      <button onClick={() => setRuta('/barcos')}>Ver barcos</button>\n      <button onClick={() => setRuta('/luna')}>Enlace roto</button>\n      <h1>Inicio</h1>\n    </div>\n  );\n}`,
        `${HOOK}const paginas = { '/': 'Inicio', '/barcos': 'Barcos' };\n\nfunction App() {\n  const [ruta, setRuta] = useState('/');\n  return (\n    <div>\n      <button onClick={() => setRuta('/')}>Ir al inicio</button>\n      <button onClick={() => setRuta('/barcos')}>Ver barcos</button>\n      <button onClick={() => setRuta('/luna')}>Enlace roto</button>\n      <h1>{paginas[ruta] ?? 'No existe'}</h1>\n    </div>\n  );\n}`,
        {
          'al entrar': "pantalla(<App />).lee('h1')",
          barcos: "pantalla(<App />).pulsa('Ver barcos').lee('h1')",
          'ida y vuelta': "pantalla(<App />).pulsa('Ver barcos').pulsa('Ir al inicio').lee('h1')",
          'enlace roto': "pantalla(<App />).pulsa('Enlace roto').lee('h1')",
        },
        'Tres rutas en el agua, y ninguna lleva a la nada.',
        { hints: ['Decide qué mostrar a partir de ruta.', "Un objeto sirve de mapa: paginas[ruta] ?? 'No existe'"] },
      ),
      gap(
        'Ahora con React Router: la lista, un barco por su id y el enlace para llegar.',
        'js',
        '<Routes>\n  <Route path="/barcos" ___={<Barcos />} />\n  <Route path="/barcos/___" element={<Barco />} />\n  <Route path="___" element={<NoExiste />} />\n</Routes>\n\n<Link ___={`/barcos/${b.id}`}>{b.nombre}</Link>\n\nfunction Barco() {\n  const { id } = ___();\n}',
        [['element'], [':id'], ['*'], ['to'], ['useParams']],
        'Cada barco tiene su dirección, y se puede mandar por mensaje.',
        { hints: ['Lo que cambia lleva dos puntos: :id.', 'Link usa to, no href.'] },
      ),
    ),
    level(
      'Pedir desde el muelle',
      'Pides el clima del sur, cambias al norte, y aparece el del sur. La respuesta vieja llegó tarde y nadie la detuvo.',
      'Una pantalla que pide datos pasa por cargando, error, vacío y listo. Al cambiar lo que pides, la limpieza del efecto debe ignorar la respuesta anterior.',
      'useEffect(() => {\n  let vigente = true;\n  pedir(zona).then((d) => {\n    if (vigente) setDatos(d);\n  });\n  return () => { vigente = false; };\n}, [zona]);',
      react(
        'pedir("/barcos") devuelve una promesa con una lista de nombres. Muestra Cargando…, luego un li por barco, o No hay conexión.',
        '<Barcos ruta="/barcos" />',
        "import { useEffect, useState } from 'react';\n\nfunction Barcos({ ruta }) {\n  const [lista, setLista] = useState(null);\n  const [error, setError] = useState(false);\n  // pide los datos al llegar\n  return <p>Cargando…</p>;\n}",
        "import { useEffect, useState } from 'react';\n\nfunction Barcos({ ruta }) {\n  const [lista, setLista] = useState(null);\n  const [error, setError] = useState(false);\n  useEffect(() => {\n    pedir(ruta).then((d) => setLista(d)).catch(() => setError(true));\n  }, [ruta]);\n  if (error) return <p>No hay conexión</p>;\n  if (!lista) return <p>Cargando…</p>;\n  return <ul>{lista.map((n) => <li key={n}>{n}</li>)}</ul>;\n}",
        {
          'mientras llega': 'pantalla(<Barcos ruta="/barcos" />).texto()',
          'ya llegó': 'pantalla(<Barcos ruta="/barcos" />).avanza(900).texto()',
          'sin red': 'pantalla(<Barcos ruta="/roto" />).avanza(900).texto()',
        },
        'El muelle dice siempre en qué va. Nadie se queda mirando una pantalla en blanco.',
        {
          net: { '/barcos': [700, ['Luna', 'Eco', 'Sal']], '/roto': [300, null] },
          hints: ['Tres return: error, cargando y lista.', '.then((d) => setLista(d)).catch(() => setError(true))'],
        },
      ),
      react(
        'Al cambiar de zona rápido, gana la respuesta que llega al final, no la que pediste. Arréglalo.',
        '<Clima />',
        "import { useEffect, useState } from 'react';\n\nfunction Clima() {\n  const [zona, setZona] = useState('sur');\n  const [grados, setGrados] = useState(null);\n  useEffect(() => {\n    pedir(zona).then((d) => setGrados(d.grados));\n  }, [zona]);\n  return (\n    <div>\n      <button onClick={() => setZona('norte')}>Norte</button>\n      <p>{zona}: {grados ?? '…'}</p>\n    </div>\n  );\n}",
        "import { useEffect, useState } from 'react';\n\nfunction Clima() {\n  const [zona, setZona] = useState('sur');\n  const [grados, setGrados] = useState(null);\n  useEffect(() => {\n    let vigente = true;\n    pedir(zona).then((d) => {\n      if (vigente) setGrados(d.grados);\n    });\n    return () => { vigente = false; };\n  }, [zona]);\n  return (\n    <div>\n      <button onClick={() => setZona('norte')}>Norte</button>\n      <p>{zona}: {grados ?? '…'}</p>\n    </div>\n  );\n}",
        {
          'sin prisa': 'pantalla(<Clima />).avanza(3000).texto()',
          'cambio rápido': "pantalla(<Clima />).pulsa('Norte').avanza(3000).texto()",
        },
        'La respuesta vieja toca la puerta y nadie le abre.',
        {
          net: { sur: [2000, { grados: 24 }], norte: [400, { grados: 9 }] },
          hints: [
            'El sur tarda 2 segundos; el norte, menos de uno.',
            'Una variable vigente, y en la limpieza vigente = false.',
          ],
        },
      ),
    ),
    level(
      'Probar como quien usa',
      'La prueba decía «todo bien» y el botón no hacía nada. La prueba nunca lo pulsó.',
      'Testing Library dibuja el componente y lo busca como una persona: por lo que dice o por su rol. userEvent pulsa y escribe; expect comprueba lo que se ve.',
      "render(<Boya />);\nexpect(screen.getByText('Cuidado')).toBeVisible();",
      react(
        'Escribe probar(C): dibuja <C />, pulsa Llega dos veces y devuelve true solo si dice 2 barcos y tiene un botón Llega que sigue encendido.',
        '<Buena />',
        'function probar(C) {\n  const p = pantalla(<C />);\n  return true;\n}',
        "function probar(C) {\n  const p = pantalla(<C />).pulsa('Llega').pulsa('Llega');\n  return p.hay('2 barcos') && !p.apagado('Llega');\n}",
        {
          'el bueno': 'probar(Buena)',
          'no suma': 'probar(Sorda)',
          'se apaga': 'probar(Cansada)',
          'cuenta de más': 'probar(Doble)',
        },
        'La prueba pulsa, mira y no se deja engañar.',
        {
          before:
            'const Buena = () => { const [n, s] = useState(0); return <div><p>{n} barcos</p><button onClick={() => s(n + 1)}>Llega</button></div>; };\nconst Sorda = () => <div><p>0 barcos</p><button>Llega</button></div>;\nconst Cansada = () => { const [n, s] = useState(0); return <div><p>{n} barcos</p><button disabled={n > 1} onClick={() => s(n + 1)}>Llega</button></div>; };\nconst Doble = () => { const [n, s] = useState(0); return <div><p>{n} barcos</p><button onClick={() => s(n + 2)}>Llega</button></div>; };',
          hints: ["pantalla(<C />).pulsa('Llega') se puede encadenar.", "p.hay('2 barcos') y p.apagado('Llega')"],
        },
      ),
      gap(
        'La misma prueba con Vitest y Testing Library.',
        'js',
        "test('cuenta los barcos que llegan', async () => {\n  ___(<Contador />);\n  const boton = screen.___('button', { name: 'Llega' });\n  await userEvent.___(boton);\n  ___(screen.getByText('1 barcos')).toBeVisible();\n});",
        [['render'], ['getByRole'], ['click'], ['expect']],
        'Verde. Y esta vez el verde significa algo.',
        { hints: ['Un botón se busca por su rol.', 'Primero render, al final expect.'] },
      ),
    ),
    level(
      'Rápido y para todas las personas',
      'Doña Sol navega con teclado y mi teléfono tiene seis años. La aplicación nos ignora a las dos.',
      'memo evita dibujar otra vez una pieza si sus props no cambiaron. Y lo que se pulsa es un button con nombre: así sirve con teclado y con lector de pantalla.',
      '<button aria-label="Cerrar" onClick={cerrar}>×</button>',
      react(
        'Arregla la tarjeta: el corazón debe ser un botón llamado Guardar que diga con aria-pressed si está guardado, y la foto necesita alt con el nombre.',
        '<Tarjeta nombre="Luna" />',
        `${HOOK}function Tarjeta({ nombre }) {\n  const [si, setSi] = useState(false);\n  return (\n    <article>\n      <img src="/barco.png" />\n      <h2>{nombre}</h2>\n      <div onClick={() => setSi(!si)}>{si ? '♥' : '♡'}</div>\n    </article>\n  );\n}`,
        `${HOOK}function Tarjeta({ nombre }) {\n  const [si, setSi] = useState(false);\n  return (\n    <article>\n      <img src="/barco.png" alt={nombre} />\n      <h2>{nombre}</h2>\n      <button aria-label="Guardar" aria-pressed={si} onClick={() => setSi(!si)}>{si ? '♥' : '♡'}</button>\n    </article>\n  );\n}`,
        {
          'la foto': "pantalla(<Tarjeta nombre=\"Luna\" />).atributo('img', 'alt')",
          'al empezar': "pantalla(<Tarjeta nombre=\"Luna\" />).atributo('button', 'aria-pressed')",
          guardado: "pantalla(<Tarjeta nombre=\"Luna\" />).pulsa('Guardar').atributo('button', 'aria-pressed')",
        },
        'Doña Sol guarda su barco sin tocar el ratón.',
        { hints: ['Un div no se alcanza con el teclado.', 'aria-label="Guardar" aria-pressed={si}'] },
      ),
      react(
        'Al pulsar Reloj se dibuja también la lista, que no cambió. Haz que Lista no se dibuje de más.',
        '<App />',
        `${HOOK}const App = () => {\n  const [n, setN] = useState(0);\n  return (\n    <div>\n      <button onClick={() => setN(n + 1)}>Reloj {n}</button>\n      <Lista zona="sur" />\n    </div>\n  );\n};\n\nconst Lista = ({ zona }) => {\n  dibujos++;\n  return <p>Barcos del {zona}</p>;\n};`,
        `import { memo, useState } from 'react';\n\nconst App = () => {\n  const [n, setN] = useState(0);\n  return (\n    <div>\n      <button onClick={() => setN(n + 1)}>Reloj {n}</button>\n      <Lista zona="sur" />\n    </div>\n  );\n};\n\nconst Lista = memo(({ zona }) => {\n  dibujos++;\n  return <p>Barcos del {zona}</p>;\n});`,
        {
          'se sigue viendo': "pantalla(<App />).lee('p')",
          'dibujos tras 3 clics':
            "(() => { const antes = dibujos; pantalla(<App />).pulsa('Reloj 0').pulsa('Reloj 1').pulsa('Reloj 2'); return dibujos - antes; })()",
        },
        'Tres clics, un solo dibujo. Mi teléfono respira.',
        {
          before: 'let dibujos = 0;',
          hints: ['memo envuelve al componente.', 'const Lista = memo(({ zona }) => { … });'],
        },
      ),
    ),
    level(
      'Quién manda',
      'El carrito dice tres, el encabezado dice dos y el total dice hola. Cada quien con su copia.',
      'Un dato compartido vive en el padre común y baja por props. Si las reglas crecen, useReducer las junta en una función. Contexto evita pasarlo por diez niveles.',
      "function reducer(estado, accion) {\n  switch (accion.tipo) {\n    case 'vaciar': return [];\n    default: return estado;\n  }\n}",
      react(
        'Los dos hijos tienen su propia copia. Sube el dato a Tienda para que Encabezado y Producto digan lo mismo.',
        '<Tienda />',
        `${HOOK}function Encabezado() {\n  const [n] = useState(0);\n  return <h2>Carrito: {n}</h2>;\n}\nfunction Producto() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>Agregar té</button>;\n}\nfunction Tienda() {\n  return (\n    <div>\n      <Encabezado />\n      <Producto />\n    </div>\n  );\n}`,
        `${HOOK}function Encabezado({ n }) {\n  return <h2>Carrito: {n}</h2>;\n}\nfunction Producto({ agregar }) {\n  return <button onClick={agregar}>Agregar té</button>;\n}\nfunction Tienda() {\n  const [n, setN] = useState(0);\n  return (\n    <div>\n      <Encabezado n={n} />\n      <Producto agregar={() => setN(n + 1)} />\n    </div>\n  );\n}`,
        {
          'al empezar': "pantalla(<Tienda />).lee('h2')",
          'dos tés': "pantalla(<Tienda />).pulsa('Agregar té').pulsa('Agregar té').lee('h2')",
        },
        'Un solo dato, y todos dicen lo mismo.',
        { hints: ['El useState se muda a Tienda.', 'Encabezado recibe n; Producto recibe una función.'] },
      ),
      react(
        'Completa el reducer: agregar suma uno a ese producto, quitar resta uno y lo borra al llegar a 0. Nunca cambies el estado anterior.',
        '<Carrito />',
        "import { useReducer } from 'react';\n\nfunction reducer(carrito, a) {\n  switch (a.tipo) {\n    case 'agregar': return carrito;\n    case 'quitar': return carrito;\n    default: return carrito;\n  }\n}",
        "import { useReducer } from 'react';\n\nfunction reducer(carrito, a) {\n  const n = carrito[a.id] ?? 0;\n  switch (a.tipo) {\n    case 'agregar': return { ...carrito, [a.id]: n + 1 };\n    case 'quitar':\n      if (n > 1) return { ...carrito, [a.id]: n - 1 };\n      return Object.fromEntries(Object.entries(carrito).filter(([id]) => id !== a.id));\n    default: return carrito;\n  }\n}",
        {
          'agregar dos':
            "JSON.stringify(reducer(reducer({}, { tipo: 'agregar', id: 'te' }), { tipo: 'agregar', id: 'te' }))",
          'quitar uno': "JSON.stringify(reducer({ te: 2 }, { tipo: 'quitar', id: 'te' }))",
          'quitar el último': "JSON.stringify(reducer({ te: 1, pan: 1 }, { tipo: 'quitar', id: 'te' }))",
          'no toca el anterior':
            "(() => { const c = { te: 1 }; reducer(c, { tipo: 'agregar', id: 'te' }); return JSON.stringify(c); })()",
          'en pantalla': "pantalla(<Carrito />).pulsa('Más té').pulsa('Más té').pulsa('Menos té').texto()",
        },
        'Las reglas viven en un solo lugar, y se prueban sin pantalla.',
        {
          after:
            "function Carrito() {\n  const [c, enviar] = useReducer(reducer, {});\n  return <div><p>Té: {c.te ?? 0}</p><button onClick={() => enviar({ tipo: 'agregar', id: 'te' })}>Más té</button><button onClick={() => enviar({ tipo: 'quitar', id: 'te' })}>Menos té</button></div>;\n}",
          hints: [
            '{ ...carrito, [a.id]: n + 1 } crea uno nuevo.',
            'Para borrar: Object.entries, filter y Object.fromEntries.',
          ],
        },
      ),
    ),
    level(
      'La botadura',
      'Hoy se bota el barco. Lista, filtro, alta y avisos. Lo armas tú, pieza por pieza, y yo rompo la botella.',
      'Un proyecto se arma por capas: primero la pantalla quieta, luego el estado mínimo, luego lo que se mueve. Lo que se puede calcular no se guarda.',
      '1. pantalla sin datos de verdad\n2. ¿qué cambia? eso es estado\n3. ¿qué se calcula? eso no',
      react(
        'Tablero de focos: filtra por zona al escribir en Zona, y muestra cuántos hay: 2 de 3. Sin resultados, Nada por aquí.',
        '<Tablero />',
        `${HOOK}${FOCOS}\n\nfunction Tablero() {\n  return <h2>Focos</h2>;\n}`,
        `${HOOK}${FOCOS}\n\nfunction Tablero() {\n  const [zona, setZona] = useState('');\n  const vistos = focos.filter((f) => f.zona.includes(zona.trim().toLowerCase()));\n  return (\n    <section>\n      <h2>Focos</h2>\n      <label htmlFor="zona">Zona</label>\n      <input id="zona" value={zona} onChange={(e) => setZona(e.target.value)} />\n      <p>{vistos.length} de {focos.length}</p>\n      {vistos.length === 0 ? <p>Nada por aquí</p> : <ul>{vistos.map((f) => <li key={f.id}>Foco {f.id} · {f.zona}</li>)}</ul>}\n    </section>\n  );\n}`,
        {
          'sin filtro': "pantalla(<Tablero />).hay('3 de 3')",
          'solo sur': "pantalla(<Tablero />).escribe('Zona', 'sur').hay('2 de 3')",
          'con mayúscula': "pantalla(<Tablero />).escribe('Zona', 'NORTE').hay('1 de 3')",
          'sin resultados': "pantalla(<Tablero />).escribe('Zona', 'luna').hay('Nada por aquí')",
          'en lista': "pantalla(<Tablero />).escribe('Zona', 'sur').cuenta('li')",
        },
        'El tablero responde a cada letra.',
        {
          hints: ['Lo único que se guarda es lo que alguien escribe.', 'vistos se calcula con filter en cada dibujo.'],
        },
      ),
      react(
        'La pieza final, por tu cuenta: tareas del puerto. Campo Tarea y botón Agregar; cada una con una casilla que lleva su nombre; y arriba, Faltan 1 de 2.',
        '<Puerto />',
        `${HOOK}function Puerto() {\n  const [tareas, setTareas] = useState([]);\n  return <h2>Tareas del puerto</h2>;\n}`,
        `${HOOK}function Puerto() {\n  const [tareas, setTareas] = useState([]);\n  const [texto, setTexto] = useState('');\n  const faltan = tareas.filter((t) => !t.lista).length;\n  const agregar = (e) => {\n    e.preventDefault();\n    if (!texto.trim()) return;\n    setTareas([...tareas, { id: tareas.length + 1, texto: texto.trim(), lista: false }]);\n    setTexto('');\n  };\n  const cambiar = (id) => setTareas(tareas.map((t) => (t.id === id ? { ...t, lista: !t.lista } : t)));\n  return (\n    <form onSubmit={agregar}>\n      <h2>Tareas del puerto</h2>\n      <p>Faltan {faltan} de {tareas.length}</p>\n      <label htmlFor="tarea">Tarea</label>\n      <input id="tarea" value={texto} onChange={(e) => setTexto(e.target.value)} />\n      <button>Agregar</button>\n      <ul>\n        {tareas.map((t) => (\n          <li key={t.id}>\n            <label>\n              <input type="checkbox" checked={t.lista} onChange={() => cambiar(t.id)} />\n              {t.texto}\n            </label>\n          </li>\n        ))}\n      </ul>\n    </form>\n  );\n}`,
        {
          'al empezar': "pantalla(<Puerto />).hay('Faltan 0 de 0')",
          'agrega dos': "dos().hay('Faltan 2 de 2')",
          'el campo se vacía': "dos().valor('Tarea')",
          'marca una': "dos().marca('Pintar').hay('Faltan 1 de 2')",
          'y la desmarca': "dos().marca('Pintar').marca('Pintar').hay('Faltan 2 de 2')",
          'vacía no cuenta': "pantalla(<Puerto />).escribe('Tarea', '  ').pulsa('Agregar').hay('Faltan 0 de 0')",
        },
        'La botella se rompe, el barco entra al agua y flota. Lo hiciste tú, pieza por pieza.',
        {
          after:
            "const dos = () => pantalla(<Puerto />).escribe('Tarea', 'Pintar').pulsa('Agregar').escribe('Tarea', 'Barrer').pulsa('Agregar');",
          hints: [
            'Cada tarea: { id, texto, lista }.',
            'map crea una lista nueva con una tarea cambiada: { ...t, lista: !t.lista }.',
          ],
        },
      ),
      order(
        'Antes de zarpar. Ordena la lista de salida.',
        [
          'Correr las pruebas',
          'Recorrerla solo con el teclado',
          'Probarla con red lenta y sin red',
          'Armar la versión de producción',
          'Publicarla y revisar que abra',
        ],
        'El otro lado del río también tiene luz.',
      ),
    ),
  ],
  (i) => `R${String(i + 7).padStart(2, '0')}`,
);
