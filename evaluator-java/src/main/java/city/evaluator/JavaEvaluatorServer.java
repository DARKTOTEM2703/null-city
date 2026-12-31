package city.evaluator;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;

/** Independent loopback-only Java 21 service. Execution is opt-in and fails closed. */
public final class JavaEvaluatorServer {
    private final IsolationProbe.Report isolation;
    private final SandboxedJavaRunner runner;
    private final boolean enabled;

    JavaEvaluatorServer(IsolationProbe.Report isolation, boolean enabled) {
        this.isolation = isolation;
        this.runner = new SandboxedJavaRunner(isolation);
        this.enabled = enabled;
    }

    public static void main(String[] args) throws Exception {
        IsolationProbe.Report isolation = IsolationProbe.inspect();
        boolean accepted = "PASS".equals(System.getenv("NULLCITY_SANDBOX_ACCEPTANCE"));
        boolean dedicated = "YES".equals(System.getenv("NULLCITY_EVALUATOR_DEDICATED_USER")) && !"root".equals(System.getProperty("user.name"));
        boolean enabled = isolation.available() && accepted && dedicated && "YES".equals(System.getenv("NULLCITY_ENABLE_ARBITRARY_CODE"));
        int port = Integer.parseInt(System.getenv().getOrDefault("JAVA_EVALUATOR_PORT", "8091"));
        JavaEvaluatorServer service = new JavaEvaluatorServer(isolation, enabled);
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 32);
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.createContext("/health", service::health);
        server.createContext("/evaluate/", service::evaluate);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> server.stop(0)));
        server.start();
        System.out.println("Java evaluator loopback service started; execution=" + (enabled ? "enabled" : "disabled"));
    }

    /** Una página web siempre manda Origin en un POST; con DNS rebinding el Host no es el de loopback. */
    static boolean localRequest(String origin, String host) {
        return origin == null && host != null && host.matches("(?i)(127\\.0\\.0\\.1|localhost)(:\\d{1,5})?");
    }

    private void health(HttpExchange exchange) throws IOException {
        if (!"GET".equals(exchange.getRequestMethod())) { respond(exchange, 405, "{\"error\":\"Método no permitido.\"}"); return; }
        String reason = enabled ? "Sandbox de Java 21 habilitado después de la aceptación." :
            isolation.available() ? "Falta completar la aceptación de aislamiento y configurar un usuario dedicado." : isolation.reason();
        respond(exchange, 200, "{\"service\":\"java21\",\"enabled\":" + enabled + ",\"reason\":" + json(reason) + "}");
    }

    private void evaluate(HttpExchange exchange) throws IOException {
        if (!"POST".equals(exchange.getRequestMethod())) { respond(exchange, 405, "{\"error\":\"Método no permitido.\"}"); return; }
        if (!localRequest(exchange.getRequestHeaders().getFirst("Origin"), exchange.getRequestHeaders().getFirst("Host"))) {
            respond(exchange, 403, "{\"error\":\"Solo se aceptan peticiones locales.\"}"); return;
        }
        if (!enabled) {
            respond(exchange, 503, "{\"status\":\"disabled\",\"message\":\"La ejecución Java sigue deshabilitada porque el aislamiento no está aprobado. El código enviado no se leyó, compiló ni ejecutó.\"}");
            return;
        }
        String level = exchange.getRequestURI().getPath().substring("/evaluate/".length());
        if (!level.matches("D01-N[1-6]")) { respond(exchange, 400, "{\"error\":\"Nivel Java inválido.\"}"); return; }
        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        if (contentType == null || !contentType.startsWith("text/plain")) { respond(exchange, 415, "{\"error\":\"Envía Main.java como text/plain.\"}"); return; }
        byte[] source = exchange.getRequestBody().readNBytes(16 * 1024 + 1);
        if (source.length > 16 * 1024) { respond(exchange, 413, "{\"error\":\"Main.java excede 16 KB.\"}"); return; }
        SandboxedJavaRunner.Result result;
        try { result = runner.evaluate(level, new String(source, StandardCharsets.UTF_8)); }
        catch (IllegalArgumentException e) { respond(exchange, 400, "{\"error\":" + json(e.getMessage()) + "}"); return; }
        catch (IllegalStateException e) { respond(exchange, 503, "{\"status\":\"disabled\",\"message\":" + json(e.getMessage()) + "}"); return; }
        int status = result.passed() ? 200 : 422;
        String outputs = String.join(",", result.visibleOutput().stream().map(JavaEvaluatorServer::json).toList());
        String response = "{\"compiled\":" + result.compiled() + ",\"passed\":" + result.passed() +
            ",\"visiblePassed\":" + result.visiblePassed() + ",\"visibleTotal\":" + result.visibleTotal() +
            ",\"hiddenPassed\":" + result.hiddenPassed() + ",\"hiddenTotal\":" + result.hiddenTotal() +
            ",\"explanation\":" + json(result.explanation()) + ",\"visibleOutput\":[" + outputs + "]}";
        respond(exchange, status, response);
    }

    private static void respond(HttpExchange exchange, int status, String text) throws IOException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(status, bytes.length);
        try (var out = exchange.getResponseBody()) { out.write(bytes); }
    }

    private static String json(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> { if (c < 0x20) out.append(String.format("\\u%04x", (int) c)); else out.append(c); }
            }
        }
        return out.append('"').toString();
    }
}
