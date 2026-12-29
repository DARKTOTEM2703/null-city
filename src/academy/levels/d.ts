// Distritos 13 a 16: HTML y CSS, JavaScript, TypeScript y Angular.
import { failed, wrap } from '../interp/lib';
import { PromiseV } from '../interp/run';
import { bug, district, gap, js, level, order, pick, web } from './make';

const text = (d: Document, s: string) => d.querySelector(s)?.textContent?.trim() ?? '';
const box = (d: Document, s: string) => d.querySelector(s)?.getBoundingClientRect() ?? new DOMRect();
const boxes = (d: Document, s: string) => [...d.querySelectorAll(s)].map((e) => e.getBoundingClientRect());
const css = (w: Window, d: Document, s: string, p: string) => {
  const e = d.querySelector(s);
  return e ? w.getComputedStyle(e).getPropertyValue(p) : '';
};
const near = (a: number, b: number) => Math.abs(a - b) < 2;
const FOCOS =
  '<main class="invernadero">\n  <article class="foco">Rosa</article>\n  <article class="foco">Lirio</article>\n  <article class="foco">Menta</article>\n</main>';
const LOOK = 'body{margin:0;padding:16px;font:16px system-ui;background:#0f1f1a;color:#eafff5}';

export const D13 = district(
  13,
  'Glass Garden',
  'HTML y CSS',
  150,
  'tia',
  'Un invernadero de cristal que se veía en toda la ciudad. Hoy es una hoja en blanco.',
  [
    level(
      'Los huesos',
      'Todo estaba hecho con cajas iguales. Ni yo distinguía el título del piso.',
      'HTML dice qué es cada cosa: h1 es el título, nav la navegación, main lo principal, ul una lista con sus li. Eso lo entienden personas y lectores de pantalla.',
      '<main>\n  <h1>Café Lúmen</h1>\n  <p>Abierto de noche</p>\n</main>',
      web(
        'Escribe un main con un título h1 que diga Glass Garden y una lista ul con tres plantas.',
        'html',
        '<div>Glass Garden</div>',
        LOOK,
        '<main>\n  <h1>Glass Garden</h1>\n  <ul>\n    <li>Rosa</li>\n    <li>Lirio</li>\n    <li>Menta</li>\n  </ul>\n</main>',
        [
          { label: 'título', ok: (d) => text(d, 'main h1') === 'Glass Garden' },
          { label: 'lista', ok: (d) => Boolean(d.querySelector('main ul')) },
          { label: '3 plantas', ok: (d) => d.querySelectorAll('main ul > li').length === 3 },
        ],
        'El invernadero ya tiene huesos.',
        { hints: ['Todo va dentro de <main>.', '<ul><li>Rosa</li>…</ul>'] },
      ),
      pick(
        'Quieres que algo haga una acción al pulsarlo, sin cambiar de página. ¿Qué usas?',
        '<button>',
        [
          ['<div onclick>', 'No se alcanza con el teclado ni se anuncia como botón. Habría que rehacer todo a mano.'],
          ['<a href="#">', 'Un enlace lleva a otro lugar. Si no lleva a ninguno, es un botón.'],
        ],
        'La etiqueta correcta ya trae teclado, foco y nombre. Gratis.',
      ),
    ),
    level(
      'A cada planta su color',
      'Quiero todas verdes, menos la rosa. Y no una por una, que tengo doscientas.',
      'Un selector dice a quién le toca el estilo: por etiqueta (p), por clase (.foco) o por id (#uno). Si dos chocan, gana el más específico.',
      '.aviso {\n  color: orange;\n  padding: 8px;\n}',
      web(
        'Pinta las letras de .planta en rgb(120, 220, 150), y las de .rosa en rgb(255, 130, 170).',
        'css',
        '<p class="planta">Lirio</p>\n<p class="planta rosa">Rosa</p>\n<p>Letrero</p>',
        'p {\n  color: white;\n}',
        '.planta { color: rgb(120, 220, 150); }\n.rosa { color: rgb(255, 130, 170); }',
        [
          { label: 'lirio verde', ok: (d, w) => css(w, d, '.planta:not(.rosa)', 'color') === 'rgb(120, 220, 150)' },
          { label: 'rosa rosa', ok: (d, w) => css(w, d, '.rosa', 'color') === 'rgb(255, 130, 170)' },
          {
            label: 'letrero igual',
            ok: (d, w) => !['rgb(120, 220, 150)', 'rgb(255, 130, 170)'].includes(css(w, d, 'p:not(.planta)', 'color')),
          },
        ],
        'El verde cubre los cristales y la rosa se da su lugar.',
        { hints: ['Una clase se escribe con punto.', 'La regla de .rosa va después de la de .planta.'] },
      ),
      pick(
        'Las dos reglas le tocan al mismo párrafo. ¿De qué color queda?',
        'Verde: la clase pesa más que la etiqueta',
        [
          ['Rojo: es la última', 'El orden solo desempata cuando pesan lo mismo.'],
          ['Una mezcla', 'Los colores no se mezclan: gana uno.'],
        ],
        'Id, clase, etiqueta. En ese orden de peso.',
        '.planta { color: green; }\np { color: red; }',
      ),
    ),
    level(
      'En fila',
      'Las macetas se amontonan una encima de otra. Las quiero en fila y con aire entre ellas.',
      'display: flex acomoda a los hijos en fila. gap da espacio; justify-content reparte a lo largo; align-items alinea a lo alto.',
      '.barra {\n  display: flex;\n  gap: 8px;\n  justify-content: center;\n}',
      web(
        'Pon los tres focos en fila, con 20px de separación y repartidos para que el último toque la orilla derecha.',
        'css',
        FOCOS,
        '.invernadero {\n  \n}\n.foco { width: 80px; padding: 12px; background: #1f5a43; }',
        '.invernadero {\n  display: flex;\n  gap: 20px;\n  justify-content: space-between;\n}\n.foco { width: 80px; padding: 12px; background: #1f5a43; }',
        [
          {
            label: 'en fila',
            ok: (d) => {
              const b = boxes(d, '.foco');
              return b.length === 3 && b.every((x) => near(x.top, b[0].top)) && b[1].left > b[0].right;
            },
          },
          { label: 'separados', ok: (d, w) => css(w, d, '.invernadero', 'column-gap') === '20px' },
          { label: 'hasta la orilla', ok: (d) => near(boxes(d, '.foco')[2].right, box(d, '.invernadero').right) },
        ],
        'Las macetas se forman solas, muy educadas.',
        { hints: ['Los estilos van en el padre, .invernadero.', 'justify-content: space-between;'] },
      ),
      web(
        'Centra el letrero en medio del cristal, a lo ancho y a lo alto.',
        'css',
        '<div class="cristal"><p class="letrero">Abierto</p></div>',
        '.cristal {\n  height: 200px;\n  background: #1f5a43;\n}\n.letrero { margin: 0; }',
        '.cristal {\n  height: 200px;\n  background: #1f5a43;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}\n.letrero { margin: 0; }',
        [
          {
            label: 'a lo ancho',
            ok: (d) => {
              const a = box(d, '.cristal'),
                b = box(d, '.letrero');
              return b.width < a.width / 2 && near((a.left + a.right) / 2, (b.left + b.right) / 2);
            },
          },
          {
            label: 'a lo alto',
            ok: (d) => {
              const a = box(d, '.cristal'),
                b = box(d, '.letrero');
              return a.height > 150 && near((a.top + a.bottom) / 2, (b.top + b.bottom) / 2);
            },
          },
        ],
        'Justo al centro. Cuarenta años intentándolo.',
        { hints: ['El padre necesita display: flex.', 'justify-content y align-items, los dos en center.'] },
      ),
    ),
    level(
      'Que quepa en todos lados',
      'En mi teléfono se ve la mitad de una maceta. En la pantalla grande, tres hormigas.',
      'grid acomoda en columnas. repeat(auto-fit, minmax(150px, 1fr)) mete las que quepan. @media cambia reglas según el ancho.',
      '.galeria {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 10px;\n}',
      web(
        'Pon los focos en tres columnas iguales, con 16px entre ellas.',
        'css',
        FOCOS,
        '.invernadero {\n  \n}\n.foco { padding: 12px; background: #1f5a43; }',
        '.invernadero {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}\n.foco { padding: 12px; background: #1f5a43; }',
        [
          {
            label: 'tres columnas',
            ok: (d) => {
              const b = boxes(d, '.foco');
              return b.length === 3 && near(b[0].top, b[2].top) && b[2].left > b[1].left;
            },
          },
          {
            label: 'iguales',
            ok: (d) => {
              const b = boxes(d, '.foco');
              return near(b[0].width, b[1].width) && near(b[1].width, b[2].width) && near(b[1].left - b[0].right, 16);
            },
          },
          { label: 'llenan el ancho', ok: (d) => near(boxes(d, '.foco')[2].right, box(d, '.invernadero').right) },
        ],
        'Tres columnas parejas, como cristales.',
        { hints: ['1fr es una parte igual del espacio.', 'grid-template-columns: repeat(3, 1fr);'] },
      ),
      web(
        'Esta pantalla mide 320px. Con un @media para menos de 480px, pon todo en una sola columna.',
        'css',
        FOCOS,
        '.invernadero {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}\n.foco { padding: 12px; background: #1f5a43; }',
        '.invernadero {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 16px;\n}\n.foco { padding: 12px; background: #1f5a43; }\n@media (max-width: 480px) {\n  .invernadero { grid-template-columns: 1fr; }\n}',
        [
          {
            label: 'una columna',
            ok: (d) => {
              const b = boxes(d, '.foco');
              return b.length === 3 && b[1].top > b[0].bottom - 1 && near(b[0].left, b[1].left);
            },
          },
          { label: 'sin salirse', ok: (d) => d.documentElement.scrollWidth <= 321 },
          { label: 'con @media', ok: (d) => [...d.styleSheets].some((s) => [...s.cssRules].some((r) => 'media' in r)) },
        ],
        'El invernadero cabe en un bolsillo.',
        {
          width: 320,
          hints: [
            'El @media va al final, después de la regla normal.',
            '@media (max-width: 480px) { .invernadero { grid-template-columns: 1fr; } }',
          ],
        },
      ),
    ),
    level(
      'Para todas las personas',
      'Doña Sol no ve bien y usa lector de pantalla. Tu formulario le dijo: «campo, campo, botón».',
      'Cada campo necesita un label unido por for e id. Una imagen con información lleva alt. El botón dice qué hace.',
      '<label for="correo">Correo</label>\n<input id="correo" type="email">',
      web(
        'Arregla el formulario: une cada label con su campo, ponle alt a la imagen y texto al botón.',
        'html',
        '<form>\n  <img src="rosa.png">\n  <label>Nombre</label>\n  <input id="nombre">\n  <label>Correo</label>\n  <input id="correo" type="email">\n  <button></button>\n</form>',
        LOOK,
        '<form>\n  <img src="rosa.png" alt="Rosa del invernadero">\n  <label for="nombre">Nombre</label>\n  <input id="nombre">\n  <label for="correo">Correo</label>\n  <input id="correo" type="email">\n  <button>Reservar</button>\n</form>',
        [
          {
            label: 'nombre',
            ok: (d) =>
              /nombre/i.test((d.getElementById('nombre') as HTMLInputElement | null)?.labels?.[0]?.textContent ?? ''),
          },
          {
            label: 'correo',
            ok: (d) =>
              /correo/i.test((d.getElementById('correo') as HTMLInputElement | null)?.labels?.[0]?.textContent ?? ''),
          },
          { label: 'imagen', ok: (d) => (d.querySelector('img')?.alt.trim().length ?? 0) > 2 },
          { label: 'botón', ok: (d) => text(d, 'button').length > 2 },
        ],
        '«Nombre, campo de texto. Reservar, botón.» Doña Sol sonríe.',
        { hints: ['for lleva el mismo texto que el id del campo.', '<img src="rosa.png" alt="Rosa del invernadero">'] },
      ),
      pick(
        'El error de un campo se marca solo poniéndolo en rojo. ¿Qué falta?',
        'Un texto que diga qué pasó',
        [
          ['Un rojo más fuerte', 'Hay quien no distingue el rojo, y quien no ve la pantalla.'],
          ['Un sonido', 'Tampoco dice qué hay que corregir.'],
        ],
        'El color ayuda, pero nunca puede ser la única señal.',
      ),
    ),
    level(
      'La pantalla del invernadero',
      'Hazme un tablero: encabezado arriba, menú a un lado y lo importante al centro. Tú sabes cómo.',
      'Una pantalla de administración suele ser una rejilla: grid con una columna fija y otra que ocupa el resto (200px 1fr).',
      '.marco {\n  display: grid;\n  grid-template-columns: 1fr 100px;\n}',
      web(
        'El menú mide 160px y va a la izquierda; main ocupa el resto, a su derecha. El encabezado va arriba, a todo lo ancho.',
        'css',
        '<div class="panel">\n  <header>Glass Garden</header>\n  <nav>Plantas</nav>\n  <main>Hoy: 24°</main>\n</div>',
        '.panel {\n  \n}\nheader, nav, main { padding: 12px; background: #1f5a43; }',
        '.panel {\n  display: grid;\n  grid-template-columns: 160px 1fr;\n  gap: 8px;\n}\nheader { grid-column: 1 / -1; }\nheader, nav, main { padding: 12px; background: #1f5a43; }',
        [
          { label: 'menú de 160', ok: (d) => near(box(d, 'nav').width, 160) },
          {
            label: 'lado a lado',
            ok: (d) => near(box(d, 'nav').top, box(d, 'main').top) && box(d, 'main').left >= box(d, 'nav').right,
          },
          { label: 'main llena', ok: (d) => near(box(d, 'main').right, box(d, '.panel').right) },
          {
            label: 'encabezado',
            ok: (d) =>
              near(box(d, 'header').width, box(d, '.panel').width) && box(d, 'header').bottom <= box(d, 'nav').top + 1,
          },
        ],
        'El tablero se enciende detrás del cristal.',
        {
          hints: ['grid-template-columns: 160px 1fr;', 'header { grid-column: 1 / -1; } lo estira de orilla a orilla.'],
        },
      ),
      web(
        'Una tarjeta por planta. Escribe un section con h2 «Plantas» y dos article, cada uno con h3 y un botón «Regar».',
        'html',
        '<section>\n</section>',
        LOOK,
        '<section>\n  <h2>Plantas</h2>\n  <article>\n    <h3>Rosa</h3>\n    <button>Regar</button>\n  </article>\n  <article>\n    <h3>Menta</h3>\n    <button>Regar</button>\n  </article>\n</section>',
        [
          { label: 'título', ok: (d) => text(d, 'section h2') === 'Plantas' },
          { label: 'dos tarjetas', ok: (d) => d.querySelectorAll('section article').length === 2 },
          {
            label: 'con nombre',
            ok: (d) =>
              [...d.querySelectorAll('article')].every(
                (a) => (a.querySelector('h3')?.textContent?.trim().length ?? 0) > 1,
              ) && d.querySelectorAll('article h3').length === 2,
          },
          {
            label: 'botones',
            ok: (d) =>
              [...d.querySelectorAll('article button')].filter((b) => /regar/i.test(b.textContent ?? '')).length === 2,
          },
        ],
        'El invernadero vuelve a verse desde toda la ciudad.',
        { hints: ['Cada article lleva su h3 y su button.', 'Copia la primera tarjeta y cambia el nombre.'] },
      ),
    ),
  ],
);

