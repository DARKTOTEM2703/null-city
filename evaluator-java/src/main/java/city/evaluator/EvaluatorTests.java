package city.evaluator;

import java.util.List;

/** Framework and fail-closed tests. Sandbox execution uses only trusted fixtures. */
public final class EvaluatorTests {
    public static void main(String[] args) {
        List<String> levels = List.of("D01-N1", "D01-N2", "D01-N3", "D01-N4", "D01-N5", "D01-N6");
        for (String level : levels) {
            List<LevelSuite.Case> tests = LevelSuite.cases(level);
            check(!tests.isEmpty(), level + " has no tests");
            check(tests.stream().anyMatch(LevelSuite.Case::visible), level + " has no visible test");
            check(tests.stream().anyMatch(c -> !c.visible()), level + " has no hidden test");
        }
        check(LevelSuite.cases("D01-N6").stream().anyMatch(c -> c.input().contains("Kai Neo")), "D01-N6 includes transfer case");
        check(SandboxedJavaRunner.translateCompilerError("Main.java:4: error: ';' expected").contains("punto y coma"), "Spanish javac feedback");
        check(SandboxedJavaRunner.translateCompilerError("cannot find symbol").contains("no reconoce"), "unknown symbol feedback");

        IsolationProbe.Report report = IsolationProbe.inspect();
        if (!report.available()) {
            SandboxedJavaRunner runner = new SandboxedJavaRunner(report);
            try {
                runner.evaluate("D01-N1", "public class Main { public static void main(String[] a) {} }");
                throw new AssertionError("runner did not fail closed");
            } catch (IllegalStateException expected) {
                check(expected.getMessage().contains("desactivada"), "disabled-run message in Spanish");
            }
            System.out.println("FAIL-CLOSED CHECK PASSED ONLY: " + report.reason());
            System.out.println("No javac compilation or trusted sandbox acceptance ran because preflight was unavailable.");
        } else {
            try {
                SandboxedJavaRunner runner = new SandboxedJavaRunner(report);
                TrustedSandboxAcceptance.run(runner);
                SandboxConcurrencyAcceptance.run(runner);
                System.out.println("Trusted Java compilation and two-student concurrency tests passed; hostile tests remain gated.");
            } catch (Exception e) {
                throw new AssertionError("Trusted sandbox acceptance tests failed", e);
            }
        }
        if (report.available()) {
            System.out.println("REAL JAVAC ACCEPTANCE PASSED: trusted fixtures and concurrent runs completed; arbitrary student execution remains disabled.");
        } else {
            System.out.println("Framework/fail-closed checks passed only; real Java compilation was NOT verified.");
        }
    }

    private static void check(boolean condition, String name) {
        if (!condition) throw new AssertionError(name);
    }
}
