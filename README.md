# Copy Tabs

[Korean Documentation (한국어)](README.ko.md)

A simple Chrome extension that copies URLs from your browser tabs.

## Features

- Copy all tabs in the current window
- Copy selected tabs in the current window
- Copy all tabs across all Chrome windows
- Live unique tab count badges on each copy button
- Copy format selection (`URL` or `Markdown` links)
- Optional alphabetical URL sorting
- Automatic duplicate URL removal
- Keyboard shortcuts in popup (`1`, `2`, `3`, and `Esc`)
- Dark mode support based on browser settings
- Multi-language support

## Installation

### Load in Developer Mode
1. Clone this repository or download the source code.
2. Open `chrome://extensions/` in Chrome.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select this extension directory.

## Build and Packaging

This project uses a `dist`-based packaging flow for Chrome Web Store uploads.

### Localized Update Notification Workflow

- Source files for update notifications:
  - `patchnotes/update-notification/en.html`
  - `patchnotes/update-notification/ko.html`
  - `patchnotes/update-notification/es.html`
  - `patchnotes/update-notification/de.html`
  - `patchnotes/update-notification/hy.html`
  - `patchnotes/update-notification/ro.html`
  - `patchnotes/update-notification/hi.html`
  - `patchnotes/update-notification/ja.html`
  - `patchnotes/update-notification/fi.html`
- Sync HTML sources into `_locales/*/messages.json`:
```bash
python3 ./scripts/sync_update_notification_html.py
```

### Build Steps

1. Build distributable files (includes HTML sync automatically):
```bash
./scripts/build-dist.sh
```
2. Create an upload ZIP from `dist`:
```bash
./scripts/package-webstore.sh
```
3. Upload the generated ZIP in `release/`.

Notes:
- The upload ZIP is created from `dist` contents, so `manifest.json` is at the ZIP root.
- Build scripts and development-only files are not included in the upload package.

## Usage

### Chrome Web Store
[Install from Chrome Web Store](https://chromewebstore.google.com/detail/hgjinpdejcihlmiibklehdammbfchaek?utm_source=item-share-cb)

### Manual Use
1. Click the extension icon in the Chrome toolbar.
2. Toggle `Sort URLs alphabetically` or switch `Copy format` (`URL` / `Markdown`) if needed.
3. Click one of the options (or press `1`, `2`, `3`):
   - `Copy Current Tabs` (`1`): Copies all tabs in the current window.
   - `Copy Selected Tabs` (`2`): Copies only selected tabs in the current window.
   - `Copy All Windows Tabs` (`3`): Copies all tabs from all Chrome windows.
4. Formatted tab links are copied to your clipboard.

## License

This project is licensed under the MIT License.
See [LICENSE](LICENSE) for details.

## Contributing

Contributions are welcome. Feel free to open an issue or submit a pull request.
