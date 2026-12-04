const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {
  getTabUrl,
  sortTabsByWindowAndIndex,
  deduplicateTabs,
  sortEntriesAlphabetically,
  formatTabsOutput,
  copyTextToClipboard,
} = require('../popup.js');

const ROOT = path.resolve(__dirname, '..');

test('getTabUrl extracts url, falls back to pendingUrl, and filters invalid values', () => {
  assert.equal(getTabUrl({ url: ' https://example.com ' }), 'https://example.com');
  assert.equal(getTabUrl({ url: '', pendingUrl: 'https://loading.example.com' }), 'https://loading.example.com');
  assert.equal(getTabUrl({ url: '   ', pendingUrl: '   ' }), '');
  assert.equal(getTabUrl({}), '');
  assert.equal(getTabUrl(null), '');
});

test('sortTabsByWindowAndIndex puts current window first and keeps per-window index order', () => {
  const input = [
    { windowId: 3, index: 1, url: 'https://w3-1.test' },
    { windowId: 1, index: 2, url: 'https://w1-2.test' },
    { windowId: 2, index: 1, url: 'https://w2-1.test' },
    { windowId: 2, index: 0, url: 'https://w2-0.test' },
    { windowId: 1, index: 0, url: 'https://w1-0.test' },
    { windowId: 3, index: 0, url: 'https://w3-0.test' },
  ];

  const sorted = sortTabsByWindowAndIndex(input, 2);
  assert.deepEqual(
    sorted.map(t => t.url),
    [
      'https://w2-0.test',
      'https://w2-1.test',
      'https://w1-0.test',
      'https://w1-2.test',
      'https://w3-0.test',
      'https://w3-1.test',
    ],
  );
  // Original array must not be mutated
  assert.equal(input[0].url, 'https://w3-1.test');
});

test('deduplicateTabs removes duplicates and enriches missing title from later duplicate', () => {
  const tabs = [
    { url: 'https://a.test', title: '' },
    { url: 'https://b.test', title: 'Page B\nLine 2' },
    { url: 'https://a.test', title: 'Page A' },
    { url: '', pendingUrl: 'https://c.test', title: 'Loading C' },
    { url: '' },
  ];

  assert.deepEqual(deduplicateTabs(tabs), [
    { url: 'https://a.test', title: 'Page A' },
    { url: 'https://b.test', title: 'Page B Line 2' },
    { url: 'https://c.test', title: 'Loading C' },
  ]);
});

test('sortEntriesAlphabetically sorts case-insensitively with deterministic tie-breaking', () => {
  const entries = [
    { url: 'https://zeta.test', title: 'Z' },
    { url: 'https://Alpha.test', title: 'A1' },
    { url: 'https://alpha.test', title: 'A2' },
    { url: 'https://beta.test', title: 'B' },
  ];

  const sorted = sortEntriesAlphabetically(entries);
  assert.deepEqual(
    sorted.map(e => e.url),
    [
      'https://Alpha.test',
      'https://alpha.test',
      'https://beta.test',
      'https://zeta.test',
    ],
  );
});

test('formatTabsOutput formats plain URLs and escapes Markdown titles and parentheses', () => {
  const entries = [
    { url: 'https://en.wikipedia.org/wiki/Tab_(interface)', title: 'Tab [1] - Wiki' },
    { url: 'https://empty-title.test/path', title: '' },
  ];

  assert.equal(
    formatTabsOutput(entries, 'url'),
    'https://en.wikipedia.org/wiki/Tab_(interface)\nhttps://empty-title.test/path',
  );

  assert.equal(
    formatTabsOutput(entries, 'markdown'),
    '[Tab \\[1\\] - Wiki](https://en.wikipedia.org/wiki/Tab_%28interface%29)\n[https://empty-title.test/path](https://empty-title.test/path)',
  );

  assert.equal(
    formatTabsOutput(
      [{ url: 'https://example.com/my file(1)', title: '  C:\\docs\\\nline2  ' }],
      'markdown',
    ),
    '[C:\\\\docs\\\\ line2](https://example.com/my%20file%281%29)',
  );

  assert.equal(
    formatTabsOutput([{ url: 'https://whitespace-title.test', title: '   \n  ' }], 'markdown'),
    '[https://whitespace-title.test](https://whitespace-title.test)',
  );

  assert.equal(
    formatTabsOutput([{ url: 'https://example.com/a\tb\r\nc', title: 'Control Chars' }], 'markdown'),
    '[Control Chars](https://example.com/a%09b%0D%0Ac)',
  );
});

