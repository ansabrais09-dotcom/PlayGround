#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT

if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    /usr/bin/time -p npm ci
  else
    /usr/bin/time -p npm install
  fi
  if /usr/bin/time -p node -e 'const p=require("./package.json"); process.exit(p.scripts?.build ? 0 : 1)'; then
    /usr/bin/time -p npm run build
    BUILD_DIR="$PROJECT_DIR/dist"
  else
    BUILD_DIR="$PROJECT_DIR/public"
  fi
else
  BUILD_DIR="$PROJECT_DIR/dist"
  /usr/bin/time -p rm -rf "$BUILD_DIR"
  /usr/bin/time -p mkdir -p "$BUILD_DIR"
  /usr/bin/time -p cp -a "$PROJECT_DIR/public/." "$BUILD_DIR/"
fi

[[ -f "$BUILD_DIR/index.html" ]] || { echo "Build output has no index.html: $BUILD_DIR" >&2; exit 1; }
/usr/bin/time -p mkdir -p /home/runner/work/_temp/omgithub-web
/usr/bin/time -p node -e 'const fs=require("node:fs"); const project=process.argv[1], directory=process.argv[2]; fs.writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({project,directory})+"\n")' "$PROJECT_DIR" "$BUILD_DIR"

/usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