export const D14 = district(
  14,
  'Script Alley',
  'JavaScript',
  52,
  'bit',
  'Un callejón de letreros que se mueven, contestan y a veces prometen cosas.',
  [
    level(
      'Otro idioma, mismo barrio',
      'Se parece a Java como yo a un tigre. Mismo aire, otra energía.',
      'const guarda algo que no se reasigna; let, algo que sí. Las funciones se escriben con =>. Entre comillas invertidas, ${ } mete un valor en el texto.',
      'const saluda = (n) => `Hola, ${n}`;\nsaluda("Bit")   // "Hola, Bit"',
      js(
        'Escribe la función letrero(nombre, abierto): devuelve Bar Sol: abierto, o Bar Sol: cerrado.',
        'const letrero = (nombre, abierto) => nombre;',
        'const letrero = (nombre, abierto) => `${nombre}: ${abierto ? "abierto" : "cerrado"}`;',
        { abierto: 'letrero("Bar Sol", true)', cerrado: 'letrero("Cine Luna", false)' },
        'Los letreros parpadean con noticias frescas.',
        { hints: ['condición ? "sí" : "no"', '`${nombre}: …`'] },
      ),
      pick(
        '¿Qué da cada comparación?',
        'true y luego false',
        [
          ['true y true', '=== también compara el tipo: un texto no es un número.'],
          ['false y false', '== convierte antes de comparar, así que "5" se vuelve 5.'],
        ],
        'Usa === siempre. El otro adivina, y adivina raro.',
        '"5" == 5\n"5" === 5',
      ),
    ),
    level(
      'Listas con chispa',
      'Cien letreros y me piden «solo los rojos, en grande». Con una línea. Una.',
      'map transforma cada elemento, filter deja los que cumplen, y reduce los junta en uno. Devuelven algo nuevo y no tocan el original.',
      '[1, 2, 3].map((n) => n * 2)        // [2, 4, 6]\n[1, 2, 3].filter((n) => n > 1)     // [2, 3]',
      js(
        'Devuelve los nombres, en mayúsculas, de los letreros de color rojo.',
        'function rojos(lista) {\n  return lista;\n}',
        'function rojos(lista) {\n  return lista.filter((l) => l.color === "rojo").map((l) => l.nombre.toUpperCase());\n}',
        { 'dos rojos': 'rojos(calle)', ninguno: 'rojos([{ nombre: "mar", color: "azul" }])' },
        'Solo quedan los rojos, y gritan.',
        {
          before:
            'const calle = [\n  { nombre: "sol", color: "rojo" },\n  { nombre: "mar", color: "azul" },\n  { nombre: "eco", color: "rojo" },\n];',
          hints: ['Primero filtra, luego transforma.', 'l.nombre.toUpperCase()'],
        },
      ),
      js(
        'Suma el consumo total de la calle.',
        'function consumo(lista) {\n  return 0;\n}',
        'function consumo(lista) {\n  return lista.reduce((s, l) => s + l.watts, 0);\n}',
        { tres: 'consumo([{ watts: 10 }, { watts: 25 }, { watts: 5 }])', vacía: 'consumo([])' },
        'El medidor del callejón vuelve a girar.',
        { hints: ['reduce recibe una función y desde dónde empieza.', '(s, l) => s + l.watts, 0'] },
      ),
    ),
    level(
      'Cuando alguien pulsa',
      'Pusieron un botón que no hace nada. Lo he pulsado cuarenta veces. Por si acaso.',
      'La página avisa lo que pasa con eventos. Buscas un elemento, le dices qué evento escuchar y qué función correr.',
      'const puerta = document.querySelector("#puerta");\npuerta.addEventListener("click", () => {\n  puerta.textContent = "Abierta";\n});',
      gap(
        'Al pulsar el botón, el letrero cambia su texto a Encendido y gana la clase neon.',
        'js',
        'const boton = document.___("#encender");\nconst letrero = document.querySelector("#letrero");\n\nboton.___("___", () => {\n  letrero.___ = "Encendido";\n  letrero.classList.___("neon");\n});',
        [['querySelector'], ['addEventListener'], ['click'], ['textContent', 'innerText'], ['add']],
        'El botón cuarenta y uno sí funcionó.',
        { hints: ['Escuchar es addEventListener.', 'classList.add agrega una clase.'] },
      ),
      pick(
        'Vas a mostrar un nombre que escribió otra persona. ¿Cuál es seguro?',
        'letrero.textContent = nombre',
        [
          [
            'letrero.innerHTML = nombre',
            'Si el nombre trae etiquetas, el navegador las obedece. Eso es un ataque XSS.',
          ],
          ['letrero.innerHTML = `<b>${nombre}</b>`', 'La negrita no protege: el nombre sigue entrando como HTML.'],
        ],
        'Lo que escribe la gente es texto. Nunca código.',
      ),
    ),
    level(
      'Promesas',
      '«Ahorita te traigo el dato.» Una promesa es eso, pero con consecuencias.',
      'Una promesa es un valor que llegará después. then corre cuando llega; catch, si algo falló. Cada then puede devolver algo para el siguiente.',
      'pedir("clima")\n  .then((c) => c.grados)\n  .catch(() => "sin datos")',
      js(
        'pedir(zona) devuelve una promesa con { grados }. Devuelve Hay 24° o, si falla, Sin señal.',
        'function clima(zona) {\n  return pedir(zona);\n}',
        'function clima(zona) {\n  return pedir(zona)\n    .then((c) => `Hay ${c.grados}°`)\n    .catch(() => "Sin señal");\n}',
        { sur: 'clima("sur")', norte: 'clima("norte")', 'la luna': 'clima("luna")' },
        'El letrero del clima cumple lo que promete.',
        {
          host: {
            pedir: wrap((z: unknown) =>
              z === 'sur'
                ? new PromiseV(wrap({ grados: 24 }))
                : z === 'norte'
                  ? new PromiseV(wrap({ grados: 9 }))
                  : failed('sin red'),
            ),
          },
          hints: ['then recibe el dato ya listo.', '.catch(() => "Sin señal") va al final.'],
        },
      ),
      pick(
        '¿En qué orden se escribe?',
        'A, C, B',
        [
          ['A, B, C', 'La promesa no se cuela: espera a que termine lo que ya está corriendo.'],
          ['B, A, C', 'El then nunca corre antes que el código normal que lo rodea.'],
        ],
        'Lo que promete espera su turno. Hasta cuando ya está listo.',
        'console.log("A");\nPromise.resolve().then(() => console.log("B"));\nconsole.log("C");',
      ),
    ),
    level(
      'Esperar sin enredarse',
      'Doce then uno dentro de otro. Parecía escalera de caracol. Me mareé y soy un gato.',
      'async marca una función que espera. await se detiene en una promesa hasta que llega el valor. Los errores se atrapan con try y catch.',
      'async function abrir() {\n  const llave = await pedirLlave();\n  return llave.id;\n}',
      js(
        'Pide el usuario y, con su zona, pide el clima. Devuelve Ana, 24°. Si algo falla, devuelve Sin señal.',
        'async function saludo(id) {\n  const u = pedirUsuario(id);\n  return u.nombre;\n}',
        'async function saludo(id) {\n  try {\n    const u = await pedirUsuario(id);\n    const c = await pedirClima(u.zona);\n    return `${u.nombre}, ${c.grados}°`;\n  } catch (e) {\n    return "Sin señal";\n  }\n}',
        { Ana: 'saludo(1)', 'Beto, sin clima': 'saludo(2)', 'no existe': 'saludo(9)' },
        'Un paso, luego otro. Sin escalera.',
        {
          host: {
            pedirUsuario: wrap((i: unknown) =>
              i === 1
                ? new PromiseV(wrap({ nombre: 'Ana', zona: 'sur' }))
                : i === 2
                  ? new PromiseV(wrap({ nombre: 'Beto', zona: 'luna' }))
                  : failed('no existe'),
            ),
            pedirClima: wrap((z: unknown) => (z === 'sur' ? new PromiseV(wrap({ grados: 24 })) : failed('sin red'))),
          },
          hints: ['Cada petición necesita su await.', 'Envuelve las dos en un try.'],
        },
      ),
      js(
        'Pide las tres zonas a la vez, no una tras otra, y devuelve los grados en una lista.',
        'async function todas(zonas) {\n  return [];\n}',
        'async function todas(zonas) {\n  const r = await Promise.all(zonas.map((z) => pedirClima(z)));\n  return r.map((c) => c.grados);\n}',
        { 'tres zonas': 'todas(["sur", "norte", "puerto"])', una: 'todas(["norte"])' },
        'Tres letreros se encienden al mismo tiempo.',
        {
          host: {
            pedirClima: wrap(
              (z: unknown) =>
                new PromiseV(
                  wrap({ grados: ({ sur: 24, norte: 9, puerto: 17 } as Record<string, number>)[String(z)] }),
                ),
            ),
          },
          must: [[/Promise\.all/, 'Da bien, pero una espera a la otra. Con Promise.all salen las tres juntas.']],
          hints: ['map convierte zonas en promesas.', 'await Promise.all(zonas.map(…))'],
        },
      ),
    ),
    level(
      'El cliente del callejón',
      'Todo junto: pide, revisa, muestra. Y si se cae, dilo con calma. Va por tu cuenta.',
      'fetch solo falla si no hay red. Un 404 o un 500 llegan como respuesta normal: hay que revisar res.ok antes de leer.',
      'const res = await fetch("/api/focos");\nif (!res.ok) throw new Error(res.status);\nconst datos = await res.json();',
      js(
        'Pide /api/letreros. Si res.ok, devuelve cuántos hay: 2 letreros. Si no, Error 500 con su número. Sin red: Sin conexión.',
        'async function cargar(ruta) {\n  const res = await fetch(ruta);\n  const datos = await res.json();\n  return `${datos.length} letreros`;\n}',
        'async function cargar(ruta) {\n  try {\n    const res = await fetch(ruta);\n    if (!res.ok) return `Error ${res.status}`;\n    const datos = await res.json();\n    return `${datos.length} letreros`;\n  } catch (e) {\n    return "Sin conexión";\n  }\n}',
        {
          'todo bien': 'cargar("/api/letreros")',
          'servidor caído': 'cargar("/api/roto")',
          'sin red': 'cargar("/sin-red")',
        },
        'El callejón entero contesta. Hasta cuando dice que no.',
        {
          host: {
            fetch: wrap((r: unknown) =>
              r === '/api/letreros'
                ? new PromiseV(wrap({ ok: true, status: 200, json: () => new PromiseV(wrap(['sol', 'eco'])) }))
                : r === '/api/roto'
                  ? new PromiseV(wrap({ ok: false, status: 500, json: () => failed('no es JSON') }))
                  : failed('red'),
            ),
          },
          hints: ['Revisa res.ok antes de leer.', 'try envuelve todo; catch es para cuando no hay red.'],
        },
      ),
      order(
        'Al buscar, la pantalla debe decir siempre qué está pasando. Ordena los pasos.',
        [
          'mostrar("Buscando…");',
          'const res = await fetch(url);',
          'if (!res.ok) return mostrar("No se pudo. Intenta otra vez.");',
          'const datos = await res.json();',
          'if (datos.length === 0) return mostrar("No hay letreros aquí.");',
          'pintar(datos);',
        ],
        'Cargando, error, vacío y listo. Script Alley no se queda callado.',
      ),
    ),
  ],
);

