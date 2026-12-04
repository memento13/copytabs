/**
 * Extract the best available non-empty URL from a Chrome tab object.
 * Falls back to pendingUrl when a tab is still loading.
 */
function getTabUrl(tab) {
  if (!tab) return '';
  if (typeof tab.url === 'string' && tab.url.trim()) {
    return tab.url.trim();
  }
  if (typeof tab.pendingUrl === 'string' && tab.pendingUrl.trim()) {
    return tab.pendingUrl.trim();
  }
  return '';
}

/**
 * Sort tabs by window (current window first, then ascending windowId)
 * and by tab index within each window without mutating the input array.
 */
function sortTabsByWindowAndIndex(tabs, currentWindowId) {
  if (!Array.isArray(tabs)) return [];
  const hasCurrentWindowId = Number.isFinite(currentWindowId);
  return [...tabs].sort((a, b) => {
    const aWin = a && Number.isFinite(a.windowId) ? a.windowId : Number.MAX_SAFE_INTEGER;
    const bWin = b && Number.isFinite(b.windowId) ? b.windowId : Number.MAX_SAFE_INTEGER;

    if (hasCurrentWindowId && aWin !== bWin) {
      if (aWin === currentWindowId) return -1;
      if (bWin === currentWindowId) return 1;
    }

    if (aWin !== bWin) {
      return aWin - bWin;
    }

    const aIdx = a && Number.isFinite(a.index) ? a.index : 0;
    const bIdx = b && Number.isFinite(b.index) ? b.index : 0;
    return aIdx - bIdx;
  });
}

/**
 * Deduplicate tabs by URL while preserving encounter order.
 * If an earlier tab lacks a title and a later duplicate provides one, keep the title.
 */
function deduplicateTabs(tabs) {
  if (!Array.isArray(tabs)) return [];
  const byUrl = new Map();

  for (const tab of tabs) {
    const url = getTabUrl(tab);
    if (!url) continue;

    const title = tab && typeof tab.title === 'string' ? tab.title.replace(/[\r\n]+/g, ' ').trim() : '';
    const existing = byUrl.get(url);

    if (!existing) {
      byUrl.set(url, { url, title });
    } else if (!existing.title && title) {
      existing.title = title;
    }
  }

  return Array.from(byUrl.values());
}

/**
 * Sort deduplicated tab entries alphabetically by URL (case-insensitive with deterministic tie-break).
 */
function sortEntriesAlphabetically(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter(entry => entry && typeof entry.url === 'string' && entry.url.trim())
    .sort((a, b) => {
      const aLower = a.url.toLowerCase();
      const bLower = b.url.toLowerCase();
      if (aLower !== bLower) {
        return aLower < bLower ? -1 : 1;
      }
      if (a.url !== b.url) {
        return a.url < b.url ? -1 : 1;
      }
      return 0;
    });
}

/**
 * Format deduplicated tab entries as newline-separated plain URLs or Markdown links.
 */
function formatTabsOutput(entries, format) {
  if (!Array.isArray(entries)) return '';
  const validEntries = entries.filter(entry => entry && typeof entry.url === 'string' && entry.url.trim());
  if (format === 'markdown') {
    return validEntries
      .map(entry => {
        const normalizedUrl = entry.url.trim();
        const normalizedTitle = typeof entry.title === 'string' ? entry.title.replace(/[\r\n]+/g, ' ').trim() : '';
        const rawTitle = normalizedTitle || normalizedUrl;
        const safeTitle = rawTitle
          .replace(/\\/g, '\\\\')
          .replace(/\[/g, '\\[')
          .replace(/\]/g, '\\]');
        const safeUrl = normalizedUrl
          .replace(/\\/g, '%5C')
          .replace(/\t/g, '%09')
          .replace(/\r/g, '%0D')
          .replace(/\n/g, '%0A')
          .replace(/ /g, '%20')
          .replace(/\(/g, '%28')
          .replace(/\)/g, '%29');
        return `[${safeTitle}](${safeUrl})`;
      })
      .join('\n');
  }

  return validEntries.map(entry => entry.url.trim()).join('\n');
}

/**
 * Write text to clipboard with an execCommand fallback when navigator.clipboard fails.
 */
