#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
./build.sh
exec java --add-modules jdk.httpserver -cp build/classes city.evaluator.JavaEvaluatorServer