export const D15 = district(
  15,
  'Type Foundry',
  'TypeScript',
  215,
  'eco',
  'La fundición. Aquí cada pieza tenía su molde, hasta que alguien aceptó piezas de cualquier forma.',
  [
    level(
      'El molde',
      'Una pieza llegó diciendo ser un número. Era un texto. La máquina no volvió a ser la misma.',
      'TypeScript es JavaScript con tipos: dices qué forma tiene cada dato y el editor avisa antes de correr. unknown obliga a revisar antes de usar.',
      'function doble(n: number): number {\n  return n * 2;\n}',
      gap(
        'Ponle molde a la función: recibe un nombre y una lista de medidas, y devuelve un texto.',
        'ts',
        'function pieza(nombre: ___, medidas: ___): ___ {\n  const total = medidas.reduce((a, b) => a + b, 0);\n  return `${nombre}: ${total}`;\n}',
        [['string'], ['number[]', 'Array<number>'], ['string']],
        'Cada pieza cae en su molde.',
        { hints: ['Una lista de números: number[].', 'Lo que sale es un texto.'] },
      ),
      js(
        'El dato puede ser texto o número. Devuelve el largo del texto, o el número tal cual. Revisa con typeof.',
        'function medida(x: string | number): number {\n  return x.length;\n}',
        'function medida(x: string | number): number {\n  if (typeof x === "string") return x.length;\n  return x;\n}',
        { '"acero"': 'medida("acero")', '12': 'medida(12)', '""': 'medida("")' },
        'La máquina mira antes de morder.',
        { hints: ['typeof x === "string"', 'Después de revisar, TypeScript ya sabe qué es.'] },
      ),
    ),
    level(
      'Planos',
      'Un plano dice qué partes lleva algo. Si falta una, no sale de aquí.',
      'interface describe la forma de un objeto; ? marca lo opcional. Una unión dice «esto o aquello».',
      'interface Foco {\n  id: number;\n  nota?: string;\n}\ntype Luz = "on" | "off";',
      gap(
        'Escribe el plano: nombre obligatorio, peso opcional, y estado que solo puede ser frio o caliente.',
        'ts',
        '___ Pieza {\n  nombre: string;\n  peso___ number;\n  estado: ___;\n}',
        [
          ['interface'],
          ['?:', /^\? ?:$/],
          ['"frio" | "caliente"', /^["']frio["'] ?\| ?["']caliente["']$/, /^["']caliente["'] ?\| ?["']frio["']$/],
        ],
        'Un estado inventado ya no pasa la puerta.',
        {
          hints: [
            'Opcional se marca con ? antes de los dos puntos.',
            'Los valores permitidos van entre comillas y separados por |.',
          ],
        },
      ),
      js(
        'Cada resultado es un éxito o un error. Usa el campo ok para saber cuál, y devuelve el valor o Falló: motivo.',
        'type Resultado = { ok: true; valor: string } | { ok: false; motivo: string };\nfunction leer(r: Resultado): string {\n  return "";\n}',
        'type Resultado = { ok: true; valor: string } | { ok: false; motivo: string };\nfunction leer(r: Resultado): string {\n  if (r.ok) return r.valor;\n  return `Falló: ${r.motivo}`;\n}',
        { éxito: 'leer({ ok: true, valor: "acero" })', error: 'leer({ ok: false, motivo: "frío" })' },
        'Dos formas, una marca. Imposible confundirlas.',
        { hints: ['if (r.ok) …', 'En el otro caso solo existe motivo.'] },
      ),
    ),
    level(
      'Un molde para todo',
      'Tenía un molde para clavos, otro para tuercas y otro para cucharas. Los tres hacían lo mismo.',
      'Un genérico es un tipo por llenar: <T>. La misma función sirve para todo, sin perder qué era cada cosa.',
      'function primero<T>(l: T[]): T {\n  return l[0];\n}',
      gap(
        'Una caja que guarda cualquier cosa, y recuerda de qué tipo era.',
        'ts',
        'interface Caja<___> {\n  contenido: ___;\n  etiqueta: string;\n}\nconst c: Caja<___> = { contenido: 42, etiqueta: "tornillos" };',
        [['T'], ['T'], ['number']],
        'Un solo molde. Tres cajones vacíos menos.',
      ),
      js(
        'Escribe agrupar(lista, clave): junta los elementos por lo que devuelva la función clave.',
        'function agrupar(lista, clave) {\n  const r = {};\n  return r;\n}',
        'function agrupar(lista, clave) {\n  const r = {};\n  for (const x of lista) {\n    const k = clave(x);\n    r[k] ??= [];\n    r[k].push(x);\n  }\n  return r;\n}',
        {
          'por largo': 'JSON.stringify(agrupar(["sol", "mar", "cine"], (s) => `l${s.length}`))',
          vacía: 'JSON.stringify(agrupar([], (s) => s))',
        },
        'Las piezas se acomodan solas, del tipo que sean.',
        { hints: ['Si el montón no existe, créalo vacío.', 'r[k] ??= []; r[k].push(x);'] },
      ),
    ),
    level(
      'Por piezas',
      'Un solo archivo de nueve mil líneas. Le pusieron de nombre «utils». Todos le tenían miedo.',
      'Un módulo comparte solo lo que lleva export; quien lo necesita lo pide con import. strict activa las revisiones que de verdad ayudan.',
      '// luz.ts\nexport const WATTS = 60;\n// casa.ts\nimport { WATTS } from "./luz";',
      gap(
        'Comparte la función desde un archivo y úsala en otro. Deja la revisión estricta encendida.',
        'ts',
        '// pesar.ts\n___ function pesar(kg: number) { return `${kg} kg`; }\n\n// horno.ts\n___ { pesar } ___ "./pesar";\n\n// tsconfig.json\n{ "compilerOptions": { "___": true } }',
        [['export'], ['import'], ['from'], ['strict']],
        'Nueve mil líneas se vuelven treinta archivos con nombre.',
      ),
      bug(
        'El plano dice que nota es opcional. Con strict, ¿qué línea se queja?',
        'ts',
        'interface Pieza { nombre: string; nota?: string }\n\nfunction etiqueta(p: Pieza): string {\n  const titulo = p.nombre.toUpperCase();\n  const nota = p.nota.toUpperCase();\n  return titulo + nota;\n}',
        5,
        'nombre siempre existe. ¿Y lo otro?',
        'nota puede no venir. Con p.nota?.toUpperCase() ?? "" queda cubierto.',
      ),
    ),
    level(
      'Lo que viene de fuera',
      'El tipo decía number. El servidor mandó "12". El tipo no estaba ahí cuando pasó.',
      'Los tipos desaparecen al correr: no revisan lo que llega de la red. Ese dato entra como unknown y se comprueba a mano, una vez, en la puerta.',
      'const crudo: unknown = await res.json();\n// aún no sabes qué es',
      js(
        'Revisa si el dato es una pieza: objeto, no null, con nombre de texto y peso numérico.',
        'function esPieza(x: unknown): boolean {\n  return true;\n}',
        'function esPieza(x: unknown): boolean {\n  return typeof x === "object" && x !== null && typeof x.nombre === "string" && typeof x.peso === "number";\n}',
        {
          buena: 'esPieza({ nombre: "clavo", peso: 3 })',
          'peso de texto': 'esPieza({ nombre: "clavo", peso: "3" })',
          null: 'esPieza(null)',
          'sin nombre': 'esPieza({ peso: 3 })',
        },
        'Lo que llega de fuera se revisa en la puerta.',
        { hints: ['typeof null también es "object": revísalo aparte.', 'Une las cuatro revisiones con &&.'] },
      ),
      pick(
        '¿Qué hace realmente esta línea?',
        'Le pide a TypeScript que te crea, sin comprobar nada',
        [
          ['Convierte la respuesta en Pieza', 'No cambia ni un dato. Si venía mal, sigue mal.'],
          ['Truena si no es una Pieza', 'Ojalá. Truena después, en otro lado, y cuesta encontrarlo.'],
        ],
        '«as» es una promesa tuya, no una revisión. Úsala poco.',
        'const p = (await res.json()) as Pieza;',
      ),
    ),
    level(
      'Fundir lo viejo',
      'Última colada: código viejo sin tipos, que falla callado. Dale molde sin cambiar lo que hace bien.',
      'Para pasar de JS a TS: primero escribe los tipos de lo que entra y sale, enciende strict y arregla lo que aparezca. De a un archivo.',
      '// antes\nfunction f(a, b) { return a + b }\n// después\nfunction sumar(a: number, b: number): number { return a + b; }',
      js(
        'total([1, "2", 3]) da "123" en vez de sumar. Suma solo los números de verdad e ignora lo demás.',
        'function total(lista) {\n  let t = 0;\n  for (const x of lista) t += x;\n  return t;\n}',
        'function total(lista: unknown[]): number {\n  let t = 0;\n  for (const x of lista) if (typeof x === "number") t += x;\n  return t;\n}',
        {
          mezclada: 'total([1, "2", 3])',
          números: 'total([5, 5])',
          'con null': 'total([4, null])',
          vacía: 'total([])',
        },
        'El horno ruge. Type Foundry vuelve a fundir.',
        { hints: ['typeof x === "number"', 'Los demás simplemente se saltan.'] },
      ),
      pick(
        'Al encender strict salen 200 errores. ¿Qué haces?',
        'Los arreglas por archivo, empezando por donde se guardan datos',
        [
          ['Poner any en todo', 'any apaga la revisión: quedarías igual, pero con más letras.'],
          ['Apagar strict otra vez', 'Los 200 problemas siguen ahí, solo que en silencio. Yo sé algo de eso.'],
        ],
        'Cada error de esos era uno que iba a encontrar alguien más, de noche.',
      ),
    ),
  ],
);

export const D16 = district(
  16,
  'Angular Nexus',
  'Angular',
  345,
  'nova',
  'Una torre de pantallas donde cada panel es una pieza. Si una falla, las demás siguen.',
  [
    level(
      'Una pieza de pantalla',
      'Cada panel de esta torre es una pieza con su plano, su cara y su cerebro. Se llaman componentes.',
      'Un componente une una clase con una plantilla. El selector es la etiqueta con la que se usa. {{ }} muestra un dato de la clase.',
      "@Component({\n  selector: 'app-reloj',\n  template: `<p>{{ hora }}</p>`,\n})\nexport class Reloj { hora = '02:17'; }",
      gap(
        'Completa el panel que muestra el nombre de la torre.',
        'ts',
        "@___({\n  ___: 'app-panel',\n  template: `<h2>___ torre }}</h2>`,\n})\nexport class Panel {\n  torre = 'Nexus';\n}",
        [['Component'], ['selector'], ['{{']],
        'El primer panel muestra su nombre.',
      ),
      pick(
        '¿Cómo pones ese panel dentro de otra pantalla?',
        '<app-panel /> en la plantilla, y Panel en imports',
        [
          ['new Panel() en la clase', 'Angular los crea por ti cuando ve su etiqueta.'],
          ['Copiando su plantilla', 'Entonces tendrías dos paneles que arreglar cada vez.'],
        ],
        'Una pieza, muchas pantallas.',
      ),
    ),
    level(
      'Hilos entre código y pantalla',
      'Pulsé «subir» y el número no se movió. El hilo entre el botón y el código estaba suelto.',
      '[algo] lleva un dato a la pantalla; (evento) trae lo que pasa. @if muestra según una condición y @for repite por cada elemento.',
      '<button [disabled]="lleno" (click)="entrar()">Entrar</button>\n@if (lleno) { <p>No cabe nadie más</p> }',
      gap(
        'Botón que sube de piso y se apaga en el 40, con la lista de paradas debajo.',
        'html',
        '<button ___="piso === 40" ___="subir()">Subir</button>\n\n___ (p of paradas; ___ p.id) {\n  <li>{{ p.nombre }}</li>\n}',
        [['[disabled]'], ['(click)'], ['@for'], ['track']],
        'El elevador obedece al botón. Por fin.',
        { hints: ['Corchetes para mandar datos, paréntesis para escuchar.', '@for siempre pide track.'] },
      ),
      js(
        'Escribe la clase que hay detrás: subir() aumenta el piso sin pasar de 40, y texto devuelve Piso 7.',
        'class Elevador {\n  piso = 1;\n  subir() { }\n  texto() { return ""; }\n}',
        'class Elevador {\n  piso = 1;\n  subir() { if (this.piso < 40) this.piso++; }\n  texto() { return `Piso ${this.piso}`; }\n}',
        { 'al empezar': 'e1.texto()', 'sube dos': 'e2.texto()', 'en el tope': 'e3.texto()' },
        'Piso 40. Se ve toda la ciudad.',
        {
          after:
            'const e1 = new Elevador();\nconst e2 = new Elevador(); e2.subir(); e2.subir();\nconst e3 = new Elevador(); for (let i = 0; i < 90; i++) e3.subir();',
          hints: ['Dentro de la clase se usa this.piso.', 'if (this.piso < 40) this.piso++;'],
        },
      ),
    ),
    level(
      'El cuarto de máquinas',
      'Diez paneles pedían la misma lista, cada uno por su lado. El servidor lloraba.',
      'Un servicio guarda datos y lógica para compartir. Con providedIn: root hay uno solo en toda la app. inject() lo pide.',
      "@Injectable({ providedIn: 'root' })\nexport class Sonido { volumen = 5; }\n\nclass Panel { sonido = inject(Sonido); }",
      gap(
        'Un servicio único de alertas, usado desde un panel.',
        'ts',
        "@___({ providedIn: '___' })\nexport class Alertas {\n  lista: string[] = [];\n}\n\nexport class Tablero {\n  private alertas = ___(Alertas);\n}",
        [['Injectable'], ['root'], ['inject']],
        'Una sola lista, diez paneles, un servidor contento.',
      ),
      js(
        'Escribe el servicio: agregar(texto) no repite avisos, y total() dice cuántos hay.',
        'class Alertas {\n  lista = [];\n  agregar(texto) { }\n  total() { return 0; }\n}',
        'class Alertas {\n  lista = [];\n  agregar(texto) {\n    if (!this.lista.includes(texto)) this.lista.push(texto);\n  }\n  total() { return this.lista.length; }\n}',
        { 'dos distintos': 'a.total()', 'el primero': 'a.lista[0]', 'recién creado': 'new Alertas().total()' },
        'Eco aprueba esta idea.',
        {
          after: 'const a = new Alertas();\na.agregar("fuga"); a.agregar("humo"); a.agregar("fuga");',
          hints: ['includes dice si ya está.', 'this.lista.push(texto)'],
        },
      ),
    ),
    level(
      'Pasillos',
      'La torre tiene cuarenta pisos y una sola pantalla. Hay que cambiar de panel sin recargar todo.',
      'El router une direcciones con componentes. :id es un pedazo que cambia. routerLink navega y <router-outlet /> es donde aparece el panel.',
      "export const routes: Routes = [\n  { path: '', component: Lobby },\n  { path: 'salas/:id', component: Sala },\n];",
      gap(
        'Rutas: la lista de pisos, un piso por su número, y cualquier otra dirección al lobby.',
        'ts',
        "export const routes: Routes = [\n  { ___: 'pisos', component: Pisos },\n  { path: 'pisos/___', component: Piso },\n  { path: '___', redirectTo: '' },\n];\n\n// en la plantilla\n<a ___=\"/pisos\">Pisos</a>\n<router-___ />",
        [['path'], [':id', ':numero', /^:\w+$/], ['**'], ['routerLink'], ['outlet']],
        'Los pasillos se iluminan al caminar.',
        { hints: ['Lo que cambia lleva dos puntos adelante.', 'Dos asteriscos atrapan todo lo demás.'] },
      ),
      pick(
        'El panel de administración pesa mucho y casi nadie lo abre. ¿Qué haces?',
        'Cargarlo solo cuando alguien entra: loadComponent',
        [
          ['Esconder el enlace', 'Se descarga igual. Solo que no se ve.'],
          ['Hacer otra aplicación', 'Mucho trabajo para algo que una línea resuelve.'],
        ],
        'La torre abre rápido y el piso 40 espera su momento.',
        "{ path: 'admin', loadComponent: () => import('./admin').then((m) => m.Admin) }",
      ),
    ),
    level(
      'Hablar con el sótano',
      'Los datos viven en el sótano, en el servidor. Hay que bajar por ellos y regresar sin tropezar.',
      'HttpClient hace las peticiones y devuelve un Observable: no baja hasta que alguien se suscribe. El tipo va entre < >.',
      "http.get<Foco[]>('/api/focos')\n  .subscribe((focos) => (this.focos = focos));",
      gap(
        'Pide los pisos y guarda uno nuevo.',
        'ts',
        "export class PisosApi {\n  private http = inject(___);\n\n  todos() {\n    return this.http.___<Piso[]>('/api/pisos');\n  }\n  crear(p: Piso) {\n    return this.http.___<Piso>('/api/pisos', ___);\n  }\n}",
        [['HttpClient'], ['get'], ['post'], ['p']],
        'El ascensor de datos sube y baja.',
      ),
      bug(
        'Se pulsa «Guardar» y no pasa nada: ni error, ni petición. Toca la línea.',
        'ts',
        "guardar() {\n  this.guardando = true;\n  this.api.crear(this.piso);\n  this.aviso = 'Listo';\n}",
        3,
        'Esa hace lo que dice. ¿Cuál debería bajar al servidor?',
        'Falta .subscribe(…). Un Observable sin nadie escuchando no hace nada.',
      ),
    ),
    level(
      'El panel completo',
      'Lista, alta, cambio y baja. Es lo que vas a hacer en tu primer trabajo, cien veces. Va por tu cuenta.',
      'CRUD: crear, leer, cambiar y borrar. Al cambiar una lista en pantalla conviene crear una nueva, para que Angular note la diferencia.',
      'this.focos = [...this.focos, nuevo];\nthis.focos = this.focos.filter((f) => f.id !== id);',
      js(
        'Completa el panel: agregar, renombrar(id, nombre) y borrar(id), siempre creando una lista nueva.',
        'class Pisos {\n  lista = [];\n  agregar(piso) { }\n  renombrar(id, nombre) { }\n  borrar(id) { }\n}',
        'class Pisos {\n  lista = [];\n  agregar(piso) { this.lista = [...this.lista, piso]; }\n  renombrar(id, nombre) { this.lista = this.lista.map((p) => (p.id === id ? { ...p, nombre } : p)); }\n  borrar(id) { this.lista = this.lista.filter((p) => p.id !== id); }\n}',
        { agrega: 'ver(a)', renombra: 'ver(b)', borra: 'ver(c)', 'lista nueva': 'antes !== c.lista' },
        'Cuarenta paneles encendidos. Angular Nexus, en línea.',
        {
          after:
            'const ver = (p) => p.lista.map((x) => `${x.id}${x.nombre}`).join(" ");\nconst nuevo = () => { const p = new Pisos(); p.agregar({ id: 1, nombre: "Lobby" }); p.agregar({ id: 2, nombre: "Bar" }); return p; };\nconst a = nuevo();\nconst b = nuevo(); b.renombrar(2, "Cine");\nconst c = nuevo(); const antes = c.lista; c.borrar(1);',
          hints: ['map para cambiar uno; filter para quitarlo.', '{ ...p, nombre } copia y cambia el nombre.'],
        },
      ),
      pick(
        'La persona pulsa «Borrar» por accidente. ¿Qué diseñas?',
        'Borrar y ofrecer «Deshacer» unos segundos',
        [
          ['Tres ventanas de confirmación', 'A la segunda semana, todos pulsan «Sí» sin leer.'],
          ['Quitar el botón', 'Entonces nadie podría borrar cuando sí hace falta.'],
        ],
        'Perdonar cuesta menos que preguntar.',
      ),
    ),
  ],
);