test('helper functions handle non-array inputs safely', () => {
  assert.deepEqual(sortTabsByWindowAndIndex(null), []);
  assert.deepEqual(deduplicateTabs(undefined), []);
  assert.deepEqual(sortEntriesAlphabetically(null), []);
  assert.equal(formatTabsOutput(undefined, 'markdown'), '');
});

test('copyTextToClipboard uses navigator.clipboard first and falls back to execCommand on failure', async () => {
  let written = null;
  await copyTextToClipboard(
    'https://ok.test',
    { clipboard: { writeText: async text => { written = text; } } },
    null,
  );
  assert.equal(written, 'https://ok.test');

  let appendedNode = null;
  let removed = false;
  let execCommandCalledWith = null;
  let textareaFocusOptions = null;
  let restoredFocusCount = 0;
  let restoredFocusOptions = null;
  const triggerButton = {
    focus(options) {
      restoredFocusCount += 1;
      restoredFocusOptions = options;
    },
  };
  const fakeDoc = {
    activeElement: triggerButton,
    body: {
      appendChild(node) {
        appendedNode = node;
      },
    },
    createElement(tag) {
      assert.equal(tag, 'textarea');
      return {
        value: '',
        style: {},
        setAttribute() {},
        focus(options) {
          textareaFocusOptions = options;
        },
        select() {},
        remove() {
          removed = true;
        },
      };
    },
    execCommand(cmd) {
      execCommandCalledWith = cmd;
      return true;
    },
  };

  await copyTextToClipboard(
    'https://fallback.test',
    { clipboard: { writeText: async () => { throw new Error('denied'); } } },
    fakeDoc,
  );
  assert.equal(appendedNode.value, 'https://fallback.test');
  assert.equal(appendedNode.style.top, '0');
  assert.equal(appendedNode.style.left, '0');
  assert.deepEqual(textareaFocusOptions, { preventScroll: true });
  assert.equal(execCommandCalledWith, 'copy');
  assert.equal(removed, true);
  assert.equal(restoredFocusCount, 1);
  assert.deepEqual(restoredFocusOptions, { preventScroll: true });

  await assert.rejects(
    copyTextToClipboard('x', { clipboard: { writeText: async () => { throw new Error('denied'); } } }, {
      ...fakeDoc,
      execCommand: () => false,
    }),
    /Clipboard write failed/,
  );
});

test('manifest.json preserves version 1.2.1 and minimal permissions', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.version, '1.2.1');
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.default_locale, 'en');
  assert.deepEqual(manifest.permissions, ['tabs', 'clipboardWrite', 'storage']);
});

