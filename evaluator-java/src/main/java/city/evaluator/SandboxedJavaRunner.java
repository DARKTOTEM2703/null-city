package city.evaluator;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.jar.JarEntry;
import java.util.jar.JarInputStream;
import java.util.jar.JarOutputStream;

/** Each compilation and test case receives fresh namespaces and a bounded tmpfs. */
final class SandboxedJavaRunner {
    record Result(boolean compiled, int visiblePassed, int visibleTotal, int hiddenPassed,
                  int hiddenTotal, String explanation, List<String> visibleOutput) {
        boolean passed() {
            return compiled && visiblePassed == visibleTotal && hiddenPassed == hiddenTotal;
        }
    }
    private record Captured(int exitCode, boolean timedOut, boolean tooMuchOutput, byte[] output) {}

    private static final int SOURCE_LIMIT = 16 * 1024;
    private static final int OUTPUT_LIMIT = 16 * 1024;
    private static final int JAR_LIMIT = 8 * 1024 * 1024;
    private static final Semaphore SLOTS = new Semaphore(2);
    private final IsolationProbe.Report isolation;

    SandboxedJavaRunner(IsolationProbe.Report isolation) { this.isolation = isolation; }

    Result evaluate(String level, String source) {
        if (!isolation.available()) throw new IllegalStateException("La ejecución Java está desactivada: el aislamiento no pasó la prueba del sistema.");
        if (source == null || source.isBlank() || source.getBytes(StandardCharsets.UTF_8).length > SOURCE_LIMIT) {
            throw new IllegalArgumentException("El archivo Main.java está vacío o excede 16 KB.");
        }
        List<LevelSuite.Case> cases = LevelSuite.cases(level);
        if (!SLOTS.tryAcquire()) throw new IllegalStateException("El evaluador está ocupado. Intenta de nuevo en unos segundos.");
        Path dir = null;
        try {
            dir = Files.createTempDirectory("nullcity-java-");
            Files.writeString(dir.resolve("Main.java"), source, StandardCharsets.UTF_8, StandardOpenOption.CREATE_NEW);
            Captured compile = compile(dir);
            if (compile.timedOut()) return failure("La compilación superó el límite de 10 segundos.");
            if (compile.tooMuchOutput()) return failure("La compilación produjo demasiada salida; se limitó el proceso.");
            if (compile.exitCode() == 41) return failure(translateCompilerError(new String(compile.output(), StandardCharsets.UTF_8)));
            if (compile.exitCode() != 0) {
                String detail = new String(compile.output(), StandardCharsets.UTF_8).replaceAll("[\\r\\n]+", " ").trim();
                if (detail.length() > 240) detail = detail.substring(0, 240);
                return failure("El sandbox no pudo compilar el archivo (código interno " + compile.exitCode() + ")" +
                    (detail.isEmpty() ? "." : ": " + detail) + " La ejecución sigue deshabilitada ante un error del entorno.");
            }
            if (compile.output().length == 0 || compile.output().length > JAR_LIMIT) return failure("La compilación generó un paquete inválido o demasiado grande.");
            Path jar = dir.resolve("student.jar");
            if (!copyOnlyClasses(compile.output(), jar)) return failure("javac produjo archivos de clase no permitidos.");

            int visiblePassed = 0, hiddenPassed = 0;
            List<String> visibleOutput = new ArrayList<>();
            for (LevelSuite.Case test : cases) {
                Captured run = runCase(jar, test.input());
                if (run.timedOut()) return new Result(true, visiblePassed, count(cases, true), hiddenPassed, count(cases, false), "Tu programa tardó demasiado. Revisa si hay un ciclo que no termina.", visibleOutput);
                if (run.tooMuchOutput()) return new Result(true, visiblePassed, count(cases, true), hiddenPassed, count(cases, false), "Tu programa generó demasiada salida y se detuvo para proteger el laboratorio.", visibleOutput);
                String output = normalize(new String(run.output(), StandardCharsets.UTF_8));
                boolean passed = run.exitCode() == 0 && output.equals(test.expected());
                if (test.visible()) {
                    visibleOutput.add(output);
                    if (passed) visiblePassed++;
                } else if (passed) hiddenPassed++;
            }
            int visibleTotal = count(cases, true), hiddenTotal = count(cases, false);
            String explanation = visiblePassed == visibleTotal && hiddenPassed == hiddenTotal
                ? "Compilación real con javac 21 y todos los casos visibles y ocultos pasaron."
                : "El programa compiló, pero algunos casos no coincidieron. Revisa formato, entradas y casos límite.";
            return new Result(true, visiblePassed, visibleTotal, hiddenPassed, hiddenTotal, explanation, List.copyOf(visibleOutput));
        } catch (IOException e) {
            return failure("El evaluador no pudo crear o limpiar el espacio temporal.");
        } finally {
            if (dir != null) deleteTree(dir);
            SLOTS.release();
        }
    }

