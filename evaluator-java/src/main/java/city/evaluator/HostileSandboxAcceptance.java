package city.evaluator;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermission;
import java.util.Set;

/** Entry point for destructive isolation probes; requires a root-owned guest marker. */
public final class HostileSandboxAcceptance {
    private static final Path MARKER = Path.of("/run/nullcity-evaluator-disposable");

    public static void main(String[] args) throws Exception {
        if (!"YES".equals(System.getenv("NULLCITY_ALLOW_HOSTILE_TESTS"))) {
            throw new IllegalStateException("Set NULLCITY_ALLOW_HOSTILE_TESTS=YES only inside a dedicated disposable VM.");
        }
        if (!Files.isRegularFile(MARKER) || !"NULLCITY_DISPOSABLE_VM".equals(Files.readString(MARKER).trim())) {
            throw new IllegalStateException("The root-provisioned disposable VM marker is missing or invalid.");
        }
        if (!"root".equals(Files.getOwner(MARKER).getName())) {
            throw new IllegalStateException("The disposable VM marker must be root-owned.");
        }
        Set<PosixFilePermission> permissions = Files.getPosixFilePermissions(MARKER);
        if (permissions.contains(PosixFilePermission.GROUP_WRITE) || permissions.contains(PosixFilePermission.OTHERS_WRITE))
            throw new IllegalStateException("The disposable VM marker must not be group- or world-writable.");
        Process vmCheck = new ProcessBuilder("systemd-detect-virt", "--vm").start();
        String virtualization = new String(vmCheck.getInputStream().readAllBytes()).trim();
        if (vmCheck.waitFor() != 0 || !(virtualization.equals("kvm") || virtualization.equals("qemu")))
            throw new IllegalStateException("Hostile tests are allowed only in a KVM/QEMU guest.");
        IsolationProbe.Report report = IsolationProbe.inspect();
        if (!report.available()) throw new IllegalStateException("Sandbox preflight failed: " + report.reason());
        SandboxAcceptance.run(new SandboxedJavaRunner(report));
        System.out.println("Hostile SandboxAcceptance passed inside the marked disposable VM.");
    }
}