test('all 9 locales share identical keys, required placeholders, and synced update notifications', () => {
  const expectedLocales = ['de', 'en', 'es', 'fi', 'hi', 'hy', 'ja', 'ko', 'ro'];
  const localesDir = path.join(ROOT, '_locales');
  const patchnotesDir = path.join(ROOT, 'patchnotes', 'update-notification');

  const actualLocales = fs.readdirSync(localesDir).sort();
  assert.deepEqual(actualLocales, expectedLocales);

  const enMessages = JSON.parse(fs.readFileSync(path.join(localesDir, 'en', 'messages.json'), 'utf8'));
  const enKeys = Object.keys(enMessages);
  assert.equal(enKeys.length, 18);

  const countPlaceholderKeys = [
    'successCopied',
    'successCopiedAllWindows',
    'successCopiedMarkdown',
    'successCopiedMarkdownAllWindows',
  ];

  for (const loc of expectedLocales) {
    const msgPath = path.join(localesDir, loc, 'messages.json');
    const htmlPath = path.join(patchnotesDir, `${loc}.html`);
    const messages = JSON.parse(fs.readFileSync(msgPath, 'utf8'));
    const html = fs.readFileSync(htmlPath, 'utf8').trim();

    assert.deepEqual(Object.keys(messages), enKeys, `Key mismatch for locale ${loc}`);
    assert.equal(messages.updateNotificationHtml.message, html, `Out-of-sync HTML for locale ${loc}`);
    assert.match(html, /id="closeUpdate"/);
    assert.match(html, /v1\.2\.1/);

    for (const key of countPlaceholderKeys) {
      assert.match(messages[key].message, /\$COUNT\$/, `Missing $COUNT$ in ${loc}.${key}`);
      assert.ok(messages[key].placeholders && messages[key].placeholders.count, `Missing placeholders.count in ${loc}.${key}`);
    }
    assert.match(messages.errorPrefix.message, /\$MESSAGE\$/, `Missing $MESSAGE$ in ${loc}.errorPrefix`);
    assert.ok(messages.errorPrefix.placeholders && messages.errorPrefix.placeholders.message, `Missing placeholders.message in ${loc}.errorPrefix`);
  }
});

