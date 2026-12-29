import { useEffect, useMemo, useState } from 'react';
import './training.css';
import { CodeSymbolBar } from '../components/CodeSymbolBar';
type Lang = 'Java' | 'SQL' | 'HTML' | 'CSS' | 'JavaScript' | 'TypeScript' | 'Angular' | 'Spring Boot';
type Kind = 'write' | 'rebuild' | 'debug' | 'predict' | 'transfer';
type Drill = {
  id: string;
  language: Lang;
  kind: Kind;
  concept: string;
  task: string;
  starter?: string;
  assessment: string;
};
const drills: Drill[] = [
  {
    id: 'java-var',
    language: 'Java',
    kind: 'write',
    concept: 'java-variables',
    task: 'Desde un archivo vacío, declara un entero llamado energia con valor 3 y muestra el valor usando System.out.println.',
    assessment: 'Declara energía como int y usa println para mostrarla.',
  },
  {
    id: 'java-rebuild',
    language: 'Java',
    kind: 'rebuild',
    concept: 'java-conditionals',
    task: 'Reconstruye desde memoria una condición que imprima “acceso” cuando edad sea al menos 18. Escribe el método completo.',
    assessment: 'Incluye if, comparación >= 18 y salida.',
  },
  {
    id: 'java-debug',
    language: 'Java',
    kind: 'debug',
    concept: 'java-methods',
    task: 'Corrige el método para que compile y devuelva el doble del número recibido.',
    starter: 'int doble(int numero) {\n  return numero * 2\n}',
    assessment: 'Corrige el error de sintaxis y conserva un retorno entero.',
  },
  {
    id: 'java-predict',
    language: 'Java',
    kind: 'predict',
    concept: 'java-loops',
    task: 'Escribe un programa corto que imprima los números del 1 al 3. Antes de ejecutar, predice la salida en una línea de comentario.',
    assessment: 'Usa un bucle y deja una predicción explícita.',
  },
  {
    id: 'java-transfer',
    language: 'Java',
    kind: 'transfer',
    concept: 'java-input-output',
    task: 'Diseña desde cero una función que convierta minutos a segundos y explique el nombre de sus parámetros en un comentario.',
    assessment: 'La función calcula minutos × 60 y nombra parámetros con intención.',
  },
  {
    id: 'sql-write',
    language: 'SQL',
    kind: 'write',
    concept: 'sql-select',
    task: 'Consulta desde cero los nombres de productos con existencias mayores que cero, ordenados por existencias descendentes.',
    assessment: 'SELECT name, stock FROM products; filtra stock positivo y ordena descendente.',
  },
  {
    id: 'sql-rebuild',
    language: 'SQL',
    kind: 'rebuild',
    concept: 'sql-aggregates',
    task: 'Reconstruye una consulta que cuente cuántos productos hay en cada categoría.',
    assessment: 'Agrupa category y cuenta filas.',
  },
  {
    id: 'sql-debug',
    language: 'SQL',
    kind: 'debug',
    concept: 'sql-joins',
    task: 'Corrige la consulta para combinar pedidos con sus clientes.',
    starter: 'SELECT o.id, c.name FROM orders o JOIN customers c o.customer_id = c.id;',
    assessment: 'Agrega ON entre la tabla de pedidos y clientes.',
  },
  {
    id: 'sql-predict',
    language: 'SQL',
    kind: 'predict',
    concept: 'sql-where',
    task: 'Escribe una consulta que seleccione productos agotados y predice cuántas filas retorna el dataset.',
    assessment: 'Filtra stock = 0 e incluye una predicción.',
  },
  {
    id: 'sql-transfer',
    language: 'SQL',
    kind: 'transfer',
    concept: 'sql-business',
    task: 'Una compañera pide identificar productos de bajo inventario (menos de 5). Escribe y ejecuta una consulta que ayude a decidir qué reponer.',
    assessment: 'Consulta ejecutable filtra productos con stock menor a 5.',
  },
  {
    id: 'web-html',
    language: 'HTML',
    kind: 'write',
    concept: 'html-semantic',
    task: 'Crea desde cero una página semántica con título, encabezado, párrafo y un botón accesible.',
    assessment: 'Usa doctype, html, head/title, main/h1/p y button.',
  },
  {
    id: 'web-css',
    language: 'CSS',
    kind: 'rebuild',
    concept: 'css-layout',
    task: 'Escribe una regla CSS para que .card centre su contenido con Flexbox y tenga 1rem de espacio.',
    assessment: 'display:flex, alineación y gap.',
  },
  {
    id: 'web-js',
    language: 'JavaScript',
    kind: 'debug',
    concept: 'js-functions',
    task: 'Corrige esta función para que retorne la suma de dos valores; comprueba el resultado en la vista.',
    starter: 'function sumar(a, b) {\n  console.log(a + b)\n}\nresultado = sumar(2, 3);',
    assessment: 'La función devuelve el resultado y se usa una variable declarada.',
  },
  {
    id: 'web-ts',
    language: 'TypeScript',
    kind: 'transfer',
    concept: 'ts-types',
    task: 'Declara un tipo Producto con nombre string y stock number; crea una función que devuelva si hay existencias.',
    assessment: 'Usa propiedades tipadas y una función booleana.',
  },
  {
    id: 'angular-write',
    language: 'Angular',
    kind: 'write',
    concept: 'angular-components',
    task: 'Escribe el esqueleto TypeScript de un componente Angular standalone llamado StockBadge con selector app-stock-badge.',
    assessment: 'Incluye import Component, decorador y clase.',
  },
  {
    id: 'spring-write',
    language: 'Spring Boot',
    kind: 'write',
    concept: 'spring-rest',
    task: 'Escribe un controlador Spring Boot con GET /api/health que responda un DTO simple.',
    assessment: 'Usa @RestController y @GetMapping.',
  },
];
const intervals = [1, 3, 7, 14, 30];
type RecordProgress = {
  seen: number;
  correct: number;
  errors: string[];
  hints: number;
  independent: number;
  stage: number;
  due: string;
  last: string;
};
type Progress = Record<string, RecordProgress>;
export function ManualTraining({ playerId }: { playerId: string }) {
  const [idx, setIdx] = useState(0),
    [code, setCode] = useState(''),
    [feedback, setFeedback] = useState(''),
    [evaluation, setEvaluation] = useState(false),
    [docs, setDocs] = useState(false),
    [hintCount, setHintCount] = useState(0),
    [showHint, setShowHint] = useState(false),
    [prediction, setPrediction] = useState(''),
    [output, setOutput] = useState(''),
    [progress, setProgress] = useState<Progress>(() =>
      JSON.parse(localStorage.getItem(`skill-progress-${playerId}`) || '{}'),
    );
  const drill = drills[idx % drills.length];
  useEffect(() => {
    setCode(drill.starter || '');
    setFeedback('');
    setOutput('');
    setHintCount(0);
    setShowHint(false);
    setPrediction('');
  }, [drill.id]);
  const due = useMemo(
    () => Object.entries(progress).filter(([, x]) => x.due <= new Date().toISOString().slice(0, 10)),
    [progress],
  );
  const record = (ok: boolean) => {
    const old = progress[drill.concept] || {
      seen: 0,
      correct: 0,
      errors: [],
      hints: 0,
      independent: 0,
      stage: 0,
      due: '',
      last: '',
    };
    const stage =
      ok && hintCount === 0 ? Math.min(intervals.length - 1, old.stage + 1) : Math.max(0, old.stage - (ok ? 0 : 1));
    const date = new Date();
    date.setDate(date.getDate() + intervals[stage]);
    const next = {
      ...progress,
      [drill.concept]: {
        ...old,
        seen: old.seen + 1,
        correct: old.correct + (ok ? 1 : 0),
        hints: old.hints + hintCount,
        independent: old.independent + (ok && !evaluation ? 1 : 0),
        stage,
        due: date.toISOString().slice(0, 10),
        last: new Date().toISOString(),
      },
    };
    setProgress(next);
    localStorage.setItem(`skill-progress-${playerId}`, JSON.stringify(next));
    setFeedback(
      ok
        ? 'Criterio de práctica cubierto. Revisa tu razonamiento y vuelve a resolverlo en otro contexto para consolidar.'
        : 'Aún no coincide con los criterios visibles. Corrige el código con calma; puedes volver a intentarlo.',
    );
  };
  const validate = async () => {
    const c = code.trim();
    let ok = false;
    if (drill.language === 'SQL') {
      let db: import('@electric-sql/pglite').PGlite | undefined;
      try {
        const { PGlite } = await import('@electric-sql/pglite');
        db = new PGlite();
        await db.exec(
          `CREATE TABLE products(id int,name text,category text,stock int); INSERT INTO products VALUES(1,'Teclado','hardware',8),(2,'Cable','accesorio',0),(3,'Mouse','hardware',2); CREATE TABLE orders(id int,customer_id int); CREATE TABLE customers(id int,name text); INSERT INTO orders VALUES(1,1); INSERT INTO customers VALUES(1,'Ari');`,
        );
        const res = await db.query(c);
        setOutput(JSON.stringify(res.rows));
        ok = drill.id === 'sql-transfer' ? res.rows.length > 0 : c.toLowerCase().includes('select');
      } catch (e) {
        setOutput(String(e));
        ok = false;
      } finally {
        await db?.close();
      }
    } else if (import.meta.env.PROD && ['JavaScript', 'TypeScript'].includes(drill.language)) {
      setOutput(
        'Ejecución deshabilitada en producción por la política CSP. Este intento no se ejecutó ni se registra como correcto.',
      );
      setFeedback('Puedes seguir explorando; la ejecución real requiere un entorno de práctica aprobado.');
      return;
    } else if (['JavaScript', 'TypeScript'].includes(drill.language)) {
      try {
        const frame = document.createElement('iframe');
        frame.sandbox.add('allow-scripts');
        frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><script>try{${c}\nparent.postMessage({type:'manual-run',result:typeof resultado!=='undefined'?resultado:typeof sumar!=='undefined'?sumar(2,3):'ok'},'*')}catch(e){parent.postMessage({type:'manual-error',result:e.message},'*')}</script>`;
        const message = await new Promise<any>((resolve) => {
          const timer = window.setTimeout(() => resolve({ type: 'manual-error', result: 'Tiempo agotado' }), 1200);
          const listener = (e: MessageEvent) => {
            if (e.source === frame.contentWindow && String(e.data?.type).startsWith('manual-')) {
              clearTimeout(timer);
              window.removeEventListener('message', listener);
              resolve(e.data);
            }
          };
          window.addEventListener('message', listener);
          document.body.append(frame);
        });
        frame.remove();
        setOutput(String(message.result));
        ok = message.type === 'manual-run';
      } catch (e) {
        setOutput(String(e));
      }
    } else {
      setOutput(
        'La ejecución de Java, HTML, CSS, Angular y Spring Boot está desactivada hasta contar con validadores reales y aislamiento comprobado.',
      );
      setFeedback('Este intento no se registra como correcto ni como nivel completado.');
      return;
    }
    record(ok);
  };
  const next = () => setIdx((idx + 1) % drills.length);
  const hint = () => {
    setHintCount((x) => x + 1);
    setShowHint(true);
  };
  return (
    <section className="manual-training">
      <header>
        <div>
          <span className="lesson-label">// PRÁCTICA DE SINTAXIS · {playerId}</span>
          <h2>Escribe primero. Entiende siempre.</h2>
          <p>Sin opciones múltiples. La evaluación individual oculta pistas, documentación y soluciones.</p>
        </div>
        <div className="training-controls">
          <button onClick={() => setEvaluation(!evaluation)}>
            {evaluation ? 'SALIR DE EVALUACIÓN' : 'EVALUACIÓN SIN AYUDAS'}
          </button>
          <button disabled={evaluation} onClick={() => setDocs(!docs)}>
            DOCUMENTACIÓN
          </button>
        </div>
      </header>
      <div className="training-columns">
        <article className="drill-card">
          <small>
            {drill.language} · {drill.kind.toUpperCase()} · {drill.concept}
          </small>
          <h3>{drill.task}</h3>
          {!evaluation && drill.kind === 'predict' && (
            <input
              aria-label="Predicción"
              placeholder="Predice el resultado antes de ejecutar"
              value={prediction}
              onChange={(e) => setPrediction(e.target.value)}
            />
          )}
          {!evaluation && drill.starter && <pre>{drill.starter}</pre>}
          <CodeSymbolBar
            aria-label="Editor de práctica manual"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={code}
            onChange={setCode}
            placeholder="Empieza desde un editor vacío…"
          />
          <div className="training-actions">
            <button onClick={validate} disabled={!code.trim()}>
              VALIDAR MI INTENTO
            </button>
            <button disabled={evaluation} onClick={hint}>
              PISTA PROGRESIVA
            </button>
            <button onClick={next}>OTRO RETO →</button>
          </div>
          {showHint && !evaluation && <p className="training-hint">{drill.assessment}</p>}
          <p className="training-feedback" aria-live="polite">
            {feedback}
          </p>
          <pre className="training-output">{output}</pre>
          {docs && !evaluation && (
            <p className="training-docs">
              Consulta profesional: identifica qué contrato o sintaxis buscar en la documentación oficial; no se muestra
              una solución automática.
            </p>
          )}
        </article>
        <aside className="skill-tree">
          <small>ÁRBOL INDIVIDUAL · {playerId}</small>
          <h3>Retención y repasos</h3>
          <p>
            Los repasos avanzan por 1, 3, 7, 14 y 30 días solo con intentos correctos sin pista. Los errores o pistas
            reinician el intervalo. Un concepto no se domina con un solo ejercicio.
          </p>
          <b>{due.length} repasos recomendados hoy</b>
          <ul>
            {Object.entries(progress).map(([concept, r]) => (
              <li key={concept}>
                <strong>{concept}</strong>
                <span>
                  {r.correct}/{r.seen} intentos · {r.hints} pistas · {r.due ? 'repaso ' + r.due : 'sin fecha'}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
