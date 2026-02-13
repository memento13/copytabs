document.addEventListener('DOMContentLoaded', async function () {
  // i18n: 일반 텍스트 번역 적용
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const msg = chrome.i18n.getMessage(el.getAttribute('data-i18n'));
    if (msg) el.textContent = msg;
  });

  // i18n: HTML 블록 번역 적용 (업데이트 알림처럼 언어별 마크업이 다른 경우)
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const msg = chrome.i18n.getMessage(el.getAttribute('data-i18n-html'));
    if (msg) el.innerHTML = msg;
  });

  const copyButton = document.getElementById('copyButton');
  const statusDiv = document.getElementById('status');
  const copySelectedButton = document.getElementById('copySelectedButton');
  const copyAllWindowsButton = document.getElementById('copyAllWindowsButton');
  const sortSwitch = document.getElementById('sortSwitch');
  const updateNotification = document.getElementById('updateNotification');
  const closeUpdate = document.getElementById('closeUpdate');

  // 현재 버전 확인
  const currentVersion = chrome.runtime.getManifest().version;

  // 업데이트 알림 표시 여부 확인
  const { lastSeenVersion } = await chrome.storage.local.get('lastSeenVersion');

  if (!lastSeenVersion || lastSeenVersion !== currentVersion) {
    // 새 버전이거나 처음 설치한 경우 알림 표시
    updateNotification.classList.add('show');

    // 알림을 표시했으므로 현재 버전을 저장 (자동으로 한 번만 표시)
    await chrome.storage.local.set({ lastSeenVersion: currentVersion });
  }

  // 업데이트 알림 닫기 버튼
  if (closeUpdate && updateNotification) {
    closeUpdate.addEventListener('click', function () {
      updateNotification.classList.remove('show');
    });
  }

  // 저장된 정렬 설정을 로드
  const { shouldSort = true } = await chrome.storage.local.get('shouldSort');
  sortSwitch.checked = shouldSort;

  // 정렬 스위치 상태 변경 시 설정 저장
  sortSwitch.addEventListener('change', function () {
    chrome.storage.local.set({ shouldSort: this.checked });
  });

  copyButton.addEventListener('click', async function () {
    try {
      // 현재 창의 모든 탭을 가져옵니다
      const tabs = await chrome.tabs.query({ currentWindow: true });
      // index 순서대로 정렬
      tabs.sort((a, b) => a.index - b.index);

      // URL 배열을 만들고, 정렬 스위치가 켜져있을 경우에만 알파벳 정렬합니다
      let uniqueUrls = [...new Set(tabs.map(tab => tab.url))];
      if (sortSwitch.checked) {
        uniqueUrls = uniqueUrls.sort();
      }

      // URL들을 줄바꿈으로 구분하여 문자열로 만듭니다
      const urls = uniqueUrls.join('\n');

      // 클립보드에 복사
      await navigator.clipboard.writeText(urls);

      // 성공 메시지 표시 (중복 제거된 탭 수 표시)
      statusDiv.textContent = chrome.i18n.getMessage('successCopied', [String(uniqueUrls.length)]);
      statusDiv.className = 'success';
      statusDiv.style.display = 'block';
    } catch (error) {
      // 에러 메시지 표시
      statusDiv.textContent = chrome.i18n.getMessage('errorPrefix', [error.message]);
      statusDiv.className = 'error';
      statusDiv.style.display = 'block';
    }
  });

  copySelectedButton.addEventListener('click', async function () {
    try {
      // 현재 창의 모든 탭을 가져옵니다
      const tabs = await chrome.tabs.query({ currentWindow: true });
      // index 순서대로 정렬
      tabs.sort((a, b) => a.index - b.index);
      const selectedTabs = tabs.filter(t => t.highlighted);

      // URL 배열을 만들고, 정렬 스위치가 켜져있을 경우에만 알파벳 정렬합니다
      let uniqueUrls = [...new Set(selectedTabs.map(t => t.url))];
      if (sortSwitch.checked) {
        uniqueUrls = uniqueUrls.sort();
      }

      const urls = uniqueUrls.join('\n');
      await navigator.clipboard.writeText(urls);
      statusDiv.textContent = chrome.i18n.getMessage('successCopied', [String(uniqueUrls.length)]);
      statusDiv.className = 'success';
      statusDiv.style.display = 'block';
    } catch (error) {
      statusDiv.textContent = chrome.i18n.getMessage('errorPrefix', [error.message]);
      statusDiv.className = 'error';
      statusDiv.style.display = 'block';
    }
  });

  copyAllWindowsButton.addEventListener('click', async function () {
    try {
      // 모든 창의 모든 탭을 가져옵니다
      const tabs = await chrome.tabs.query({});
      // index 순서대로 정렬
      tabs.sort((a, b) => a.index - b.index);

      // URL 배열을 만들고, 정렬 스위치가 켜져있을 경우에만 알파벳 정렬합니다
      let uniqueUrls = [...new Set(tabs.map(tab => tab.url))];
      if (sortSwitch.checked) {
        uniqueUrls = uniqueUrls.sort();
      }

      const urls = uniqueUrls.join('\n');
      await navigator.clipboard.writeText(urls);
      statusDiv.textContent = chrome.i18n.getMessage('successCopiedAllWindows', [String(uniqueUrls.length)]);
      statusDiv.className = 'success';
      statusDiv.style.display = 'block';
    } catch (error) {
      statusDiv.textContent = chrome.i18n.getMessage('errorPrefix', [error.message]);
      statusDiv.className = 'error';
      statusDiv.style.display = 'block';
    }
  });
});
