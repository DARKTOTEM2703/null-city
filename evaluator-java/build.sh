#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build/classes
mapfile -t sources < <(find src/main/java -name '*.java' -print | sort)
javac --release 21 --add-modules jdk.httpserver -d build/classes "${sources[@]}"
