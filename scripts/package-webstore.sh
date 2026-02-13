#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
RELEASE_DIR="${ROOT_DIR}/release"
BUILD_SCRIPT="${ROOT_DIR}/scripts/build-dist.sh"

echo "[package] Building dist first..."
"${BUILD_SCRIPT}"

if command -v jq >/dev/null 2>&1; then
  VERSION="$(jq -r '.version' "${ROOT_DIR}/manifest.json")"
else
  VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "${ROOT_DIR}/manifest.json" | head -n 1)"
fi

if [[ -z "${VERSION}" ]]; then
  echo "[package] Failed to read extension version from manifest.json" >&2
  exit 1
fi

mkdir -p "${RELEASE_DIR}"
ZIP_PATH="${RELEASE_DIR}/copytabs-v${VERSION}-webstore.zip"
rm -f "${ZIP_PATH}"

echo "[package] Creating zip: ${ZIP_PATH}"
(
  cd "${DIST_DIR}"
  zip -qr "${ZIP_PATH}" .
)

echo "[package] Done: ${ZIP_PATH}"
echo "[package] Upload this ZIP to Chrome Web Store."
