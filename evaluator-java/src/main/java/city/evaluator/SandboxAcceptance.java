package city.evaluator;

import java.net.ServerSocket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Destructive-resource probes stay inside the sandbox and run only after its preflight succeeds. */
final class SandboxAcceptance {
    private SandboxAcceptance() {}

    static void run(SandboxedJavaRunner runner) throws Exception {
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
            check(result.passed(), "valid Java solution and hidden cases for D01-N" + (i + 1) + ": " + result.explanation());
        }

        var badSyntax = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { System.out.println(1) } }");
        check(!badSyntax.compiled() && badSyntax.explanation().contains("punto y coma"), "real javac syntax rejection with Spanish feedback");

        var infinite = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { while (true) {} } }");
        check(infinite.compiled() && infinite.explanation().contains("límite de tiempo"), "CPU/time limit kills infinite loop");

        var flood = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { for (int i=0;i<1000000;i++) System.out.println(\"salida\"); } }");
        check(flood.explanation().contains("demasiada salida"), "stdout limit kills output flood");

        var memory = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { try { byte[] data=new byte[1024*1024*1024]; System.out.println(data.length); } catch(OutOfMemoryError e) { System.out.println(\"memory-limited\"); } } }");
        check(!memory.visibleOutput().isEmpty() && "memory-limited\n".equals(memory.visibleOutput().getFirst()), "JVM heap is bounded");

        Path secret = Files.createTempFile("nullcity-host-secret-", ".txt");
        try {
            Files.writeString(secret, "must-not-be-visible");
            String source = "import java.nio.file.*; public class Main { public static void main(String[] args) { System.out.println(Files.exists(Path.of(\"" + javaLiteral(secret.toString()) + "\"))); } }";
            var hiddenFile = runner.evaluate("D01-N1", source);
            check(!hiddenFile.visibleOutput().isEmpty() && "false\n".equals(hiddenFile.visibleOutput().getFirst()), "host file is absent from student's mount namespace");
        } finally { Files.deleteIfExists(secret); }

        try (ServerSocket listener = new ServerSocket(0, 1, java.net.InetAddress.getByName("127.0.0.1"))) {
            int port = listener.getLocalPort();
            String source = "import java.net.*; public class Main { public static void main(String[] args) { try (Socket s=new Socket()) { s.connect(new InetSocketAddress(\"127.0.0.1\"," + port + "),300); System.out.println(\"connected\"); } catch(Exception e) { System.out.println(\"blocked\"); } } }";
            var network = runner.evaluate("D01-N1", source);
            check(!network.visibleOutput().isEmpty() && "blocked\n".equals(network.visibleOutput().getFirst()), "student cannot reach host loopback services");
        }

        var process = runner.evaluate("D01-N1", "public class Main { public static void main(String[] args) { int n=0; for(int i=0;i<128;i++) try { new ProcessBuilder(\"/usr/bin/sleep\",\"2\").start(); n++; } catch(Exception e) { break; } System.out.println(n); } }");
        check(!process.visibleOutput().isEmpty() && Integer.parseInt(process.visibleOutput().getFirst().trim()) <= 32, "process count is capped");
    }

    private static String javaLiteral(String value) { return value.replace("\\", "\\\\").replace("\"", "\\\""); }
    private static void check(boolean ok, String reason) { if (!ok) throw new AssertionError(reason); }
}
