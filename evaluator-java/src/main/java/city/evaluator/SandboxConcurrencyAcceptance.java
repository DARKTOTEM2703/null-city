package city.evaluator;

import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Runs two reviewed student fixtures at once and checks their outputs stay independent. */
final class SandboxConcurrencyAcceptance {
    private SandboxConcurrencyAcceptance() {}

    static void run(SandboxedJavaRunner runner) throws Exception {
        String studentA = "public class Main { public static void main(String[] args) { System.out.println(\"Hola, Boot Sequence!\"); } }";
        String studentB = "public class Main { public static void main(String[] args) { int energia=3; double temperatura=21.5; final String sector=\"Boot Sequence\"; System.out.println(\"energia=\"+energia); System.out.println(\"temperatura=\"+temperatura); System.out.println(\"sector=\"+sector); } }";
        try (var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var resultA = workers.submit(() -> runner.evaluate("D01-N1", studentA));
            var resultB = workers.submit(() -> runner.evaluate("D01-N2", studentB));
            var a = resultA.get(30, TimeUnit.SECONDS);
            var b = resultB.get(30, TimeUnit.SECONDS);
            check(a.passed(), "student A result was not contaminated by student B");
            check(b.passed(), "student B result was not contaminated by student A");
            check(a.visibleOutput().equals(java.util.List.of("Hola, Boot Sequence!\n")), "student A saw a different output");
            check(b.visibleOutput().equals(java.util.List.of("energia=3\ntemperatura=21.5\nsector=Boot Sequence\n")), "student B saw a different output");
        }
        System.out.println("Two concurrent trusted student submissions kept their workspaces and results separate.");
    }

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }
}
