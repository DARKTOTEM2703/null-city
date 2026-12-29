// Proceso aislado: es el único lugar del sitio donde se permite lo que el cargador de TeaVM necesita (ver vercel.json).
const ready = (async () => {
  const [{ load }, { engine }] = await Promise.all([import('./runtime.js'), import('./engine.js')]);
  const get = async (f) => { const r = await fetch(new URL(f, self.location.href)); if (!r.ok) throw new Error(f); return new Int8Array(await r.arrayBuffer()); };
  const [wasm, sdk, lib] = await Promise.all(['compiler.wasm', 'compile-classlib-teavm.bin', 'runtime-classlib-teavm.bin'].map(get));
  return engine(load, wasm, sdk, lib);
})();
ready.then(() => postMessage({ at: 'ready' }), (e) => postMessage({ at: 'broken', message: String(e) }));
self.onmessage = async ({ data }) => {
  try { const run = await ready; postMessage({ at: 'done', result: await run(data.source, data.cases, () => postMessage({ at: 'compiled' })) }); }
  catch (e) { postMessage({ at: 'broken', message: String(e) }); }
};