    private Captured compile(Path job) throws IOException {
        String javac = "/jdk/bin/javac", java = "/jdk/bin/java";
        String script = "umask 077; ulimit -f 16384 || exit 42; mkdir -p /work/classes || exit 43; " +
            q(javac) + " -J-Xmx192m -J-Dfile.encoding=UTF-8 -J-XX:CompressedClassSpaceSize=64m -J-XX:ReservedCodeCacheSize=48m --release 21 -proc:none -implicit:none -encoding UTF-8 -sourcepath '' -d /work/classes /input/Main.java >/work/compiler.log 2>&1 " +
            "|| { cat /work/compiler.log; exit 41; }; " + q(java) + " -Dfile.encoding=UTF-8 -Xmx128m -XX:CompressedClassSpaceSize=64m -XX:ReservedCodeCacheSize=48m " +
            "-m jdk.jartool/sun.tools.jar.Main --create --file /work/student.jar -C /work/classes . || exit 44; cat /work/student.jar";
        List<String> command = baseSandbox(job.resolve("Main.java"));
        command.addAll(List.of("/usr/bin/dash", "-c", script));
        return run(command, new byte[0], Duration.ofSeconds(10), JAR_LIMIT + 1);
    }

    private Captured runCase(Path jar, String input) throws IOException {
        String java = "/jdk/bin/java";
        List<String> command = baseSandbox(jar);
        command.addAll(List.of(java, "-Dfile.encoding=UTF-8", "-Xms8m", "-Xmx64m", "-XX:CompressedClassSpaceSize=64m", "-XX:ReservedCodeCacheSize=32m", "-XX:ActiveProcessorCount=1", "-XX:+UseSerialGC",
            "-Djava.io.tmpdir=/tmp", "-cp", "/input/student.jar", "Main"));
        return run(command, input.getBytes(StandardCharsets.UTF_8), Duration.ofSeconds(3), OUTPUT_LIMIT + 1);
    }

    private List<String> baseSandbox(Path inputFile) {
        String bwrap = isolation.bwrap(), prlimit = isolation.prlimit();
        List<String> c = new ArrayList<>(List.of(prlimit, "--as=2147483648", "--cpu=10", "--fsize=" + JAR_LIMIT,
            "--nproc=1024", "--nofile=64", "--", bwrap, "--die-with-parent", "--new-session", "--unshare-all",
            "--clearenv", "--setenv", "PATH", "/usr/bin:/bin", "--setenv", "HOME", "/tmp", "--setenv", "LANG", "C.UTF-8",
            "--setenv", "LC_ALL", "C.UTF-8", "--ro-bind", "/usr", "/usr"));
        for (String lib : List.of("/lib", "/lib64")) {
            if (Files.exists(Path.of(lib))) c.addAll(List.of("--ro-bind-try", lib, lib));
        }
        c.addAll(List.of("--ro-bind", isolation.javaHome(), "/jdk", "--proc", "/proc", "--dev", "/dev",
            "--size", "33554432", "--tmpfs", "/work", "--dir", "/input",
            "--ro-bind", inputFile.toString(), "/input/" + inputFile.getFileName(),
            "--size", "8388608", "--tmpfs", "/tmp",
            // Solo /work y /tmp, con tamaño acotado, quedan escribibles.
            "--remount-ro", "/dev", "--remount-ro", "/", "--chdir", "/work", "--"));
        return c;
    }

