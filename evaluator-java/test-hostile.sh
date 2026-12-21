#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "${NULLCITY_ALLOW_HOSTILE_TESTS:-}" != "YES" ]]; then
  echo "Hostile tests are gated. Use only inside a dedicated disposable KVM/QEMU guest." >&2
  exit 2
fi
if [[ "$(systemd-detect-virt --vm 2>/dev/null || true)" != "kvm" && "$(systemd-detect-virt --vm 2>/dev/null || true)" != "qemu" ]]; then
  echo "Refusing hostile tests: this process is not inside a KVM/QEMU guest." >&2
  exit 2
fi
if [[ ! -f /run/nullcity-evaluator-disposable || "$(stat -c '%U:%a' /run/nullcity-evaluator-disposable)" != root:* ]]; then
  echo "Refusing hostile tests: missing root-owned /run/nullcity-evaluator-disposable marker." >&2
  exit 2
fi
if [[ "$(cat /run/nullcity-evaluator-disposable)" != "NULLCITY_DISPOSABLE_VM" ]]; then
  echo "Refusing hostile tests: invalid disposable VM marker." >&2
  exit 2
fi
./build.sh
exec java --add-modules jdk.httpserver -ea -cp build/classes city.evaluator.HostileSandboxAcceptance