async function copyTextToClipboard(text, navigatorObj, documentObj) {
  if (navigatorObj && navigatorObj.clipboard && typeof navigatorObj.clipboard.writeText === 'function') {
    try {
      await navigatorObj.clipboard.writeText(text);
      return;
    } catch (clipboardError) {
      if (!documentObj || typeof documentObj.execCommand !== 'function') {
        throw clipboardError;
      }
    }
  }

  if (documentObj && typeof documentObj.createElement === 'function' && documentObj.body) {
    const previousFocus = documentObj.activeElement;
    const textarea = documentObj.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    documentObj.body.appendChild(textarea);
    if (typeof textarea.focus === 'function') {
      textarea.focus({ preventScroll: true });
    }
    textarea.select();

    let copied = false;
    try {
      copied = documentObj.execCommand('copy');
    } finally {
      textarea.remove();
      if (previousFocus && previousFocus !== documentObj.body && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }

    if (copied) {
      return;
    }
  }

  throw new Error('Clipboard write failed');
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', async function () {
    function getMessage(key, substitutions, fallback = '') {
      try {
        if (typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getMessage === 'function') {
          const msg = chrome.i18n.getMessage(key, substitutions);
          if (msg) return msg;
        }
      } catch (_) {
        // Ignore i18n lookup failures and return fallback
      }
      return fallback;
    }

    // UI 언어에 맞춰 문서 lang 및 title 설정
    try {
      if (typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getUILanguage === 'function') {
        const uiLang = chrome.i18n.getUILanguage();
        if (uiLang) {
          document.documentElement.lang = uiLang.replace(/_/g, '-');
        }
      }
    } catch (_) {
      // Ignore UI language lookup errors
    }

    const localizedTitle = getMessage('extensionTitle');
    if (localizedTitle) {
      document.title = localizedTitle;
    }

    // i18n: 일반 텍스트 번역 적용
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const msg = getMessage(el.getAttribute('data-i18n'));
      if (msg) el.textContent = msg;
    });

    // i18n: HTML 블록 번역 적용 (업데이트 알림처럼 언어별 마크업이 다른 경우)
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const msg = getMessage(el.getAttribute('data-i18n-html'));
      if (msg) el.innerHTML = msg;
    });

    const copyButton = document.getElementById('copyButton');
    const copySelectedButton = document.getElementById('copySelectedButton');
    const copyAllWindowsButton = document.getElementById('copyAllWindowsButton');
    const currentCountEl = document.getElementById('currentCount');
    const selectedCountEl = document.getElementById('selectedCount');
    const allWindowsCountEl = document.getElementById('allWindowsCount');
    const statusDiv = document.getElementById('status');
    const sortSwitch = document.getElementById('sortSwitch');
    const formatButtons = Array.from(document.querySelectorAll('.format-btn'));
    const updateNotification = document.getElementById('updateNotification');
    const closeUpdate = document.getElementById('closeUpdate');

    let copyFormat = 'url';
    let hasUserChangedSort = false;
    let hasUserChangedFormat = false;
    let isCopying = false;
    let settingsReadyPromise = Promise.resolve();

    function saveSetting(payload) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          Promise.resolve(chrome.storage.local.set(payload)).catch(() => {});
        }
      } catch (_) {
        // Ignore storage write errors
      }
    }

    function showStatus(message, type) {
      statusDiv.textContent = message;
      statusDiv.className = type;
      statusDiv.style.display = 'block';
      statusDiv.classList.remove('status-flash');
      void statusDiv.offsetWidth;
      statusDiv.classList.add('status-flash');
    }

    function updateFormatButtons(selectedFormat) {
      copyFormat = selectedFormat === 'markdown' ? 'markdown' : 'url';
      formatButtons.forEach(btn => {
        const isActive = btn.dataset.format === copyFormat;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
    }

    function closeNotificationBanner({ restoreFocus = false } = {}) {
      if (!updateNotification || !updateNotification.classList.contains('show')) {
        return;
      }
      const focusInsideBanner = typeof updateNotification.contains === 'function' &&
        updateNotification.contains(document.activeElement);
      updateNotification.classList.remove('show');
      if (restoreFocus && focusInsideBanner) {
        if (sortSwitch && typeof sortSwitch.focus === 'function') {
          sortSwitch.focus();
        } else if (copyButton && typeof copyButton.focus === 'function') {
          copyButton.focus();
        }
      }
    }

    async function getCurrentWindowId() {
      try {
        if (chrome.windows && typeof chrome.windows.getCurrent === 'function') {
          const win = await chrome.windows.getCurrent();
          if (win && typeof win.id === 'number') {
            return win.id;
          }
        }
      } catch (_) {
        // Ignore window lookup errors
      }
      return undefined;
    }

    async function refreshTabCounts() {
      try {
        const [currentWindowTabs, allTabs] = await Promise.all([
          chrome.tabs.query({ currentWindow: true }),
          chrome.tabs.query({}),
        ]);

        const currentCount = deduplicateTabs(currentWindowTabs).length;
        const selectedCount = deduplicateTabs(
          Array.isArray(currentWindowTabs) ? currentWindowTabs.filter(t => t && t.highlighted) : [],
        ).length;
        const allWindowsCount = deduplicateTabs(allTabs).length;

        if (currentCountEl) currentCountEl.textContent = String(currentCount);
        if (selectedCountEl) selectedCountEl.textContent = String(selectedCount);
        if (allWindowsCountEl) allWindowsCountEl.textContent = String(allWindowsCount);
      } catch (_) {
        // Leave count badges empty if tab query fails
      }
    }

    async function copyTabs({ allWindows = false, selectedOnly = false } = {}) {
      if (isCopying) return;
      isCopying = true;
      try {
        await settingsReadyPromise;
        const queryOptions = allWindows ? {} : { currentWindow: true };
        const [tabs, currentWindowId] = await Promise.all([
          chrome.tabs.query(queryOptions),
          allWindows ? getCurrentWindowId() : Promise.resolve(undefined),
        ]);

        const orderedTabs = sortTabsByWindowAndIndex(tabs, currentWindowId);
        const filteredTabs = selectedOnly ? orderedTabs.filter(t => t && t.highlighted) : orderedTabs;
        let entries = deduplicateTabs(filteredTabs);

        if (entries.length === 0) {
          showStatus(getMessage('emptyTabs', undefined, 'No copyable tab URLs found.'), 'error');
          return;
        }

        if (sortSwitch.checked) {
          entries = sortEntriesAlphabetically(entries);
        }

        const output = formatTabsOutput(entries, copyFormat);
        await copyTextToClipboard(output, navigator, document);

        const messageKey = copyFormat === 'markdown'
          ? (allWindows ? 'successCopiedMarkdownAllWindows' : 'successCopiedMarkdown')
          : (allWindows ? 'successCopiedAllWindows' : 'successCopied');
        const fallbackMsg = `Successfully copied ${entries.length} unique tabs to clipboard!`;

        showStatus(getMessage(messageKey, [String(entries.length)], fallbackMsg), 'success');
      } catch (error) {
        const errorDetail = typeof error === 'string' && error.trim()
          ? error.trim()
          : (error && typeof error.message === 'string' && error.message ? error.message : 'Unknown error');
        showStatus(getMessage('errorPrefix', [errorDetail], `Error: ${errorDetail}`), 'error');
      } finally {
        isCopying = false;
      }
    }

    // 이벤트 리스너는 스토리지 초기화 이전에 즉시 등록
    if (closeUpdate) {
      closeUpdate.addEventListener('click', event => {
        closeNotificationBanner({ restoreFocus: !event || event.detail === 0 });
      });
    }

    sortSwitch.addEventListener('change', function () {
      hasUserChangedSort = true;
      saveSetting({ shouldSort: this.checked });
    });

    formatButtons.forEach(btn => {
      btn.addEventListener('click', function () {
        hasUserChangedFormat = true;
        updateFormatButtons(this.dataset.format);
        saveSetting({ copyFormat });
      });
    });

    copyButton.addEventListener('click', () => copyTabs());
    copySelectedButton.addEventListener('click', () => copyTabs({ selectedOnly: true }));
    copyAllWindowsButton.addEventListener('click', () => copyTabs({ allWindows: true }));

    document.addEventListener('keydown', function (event) {
      if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.key === 'Escape' && updateNotification && updateNotification.classList.contains('show')) {
        event.preventDefault();
        closeNotificationBanner({ restoreFocus: true });
        return;
      }

      if (event.repeat) {
        return;
      }

      const target = event.target;
      const tagName = target && target.tagName ? target.tagName.toLowerCase() : '';
      const inputType = target && typeof target.type === 'string' ? target.type.toLowerCase() : '';
      const isTextInput = tagName === 'textarea' ||
        tagName === 'select' ||
        (tagName === 'input' && !['checkbox', 'radio', 'button'].includes(inputType)) ||
        (target && target.isContentEditable);
      if (isTextInput) {
        return;
      }

      if (event.key === '1') {
        event.preventDefault();
        copyTabs();
      } else if (event.key === '2') {
        event.preventDefault();
        copyTabs({ selectedOnly: true });
      } else if (event.key === '3') {
        event.preventDefault();
        copyTabs({ allWindows: true });
      }
    });

    // 저장된 설정 및 업데이트 알림 상태 로드 (단일 스토리지 조회 + 예외 방어)
    sortSwitch.checked = true;
    updateFormatButtons('url');
    refreshTabCounts();

    settingsReadyPromise = (async () => {
      try {
        const currentVersion = chrome.runtime.getManifest().version;
        const stored = (await chrome.storage.local.get(['lastSeenVersion', 'shouldSort', 'copyFormat'])) || {};
        const { lastSeenVersion, shouldSort = true, copyFormat: savedFormat = 'url' } = stored;

        if (!hasUserChangedSort) {
          sortSwitch.checked = typeof shouldSort === 'boolean' ? shouldSort : true;
        }
        if (!hasUserChangedFormat) {
          updateFormatButtons(savedFormat);
        }

        if (!lastSeenVersion || lastSeenVersion !== currentVersion) {
          if (updateNotification) {
            updateNotification.classList.add('show');
          }
          await chrome.storage.local.set({ lastSeenVersion: currentVersion });
        }
      } catch (_) {
        // Fall back to default settings if storage/manifest access fails
      }
    })();
    await settingsReadyPromise;
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    getTabUrl,
    sortTabsByWindowAndIndex,
    deduplicateTabs,
    sortEntriesAlphabetically,
    formatTabsOutput,
    copyTextToClipboard,
  };
}
