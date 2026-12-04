#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
SYNC_SCRIPT="${ROOT_DIR}/scripts/sync_update_notification_html.py"

ALLOWLIST_FILES=(
  "manifest.json"
  "popup.html"
  "popup.js"
  "LICENSE"
)

ALLOWLIST_DIRS=(
  "_locales"
  "icons"
)

echo "[build] Syncing localized update notification HTML..."
python3 "${SYNC_SCRIPT}" \
  --source-dir "${ROOT_DIR}/patchnotes/update-notification" \
  --locales-dir "${ROOT_DIR}/_locales"

echo "[build] Preparing dist directory..."
rm -rf "${DIST_DIR}"
mkdir -p "${DIST_DIR}"

echo "[build] Copying files..."
for file in "${ALLOWLIST_FILES[@]}"; do
  cp "${ROOT_DIR}/${file}" "${DIST_DIR}/${file}"
done

for dir in "${ALLOWLIST_DIRS[@]}"; do
  cp -R "${ROOT_DIR}/${dir}" "${DIST_DIR}/${dir}"
done

# Remove macOS metadata files if present.
find "${DIST_DIR}" -name ".DS_Store" -type f -delete

if command -v jq >/dev/null 2>&1; then
  echo "[build] Validating manifest and locale JSON files..."
  jq . "${DIST_DIR}/manifest.json" >/dev/null
  while IFS= read -r -d '' locale_file; do
    jq . "${locale_file}" >/dev/null
  done < <(find "${DIST_DIR}/_locales" -name "messages.json" -type f -print0)
fi

echo "[build] Done: ${DIST_DIR}"