    private static Captured run(List<String> command, byte[] stdin, Duration timeout, int limit) throws IOException {
        Process process = new ProcessBuilder(command).redirectErrorStream(true).start();
        ByteArrayOutputStream output = new ByteArrayOutputStream(Math.min(limit, 8192));
        AtomicBoolean overflow = new AtomicBoolean();
        Thread reader = Thread.ofVirtual().start(() -> drain(process.getInputStream(), output, limit, overflow, process));
        Thread writer = Thread.ofVirtual().start(() -> {
            try (var in = process.getOutputStream()) { in.write(stdin); }
            catch (IOException ignored) { }
        });
        boolean complete;
        try { complete = process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS); }
        catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            process.destroyForcibly();
            complete = false;
        }
        if (!complete) {
            process.destroyForcibly();
            try { process.waitFor(500, TimeUnit.MILLISECONDS); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        try { writer.join(250); reader.join(1000); }
        catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return new Captured(complete ? process.exitValue() : -1, !complete, overflow.get(), output.toByteArray());
    }

    private static void drain(InputStream stream, ByteArrayOutputStream output, int limit, AtomicBoolean overflow, Process process) {
        byte[] buffer = new byte[4096];
        try (stream) {
            int n;
            while ((n = stream.read(buffer)) != -1) {
                synchronized (output) {
                    int room = limit - output.size();
                    if (n > room) {
                        if (room > 0) output.write(buffer, 0, room);
                        overflow.set(true);
                        process.destroyForcibly();
                        return;
                    }
                    output.write(buffer, 0, n);
                }
            }
        } catch (IOException ignored) { }
    }

    private static boolean copyOnlyClasses(byte[] bytes, Path output) {
        try (JarInputStream in = new JarInputStream(new java.io.ByteArrayInputStream(bytes));
             JarOutputStream out = new JarOutputStream(Files.newOutputStream(output, StandardOpenOption.CREATE_NEW))) {
            var entry = in.getNextJarEntry();
            int count = 0, total = 0;
            while (entry != null) {
                String name = entry.getName();
                if (!entry.isDirectory() && name.endsWith(".class")) {
                    if (!name.matches("(?:[A-Za-z0-9_$-]+/)*[A-Za-z0-9_$-]+\\.class") || ++count > 512) return false;
                    byte[] data = in.readNBytes(1024 * 1024 + 1);
                    total += data.length;
                    if (data.length > 1024 * 1024 || total > JAR_LIMIT) return false;
                    out.putNextEntry(new JarEntry(name));
                    out.write(data);
                    out.closeEntry();
                }
                entry = in.getNextJarEntry();
            }
            return count > 0;
        } catch (IOException e) { return false; }
    }

    private static int count(List<LevelSuite.Case> cases, boolean visible) { return (int) cases.stream().filter(c -> c.visible() == visible).count(); }
    private static String normalize(String s) { return s.replace("\r\n", "\n"); }
    private static String q(String s) { return "'" + s.replace("'", "'\\''") + "'"; }
    private static Result failure(String message) { return new Result(false, 0, 0, 0, 0, message, List.of()); }

    static String translateCompilerError(String diagnostic) {
        String d = diagnostic.toLowerCase(java.util.Locale.ROOT);
        if (d.contains("';' expected") || d.contains("';' expected")) return "Falta un punto y coma (`;`). Revisa la línea indicada.";
        if (d.contains("cannot find symbol")) return "Java no reconoce ese nombre. Revisa si la variable o método está declarado y escrito igual.";
        if (d.contains("reached end of file while parsing")) return "Parece faltar una llave o paréntesis de cierre.";
        if (d.contains("class, interface, enum, or record expected")) return "Hay una instrucción fuera de la clase o del método principal.";
        if (d.contains("incompatible types")) return "El tipo del valor no coincide con el tipo esperado. Revisa la conversión.";
        return "javac encontró un error. Revisa el archivo Main.java y los conceptos del nivel.";
    }

    private static void deleteTree(Path root) {
        try (var paths = Files.walk(root)) {
            paths.sorted(java.util.Comparator.reverseOrder()).forEach(path -> {
                try { Files.deleteIfExists(path); }
                catch (IOException ignored) { }
            });
        } catch (IOException ignored) { }
    }
}
