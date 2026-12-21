package city.evaluator;

import java.util.List;

/** Compiles only reviewed fixtures; suitable for the developer host after preflight passes. */
final class TrustedSandboxAcceptance {
    private TrustedSandboxAcceptance() {}

    static void run(SandboxedJavaRunner runner) {
        List<String> sources = List.of(
            "public class Main { public static void main(String[] args) { System.out.println(\"Hola, Boot Sequence!\"); } }",
            "public class Main { public static void main(String[] args) { int energia = 3; double temperatura = 21.5; final String sector = \"Boot Sequence\"; System.out.println(\"energia=\" + energia); System.out.println(\"temperatura=\" + temperatura); System.out.println(\"sector=\" + sector); } }",
            "import java.util.*; public class Main { public static void main(String[] args) { Scanner s = new Scanner(System.in); int a=s.nextInt(), b=s.nextInt(); System.out.println(\"suma=\"+(a+b)); if(b==0) System.out.println(\"division=indefinida\"); else { float division=(float)a/b; System.out.println(\"division=\"+division); } } }",
            "import java.util.*; public class Main { public static void main(String[] args) { String t=new Scanner(System.in).nextLine(); System.out.println(\"longitud=\"+t.length()); System.out.println(\"mayusculas=\"+t.toUpperCase(Locale.ROOT)); } }",
            "import java.util.*; public class Main { public static void main(String[] args) { Scanner s=new Scanner(System.in); String n=s.nextLine(); int e=s.nextInt(); System.out.println(\"Hola, \"+n); System.out.println(\"energia=\"+e); } }",
            "import java.util.*; public class Main { public static void main(String[] args) { Scanner s=new Scanner(System.in); String n=s.nextLine(); int e=s.nextInt(), costo=s.nextInt(), restante=e-costo; System.out.println(\"Agente=\"+n); System.out.println(\"energia=\"+restante); System.out.println(\"rele=\"+(restante>0?\"activo\":\"sin energia\")); } }"
        );
        for (int i = 0; i < sources.size(); i++) {
            SandboxedJavaRunner.Result result = runner.evaluate("D01-N" + (i + 1), sources.get(i));
            check(result.passed(), "trusted Java solution and public/hidden cases for D01-N" + (i + 1) + ": " + result.explanation() +
                " [visible " + result.visiblePassed() + "/" + result.visibleTotal() + ", hidden " +
                result.hiddenPassed() + "/" + result.hiddenTotal() + ", visible output=" + result.visibleOutput() + "]");
        }

        var badSyntax = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { System.out.println(1) } }");
        check(!badSyntax.compiled() && badSyntax.explanation().contains("punto y coma"), "real javac syntax rejection with Spanish feedback");
        System.out.println("Trusted javac 21 solutions for D01-N1..N6 and invalid syntax passed.");
    }

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }
}