function createFakePopupHarness({
  uiLanguage = 'ko',
  messages = {},
  storageData = {},
  tabsByQuery = { current: [], all: [] },
  tabsQueryError = null,
  currentWindowId = 1,
  deferStorageGet = false,
} = {}) {
  function createClassList() {
    const classes = new Set();
    return {
      add(...items) {
        items.forEach(item => classes.add(item));
      },
      remove(...items) {
        items.forEach(item => classes.delete(item));
      },
      contains(item) {
        return classes.has(item);
      },
      toggle(item, force) {
        if (force === undefined) {
          if (classes.has(item)) {
            classes.delete(item);
            return false;
          }
          classes.add(item);
          return true;
        }
        if (force) {
          classes.add(item);
        } else {
          classes.delete(item);
        }
        return Boolean(force);
      },
    };
  }

  function createElement({ id = '', tagName = 'DIV', type = '', dataset = {}, attrs = {} } = {}) {
    const listeners = new Map();
    const el = {
      id,
      tagName,
      type,
      dataset: { ...dataset },
      style: {},
      className: '',
      classList: createClassList(),
      textContent: '',
      innerHTML: '',
      checked: false,
      children: [],
      attributes: { ...attrs },
      getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
      },
      setAttribute(name, value) {
        this.attributes[name] = String(value);
      },
      addEventListener(eventName, handler) {
        if (!listeners.has(eventName)) listeners.set(eventName, []);
        listeners.get(eventName).push(handler);
      },
      dispatch(eventName, eventObj = {}) {
        const handlers = listeners.get(eventName) || [];
        for (const handler of handlers) {
          handler.call(el, eventObj);
        }
      },
      contains(other) {
        return other === el || el.children.includes(other);
      },
      focus() {
        documentObj.activeElement = el;
      },
      get offsetWidth() {
        return 100;
      },
    };
    return el;
  }

  const copyButton = createElement({ id: 'copyButton', tagName: 'BUTTON', type: 'button' });
  const copySelectedButton = createElement({ id: 'copySelectedButton', tagName: 'BUTTON', type: 'button' });
  const copyAllWindowsButton = createElement({ id: 'copyAllWindowsButton', tagName: 'BUTTON', type: 'button' });
  const currentCount = createElement({ id: 'currentCount', tagName: 'SPAN' });
  const selectedCount = createElement({ id: 'selectedCount', tagName: 'SPAN' });
  const allWindowsCount = createElement({ id: 'allWindowsCount', tagName: 'SPAN' });
  const statusDiv = createElement({ id: 'status', tagName: 'DIV' });
  const sortSwitch = createElement({ id: 'sortSwitch', tagName: 'INPUT', type: 'checkbox' });
  const urlFormatBtn = createElement({
    tagName: 'BUTTON',
    type: 'button',
    dataset: { format: 'url' },
    attrs: { 'data-i18n': 'formatUrl' },
  });
  const markdownFormatBtn = createElement({
    tagName: 'BUTTON',
    type: 'button',
    dataset: { format: 'markdown' },
    attrs: { 'data-i18n': 'formatMarkdown' },
  });
  const closeUpdate = createElement({ id: 'closeUpdate', tagName: 'BUTTON', type: 'button' });
  const updateNotification = createElement({
    id: 'updateNotification',
    tagName: 'DIV',
    attrs: { 'data-i18n-html': 'updateNotificationHtml' },
  });
  updateNotification.children.push(closeUpdate);
  const titleHeading = createElement({ tagName: 'H2', attrs: { 'data-i18n': 'extensionTitle' } });

  const byId = new Map([
    ['copyButton', copyButton],
    ['copySelectedButton', copySelectedButton],
    ['copyAllWindowsButton', copyAllWindowsButton],
    ['currentCount', currentCount],
    ['selectedCount', selectedCount],
    ['allWindowsCount', allWindowsCount],
    ['status', statusDiv],
    ['sortSwitch', sortSwitch],
    ['updateNotification', updateNotification],
    ['closeUpdate', closeUpdate],
  ]);

  const docListeners = new Map();
  const documentObj = {
    title: 'Copy Tabs',
    documentElement: { lang: 'en' },
    body: createElement({ tagName: 'BODY' }),
    activeElement: null,
    getElementById(id) {
      return byId.get(id) || null;
    },
    querySelectorAll(selector) {
      if (selector === '[data-i18n]') return [titleHeading, urlFormatBtn, markdownFormatBtn];
      if (selector === '[data-i18n-html]') return [updateNotification];
      if (selector === '.format-btn') return [urlFormatBtn, markdownFormatBtn];
      return [];
    },
    addEventListener(eventName, handler) {
      if (!docListeners.has(eventName)) docListeners.set(eventName, []);
      docListeners.get(eventName).push(handler);
    },
    async dispatchAsync(eventName, eventObj = {}) {
      const handlers = docListeners.get(eventName) || [];
      for (const handler of handlers) {
        await handler(eventObj);
      }
    },
    dispatch(eventName, eventObj = {}) {
      const handlers = docListeners.get(eventName) || [];
      for (const handler of handlers) {
        handler(eventObj);
      }
    },
  };
  documentObj.activeElement = documentObj.body;

  const copiedTexts = [];
  const storedState = storageData && typeof storageData === 'object' ? { ...storageData } : {};
  let resolveDeferredGet = null;
  const getResult = () => (storageData === null ? null : { ...storedState });

  const chromeObj = {
    runtime: {
      getManifest: () => ({ version: '1.2.1' }),
    },
    i18n: {
      getUILanguage: () => uiLanguage,
      getMessage: (key, substitutions) => {
        const template = messages[key];
        if (!template) return '';
        if (Array.isArray(substitutions) && substitutions.length > 0) {
          return template.replace(/\$1/g, String(substitutions[0]));
        }
        return template;
      },
    },
    windows: {
      getCurrent: async () => ({ id: currentWindowId }),
    },
    tabs: {
      query: async options => {
        if (tabsQueryError !== null) {
          throw tabsQueryError;
        }
        return options && options.currentWindow ? tabsByQuery.current : tabsByQuery.all;
      },
    },
    storage: {
      local: {
        get: () => {
          if (!deferStorageGet) {
            return Promise.resolve(getResult());
          }
          return new Promise(resolve => {
            resolveDeferredGet = () => resolve(getResult());
          });
        },
        set: async values => {
          Object.assign(storedState, values);
        },
      },
    },
  };

  const context = {
    document: documentObj,
    navigator: {
      clipboard: {
        writeText: async text => {
          copiedTexts.push(text);
        },
      },
    },
    chrome: chromeObj,
    Promise,
    Array,
    Map,
    Set,
    String,
    Error,
    console,
  };

  const source = fs.readFileSync(path.join(ROOT, 'popup.js'), 'utf8');
  vm.runInNewContext(source, context);

  return {
    documentObj,
    elements: {
      copyButton,
      copySelectedButton,
      copyAllWindowsButton,
      currentCount,
      selectedCount,
      allWindowsCount,
      statusDiv,
      sortSwitch,
      urlFormatBtn,
      markdownFormatBtn,
      updateNotification,
      closeUpdate,
    },
    copiedTexts,
    storedState,
    resolveStorageGet: () => resolveDeferredGet && resolveDeferredGet(),
  };
}

