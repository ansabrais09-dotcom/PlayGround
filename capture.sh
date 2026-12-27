#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory.}"
: "${RUNTIME_DIR:?RUNTIME_DIR must point to the installed runtime scripts.}"
[[ "$CAPTURE_URL" =~ ^https?:// ]] || { echo 'CAPTURE_URL must be an http(s) URL.' >&2; exit 1; }

# The runtime capture opens CAPTURE_URL directly, waits for visible content and loaded fonts,
# captures desktop/mobile PNGs, and closes the browser it launched. Strict mode treats page
# errors and failed same-origin resources as rendering defects (exit 1); transient browser or
# navigation failures retain the runtime's retryable exit code 75.
export CAPTURE_STRICT=1
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
