import {useEffect,useRef,useState} from 'react';
import type {PGlite as PGliteInstance} from '@electric-sql/pglite';
import './lab.css';
const seed=`CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, stock INTEGER NOT NULL, price_cents INTEGER NOT NULL);
INSERT INTO products VALUES (1, 'Teclado neon', 'perifericos', 12, 5499), (2, 'Cable de datos', 'accesorios', 0, 899), (3, 'Terminal portátil', 'equipos', 4, 22999);`;
export function SqlPlayground({playerId}:{playerId:string}){
 const db=useRef<PGliteInstance|null>(null);const [sql,setSql]=useState('SELECT name, stock FROM products WHERE stock > 0 ORDER BY stock DESC;');const [result,setResult]=useState('');const [busy,setBusy]=useState(true);
 useEffect(()=>{let alive=true;const boot=async()=>{const {PGlite}=await import('@electric-sql/pglite');const engine=new PGlite();await engine.exec(seed);if(alive){db.current=engine;setBusy(false)}else await engine.close()};void boot();return()=>{alive=false;void db.current?.close()}},[]);
 const run=async()=>{if(!db.current)return;setBusy(true);try{const res=await db.current.query(sql);setResult(JSON.stringify(res.rows,null,2)||'Consulta ejecutada.')}catch(e){setResult(`Error SQL: ${String(e)}`)}finally{setBusy(false)}};
 const reset=async()=>{const {PGlite}=await import('@electric-sql/pglite');if(db.current)await db.current.close();db.current=new PGlite();await db.current.exec(seed);setResult('Base ficticia reiniciada.');setBusy(false)};
 return <section className="sql-lab"><div><span className="lesson-label">// SQL LOCAL · {playerId}</span><h3>Data Vault: consulta datos ficticios</h3><p>Esta base vive aislada en este navegador. No accede a Firestore, al servidor ni a datos reales.</p></div><textarea aria-label="Consulta SQL educativa" spellCheck={false} value={sql} onChange={e=>setSql(e.target.value)}/><div className="sql-actions"><button onClick={run} disabled={busy}>▶ EJECUTAR CONSULTA</button><button onClick={reset} disabled={busy}>↻ REINICIAR BASE</button></div><pre className="sql-output">{busy?'Iniciando PostgreSQL local…':result||'Resultado de la consulta aparecerá aquí.'}</pre></section>
}
