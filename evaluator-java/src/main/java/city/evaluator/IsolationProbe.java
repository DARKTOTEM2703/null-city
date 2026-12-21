package city.evaluator;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** Fails closed unless the exact user, PID, mount and network sandbox starts. */
final class IsolationProbe {
    record Report(boolean available, String reason, String bwrap, String prlimit, String javaHome) {}
    private IsolationProbe() {}

    static Report inspect() {
        String bwrap = find("bwrap");
        String prlimit = find("prlimit");
        if (bwrap == null || prlimit == null) {
            return new Report(false, "Faltan bubblewrap o prlimit; no se ejecuta código.", bwrap, prlimit, javaHome());
        }
        Path javaHome = Path.of(javaHome());
        Path java = javaHome.resolve("bin/java");
        if (!Files.isExecutable(java) || !Files.isExecutable(javaHome.resolve("bin/javac"))) {
            return new Report(false, "No se encontró un JDK ejecutable en el servicio.", bwrap, prlimit, javaHome.toString());
        }

        List<String> command = new ArrayList<>(List.of(
            prlimit, "--as=2147483648", "--cpu=4", "--fsize=1048576", "--nproc=1024", "--nofile=32", "--",
            bwrap, "--die-with-parent", "--new-session", "--unshare-all", "--clearenv",
            "--setenv", "LANG", "C.UTF-8", "--setenv", "LC_ALL", "C.UTF-8",
            "--ro-bind", "/usr", "/usr"
        ));
        for (String lib : List.of("/lib", "/lib64")) {
            if (Files.exists(Path.of(lib))) command.addAll(List.of("--ro-bind-try", lib, lib));
        }
        command.addAll(List.of(
            "--proc", "/proc", "--dev", "/dev",
            "--ro-bind", javaHome.toString(), "/jdk",
            "--size", "8388608", "--tmpfs", "/tmp", "--dir", "/work", "--chdir", "/work",
            "--", "/usr/bin/dash", "-c",
            "/usr/bin/true && /jdk/bin/java -Dfile.encoding=UTF-8 -XX:CompressedClassSpaceSize=64m -XX:ReservedCodeCacheSize=48m -Xmx128m -version && /jdk/bin/javac -J-Dfile.encoding=UTF-8 -J-XX:CompressedClassSpaceSize=64m -J-XX:ReservedCodeCacheSize=48m -J-Xmx192m -version && /jdk/bin/java -Dfile.encoding=UTF-8 -XX:CompressedClassSpaceSize=64m -XX:ReservedCodeCacheSize=48m -Xmx128m -m jdk.jartool/sun.tools.jar.Main --version"
        ));
        // The effective token list contains paths only; never include environment values or user submissions.
        System.err.println("[sandbox-preflight] argv=" + command);
        try {
            Process process = new ProcessBuilder(command).redirectErrorStream(true).start();
            boolean completed = process.waitFor(10, TimeUnit.SECONDS);
            if (!completed) {
                process.destroyForcibly();
                return new Report(false, "La prueba del aislamiento excedió el límite de tiempo.", bwrap, prlimit, javaHome.toString());
            }
            byte[] output = process.getInputStream().readNBytes(4097);
            if (process.exitValue() != 0) {
                String detail = new String(output).replaceAll("[\\r\\n]+", " ").trim();
                if (detail.length() > 600) detail = detail.substring(0, 600);
                return new Report(false, "El preflight aislado terminó con código " + process.exitValue() + (detail.isEmpty() ? "." : ": " + detail), bwrap, prlimit, javaHome.toString());
            }
            return new Report(true, "Bubblewrap aisló /usr/bin/true y ejecutó java y javac 21 desde /jdk de solo lectura.", bwrap, prlimit, javaHome.toString());
        } catch (IOException e) {
            return new Report(false, "No se pudo iniciar la comprobación del sandbox.", bwrap, prlimit, javaHome.toString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Report(false, "La comprobación del sandbox fue interrumpida.", bwrap, prlimit, javaHome.toString());
        }
    }

    static String javaHome() { return Path.of(System.getProperty("java.home")).toAbsolutePath().normalize().toString(); }

    private static String find(String executable) {
        String path = System.getenv().getOrDefault("PATH", "");
        for (String part : path.split(":", -1)) {
            Path candidate = Path.of(part.isBlank() ? "." : part).resolve(executable);
            if (Files.isExecutable(candidate)) return candidate.toAbsolutePath().normalize().toString();
        }
        return null;
    }
}
