#!/usr/bin/env python3
"""Sync localized update notification HTML files into _locales/*/messages.json."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Sync localized HTML patch notes into messages.json."
    )
    parser.add_argument(
        "--source-dir",
        default="patchnotes/update-notification",
        help="Directory that contains locale HTML files like en.html, ko.html.",
    )
    parser.add_argument(
        "--locales-dir",
        default="_locales",
        help="Directory that contains locale folders with messages.json.",
    )
    parser.add_argument(
        "--message-key",
        default="updateNotificationHtml",
        help="Message key to update in messages.json.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Check mode. Exit with non-zero if files are out of sync.",
    )
    return parser.parse_args()


def read_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fp:
        return json.load(fp)


def write_json(path: Path, payload: dict) -> None:
    with path.open("w", encoding="utf-8") as fp:
        json.dump(payload, fp, ensure_ascii=False, indent=4)
        fp.write("\n")


def load_html(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    normalized = text.strip()
    if not normalized:
        raise ValueError(f"HTML source is empty: {path}")
    return normalized


def discover_locale_dirs(locales_dir: Path) -> list[Path]:
    locale_dirs = []
    for child in sorted(locales_dir.iterdir()):
        if not child.is_dir():
            continue
        if (child / "messages.json").is_file():
            locale_dirs.append(child)
    return locale_dirs


def main() -> int:
    args = parse_args()
    source_dir = Path(args.source_dir)
    locales_dir = Path(args.locales_dir)
    message_key = args.message_key

    if not source_dir.is_dir():
        print(f"[sync] Source directory not found: {source_dir}", file=sys.stderr)
        return 1

    if not locales_dir.is_dir():
        print(f"[sync] Locales directory not found: {locales_dir}", file=sys.stderr)
        return 1

    locale_dirs = discover_locale_dirs(locales_dir)
    if not locale_dirs:
        print(f"[sync] No locale directories with messages.json found in: {locales_dir}", file=sys.stderr)
        return 1

    known_locales = {locale_dir.name for locale_dir in locale_dirs}
    changed_files: list[Path] = []
    errors: list[str] = []

    for html_path in sorted(source_dir.glob("*.html")):
        if html_path.stem not in known_locales:
            errors.append(
                f"[sync] Orphan HTML source without matching locale directory: {html_path}"
            )

    for locale_dir in locale_dirs:
        locale = locale_dir.name
        html_path = source_dir / f"{locale}.html"
        messages_path = locale_dir / "messages.json"

        if not html_path.is_file():
            errors.append(f"[sync] Missing HTML source for locale '{locale}': {html_path}")
            continue

        try:
            html_message = load_html(html_path)
        except ValueError as exc:
            errors.append(f"[sync] {exc}")
            continue

        messages = read_json(messages_path)
        current_entry = messages.get(message_key)

        if not isinstance(current_entry, dict):
            current_entry = {
                "message": "",
                "description": "Localized update notification HTML",
            }
            messages[message_key] = current_entry

        current_message = current_entry.get("message", "")
        if current_message == html_message:
            continue

        current_entry["message"] = html_message
        changed_files.append(messages_path)

        if not args.check:
            write_json(messages_path, messages)

    if errors:
        for error in errors:
            print(error, file=sys.stderr)
        return 1

    if args.check:
        if changed_files:
            print("[sync] Out of sync locale files:")
            for path in changed_files:
                print(f"- {path}")
            return 1
        print("[sync] All locale messages are in sync.")
        return 0

    if changed_files:
        print("[sync] Updated locale files:")
        for path in changed_files:
            print(f"- {path}")
    else:
        print("[sync] No changes needed.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