test('popup initialization applies i18n, tab counts, saved settings, and notification banner', async () => {
  const harness = createFakePopupHarness({
    uiLanguage: 'ko',
    messages: {
      extensionTitle: 'Copy Tabs KO',
      updateNotificationHtml: '<div>v1.2.1</div>',
      successCopiedMarkdownAllWindows: 'Copied $1 markdown tabs',
    },
    storageData: { shouldSort: false, copyFormat: 'markdown' },
    tabsByQuery: {
      current: [
        { windowId: 2, index: 0, url: 'https://b.test', title: 'B', highlighted: true },
        { windowId: 2, index: 1, url: 'https://a.test', title: 'A', highlighted: false },
      ],
      all: [
        { windowId: 1, index: 0, url: 'https://c.test', title: 'C', highlighted: false },
        { windowId: 2, index: 0, url: 'https://b.test', title: 'B', highlighted: true },
        { windowId: 2, index: 1, url: 'https://a.test', title: 'A', highlighted: false },
      ],
    },
    currentWindowId: 2,
  });

  await harness.documentObj.dispatchAsync('DOMContentLoaded');
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(harness.documentObj.documentElement.lang, 'ko');
  assert.equal(harness.documentObj.title, 'Copy Tabs KO');
  assert.equal(harness.elements.currentCount.textContent, '2');
  assert.equal(harness.elements.selectedCount.textContent, '1');
  assert.equal(harness.elements.allWindowsCount.textContent, '3');
  assert.equal(harness.elements.sortSwitch.checked, false);
  assert.equal(harness.elements.markdownFormatBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(harness.elements.updateNotification.classList.contains('show'), true);
  assert.equal(harness.storedState.lastSeenVersion, '1.2.1');

  // Keyboard close via Escape inside banner restores focus to sortSwitch
  harness.elements.closeUpdate.focus();
  let prevented = false;
  harness.documentObj.dispatch('keydown', {
    key: 'Escape',
    preventDefault() {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.equal(harness.elements.updateNotification.classList.contains('show'), false);
  assert.equal(harness.documentObj.activeElement, harness.elements.sortSwitch);

  // Trigger shortcut '3' (all windows, current window first, unsorted, markdown)
  harness.documentObj.dispatch('keydown', { key: '3', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.copiedTexts[0], '[B](https://b.test)\n[A](https://a.test)\n[C](https://c.test)');
  assert.equal(harness.elements.statusDiv.textContent, 'Copied 3 markdown tabs');
  assert.equal(harness.elements.statusDiv.className, 'success');
});

test('popup startup does not clobber user toggles made before storage.local.get resolves', async () => {
  const harness = createFakePopupHarness({
    storageData: { lastSeenVersion: '1.2.1', shouldSort: true, copyFormat: 'url' },
    tabsByQuery: {
      current: [
        { windowId: 1, index: 0, url: 'https://z.test', title: 'Z', highlighted: true },
        { windowId: 1, index: 1, url: 'https://a.test', title: 'A', highlighted: false },
      ],
      all: [],
    },
    deferStorageGet: true,
  });

  const initPromise = harness.documentObj.dispatchAsync('DOMContentLoaded');

  // User immediately disables sort and selects Markdown before storage loads
  harness.elements.sortSwitch.checked = false;
  harness.elements.sortSwitch.dispatch('change');
  harness.elements.markdownFormatBtn.dispatch('click');

  harness.resolveStorageGet();
  await initPromise;

  assert.equal(harness.elements.sortSwitch.checked, false);
  assert.equal(harness.elements.markdownFormatBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(harness.storedState.shouldSort, false);
  assert.equal(harness.storedState.copyFormat, 'markdown');
});

test('popup waits for saved settings before immediate copy and ignores IME composition keys', async () => {
  const harness = createFakePopupHarness({
    messages: { emptyTabs: 'Empty!' },
    storageData: { lastSeenVersion: '1.2.1', shouldSort: false, copyFormat: 'markdown' },
    tabsByQuery: {
      current: [
        { windowId: 1, index: 0, url: 'https://z.test', title: 'Z', highlighted: false },
        { windowId: 1, index: 1, url: 'https://a.test', title: 'A', highlighted: false },
      ],
      all: [],
    },
    deferStorageGet: true,
  });

  const initPromise = harness.documentObj.dispatchAsync('DOMContentLoaded');

  // IME composing keydown (standard & legacy keyCode 229) and key-repeat must be ignored
  harness.documentObj.dispatch('keydown', { key: '1', isComposing: true, preventDefault() {} });
  harness.documentObj.dispatch('keydown', { key: '1', keyCode: 229, preventDefault() {} });
  harness.documentObj.dispatch('keydown', { key: '1', repeat: true, preventDefault() {} });
  assert.equal(harness.copiedTexts.length, 0);

  // Trigger copy before storage resolves -> waits for saved settings
  harness.elements.copyButton.dispatch('click');
  harness.resolveStorageGet();
  await initPromise;
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(harness.copiedTexts[0], '[Z](https://z.test)\n[A](https://a.test)');

  // Selecting none shows emptyTabs error
  harness.elements.copySelectedButton.dispatch('click');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.elements.statusDiv.textContent, 'Empty!');
  assert.equal(harness.elements.statusDiv.className, 'error');
});

test('popup handles nullish storage.local.get result without throwing', async () => {
  const harness = createFakePopupHarness({
    storageData: null,
  });

  await harness.documentObj.dispatchAsync('DOMContentLoaded');
  assert.equal(harness.elements.sortSwitch.checked, true);
  assert.equal(harness.elements.urlFormatBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(harness.elements.updateNotification.classList.contains('show'), true);
  assert.equal(harness.storedState.lastSeenVersion, '1.2.1');
});

test('popup.html includes dark-mode color-scheme, reduced-motion, forced-colors, and shortcut aria attributes', () => {
  const html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
  assert.match(html, /color-scheme:\s*light dark;/);
  assert.match(html, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(html, /\.action-btn:active\s*\{\s*transform:\s*none;/);
  assert.match(html, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(html, /forced-colors:\s*active[\s\S]*\.action-btn\s*\{\s*border-color:\s*ButtonText;/);
  assert.match(html, /forced-colors:\s*active[\s\S]*\.tab-count\s*\{\s*border:\s*1px solid currentColor;/);
  assert.match(html, /forced-colors:\s*active[\s\S]*\.format-btn\.active\s*\{[\s\S]*background-color:\s*Highlight;/);
  assert.match(html, /forced-colors:\s*active[\s\S]*input:checked\s*\+\s*\.slider:before\s*\{[\s\S]*border-color:\s*HighlightText;/);
  assert.match(html, /button\s*\{\s*font-family:\s*inherit;/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /id="copyButton"[^>]*aria-keyshortcuts="1"/);
  assert.match(html, /id="copySelectedButton"[^>]*aria-keyshortcuts="2"/);
  assert.match(html, /id="copyAllWindowsButton"[^>]*aria-keyshortcuts="3"/);
});

test('helper functions guard against non-finite indices, invalid entries, and Markdown backslashes', () => {
  const sorted = sortTabsByWindowAndIndex(
    [
      { windowId: Number.NaN, index: 1, url: 'https://nan-win.test' },
      { windowId: 2, index: Number.NaN, url: 'https://curr-nan-idx.test' },
      { windowId: 2, index: 1, url: 'https://curr-1.test' },
    ],
    2,
  );
  assert.deepEqual(
    sorted.map(t => t.url),
    ['https://curr-nan-idx.test', 'https://curr-1.test', 'https://nan-win.test'],
  );

  assert.deepEqual(
    sortEntriesAlphabetically([null, { url: '   ' }, { url: 'https://b.test' }, { url: 'https://a.test' }]),
    [{ url: 'https://a.test' }, { url: 'https://b.test' }],
  );

  assert.equal(
    formatTabsOutput(
      [
        null,
        { url: '   ', title: 'Blank URL' },
        { url: ' https://valid.test/path\\ ', title: 'Valid' },
      ],
      'markdown',
    ),
    '[Valid](https://valid.test/path%5C)',
  );
  assert.equal(
    formatTabsOutput([null, { url: '   ' }, { title: 'No URL' }, { url: ' https://valid.test ' }], 'url'),
    'https://valid.test',
  );
});

test('popup formats string rejections via errorPrefix', async () => {
  const harness = createFakePopupHarness({
    messages: { errorPrefix: 'Error: $1' },
    storageData: { lastSeenVersion: '1.2.1' },
    tabsQueryError: 'tab query denied',
  });

  await harness.documentObj.dispatchAsync('DOMContentLoaded');
  harness.elements.copyButton.dispatch('click');
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(harness.elements.statusDiv.textContent, 'Error: tab query denied');
  assert.equal(harness.elements.statusDiv.className, 'error');
});

test('popup normalizes uiLanguage, distinguishes mouse vs keyboard banner close, and handles shortcuts 1 and 2 safely', async () => {
  const harness = createFakePopupHarness({
    uiLanguage: 'en_US',
    messages: {
      successCopied: 'Copied $1 URLs',
    },
    storageData: { shouldSort: true, copyFormat: 'url' },
    tabsByQuery: {
      current: [
        { windowId: 1, index: 0, url: 'https://z.test', title: 'Z', highlighted: false },
        { windowId: 1, index: 1, url: 'https://a.test', title: 'A', highlighted: true },
      ],
      all: [
        { windowId: 1, index: 0, url: 'https://z.test', title: 'Z', highlighted: false },
        { windowId: 1, index: 1, url: 'https://a.test', title: 'A', highlighted: true },
      ],
    },
  });

  await harness.documentObj.dispatchAsync('DOMContentLoaded');
  assert.equal(harness.documentObj.documentElement.lang, 'en-US');

  // Mouse click (detail >= 1) closes notification banner without forcing focus onto sortSwitch
  harness.elements.closeUpdate.focus();
  harness.elements.closeUpdate.dispatch('click', { detail: 1 });
  assert.equal(harness.elements.updateNotification.classList.contains('show'), false);
  assert.equal(harness.documentObj.activeElement, harness.elements.closeUpdate);

  // Modified keys and text-input targets must not trigger copy shortcuts
  harness.documentObj.dispatch('keydown', { key: '1', ctrlKey: true, preventDefault() {} });
  harness.documentObj.dispatch('keydown', { key: '2', metaKey: true, preventDefault() {} });
  harness.documentObj.dispatch('keydown', { key: '1', altKey: true, preventDefault() {} });
  harness.documentObj.dispatch('keydown', {
    key: '1',
    target: { tagName: 'INPUT', type: 'text' },
    preventDefault() {},
  });
  harness.documentObj.dispatch('keydown', {
    key: '1',
    target: { tagName: 'DIV', isContentEditable: true },
    preventDefault() {},
  });
  assert.equal(harness.copiedTexts.length, 0);

  // Shortcut '1' copies sorted current window tabs
  harness.documentObj.dispatch('keydown', { key: '1', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.copiedTexts[0], 'https://a.test\nhttps://z.test');
  assert.equal(harness.elements.statusDiv.textContent, 'Copied 2 URLs');

  // Shortcut '2' copies only highlighted tabs in current window
  harness.documentObj.dispatch('keydown', { key: '2', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.copiedTexts[1], 'https://a.test');
  assert.equal(harness.elements.statusDiv.textContent, 'Copied 1 URLs');
});
