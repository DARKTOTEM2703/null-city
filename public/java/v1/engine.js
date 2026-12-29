// Compila con javac y corre el resultado. Lo usan el worker y las pruebas.
export async function engine(load, wasm, sdk, classlib) {
  const c = (await load(wasm)).exports.createCompiler();
  c.setSdk(sdk); c.setTeaVMClasslib(classlib);
  let notes = []; c.onDiagnostic((d) => { if (d.severity === 'error') notes.push({ line: d.lineNumber, message: d.message }); });
  return async (source, cases, onCompiled) => {
    notes = []; c.clearSourceFiles(); c.clearOutputFiles(); c.addSourceFile('Ciudad_.java', source);
    if (!c.compile() || !(await c.generateWebAssembly({ outputName: 'app', mainClass: 'Ciudad_' }))) return { ok: false, notes };
    const app = c.getWebAssemblyOutputFile('app.wasm'), outs = []; onCompiled?.();
    for (let i = 0; i < cases; i++) {
      let out = ''; const put = (ch) => { if (out.length < 20000) out += String.fromCharCode(ch); };
      const m = await load(app, { installImports(o) { o.teavmConsole.putcharStdout = put; o.teavmConsole.putcharStderr = () => {}; } });
      await m.exports.main([String(i)]); outs.push(out);
    }
    return { ok: true, outs };
  };
}
