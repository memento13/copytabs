# Copy Tabs

[English Documentation](README.md)

브라우저 탭의 URL을 간편하게 복사할 수 있는 Chrome 확장 프로그램입니다.

## 기능

- 현재 창의 모든 탭 복사
- 현재 창에서 선택한 탭만 복사
- 모든 Chrome 창의 탭 복사
- 각 복사 버튼에 실시간 고유 탭 개수 배지 표시
- 복사 형식 선택 (`URL` 또는 `Markdown` 링크)
- URL 알파벳순 정렬 옵션
- 중복 URL 자동 제거
- 팝업 내 키보드 단축키 지원 (`1`, `2`, `3`, `Esc`)
- 브라우저 설정 기반 다크 모드 지원
- 다국어 지원

## 설치 방법

### 개발자 모드로 설치
1. 이 저장소를 클론하거나 소스 코드를 다운로드합니다.
2. Chrome에서 `chrome://extensions/`를 엽니다.
3. 오른쪽 상단의 **개발자 모드**를 활성화합니다.
4. **압축해제된 확장 프로그램을 로드합니다**를 클릭하고 확장 프로그램 디렉터리를 선택합니다.

## 빌드 및 패키징

Chrome Web Store 업로드는 `dist` 기반 패키징을 사용합니다.

### 업데이트 알림 다국어 관리 방식

- 업데이트 알림 HTML 원본 파일:
  - `patchnotes/update-notification/en.html`
  - `patchnotes/update-notification/ko.html`
  - `patchnotes/update-notification/es.html`
  - `patchnotes/update-notification/de.html`
  - `patchnotes/update-notification/hy.html`
  - `patchnotes/update-notification/ro.html`
  - `patchnotes/update-notification/hi.html`
  - `patchnotes/update-notification/ja.html`
  - `patchnotes/update-notification/fi.html`
- HTML 원본을 `_locales/*/messages.json`으로 동기화:
```bash
python3 ./scripts/sync_update_notification_html.py
```

### 빌드 절차

1. 배포 파일 생성 (동기화 자동 실행 포함):
```bash
./scripts/build-dist.sh
```
2. `dist` 기준 업로드 ZIP 생성:
```bash
./scripts/package-webstore.sh
```
3. 생성된 ZIP(`release/`)을 웹스토어에 업로드합니다.

참고:
- 업로드 ZIP은 `dist` 내부 파일을 루트로 압축하므로 `manifest.json`이 ZIP 최상위에 위치합니다.
- 빌드 스크립트 및 개발용 파일은 업로드 패키지에 포함되지 않습니다.

## 사용 방법

### Chrome Web Store
[Chrome Web Store에서 설치](https://chromewebstore.google.com/detail/hgjinpdejcihlmiibklehdammbfchaek?utm_source=item-share-cb)

### 직접 사용
1. Chrome 툴바에서 확장 프로그램 아이콘을 클릭합니다.
2. 필요에 따라 `URL을 알파벳순으로 정렬` 또는 `복사 형식`(`URL` / `Markdown`)을 선택합니다.
3. 아래 옵션 중 하나를 클릭하거나 단축키(`1`, `2`, `3`)를 누릅니다.
   - `현재 탭 복사` (`1`): 현재 창의 모든 탭을 복사합니다.
   - `선택한 탭 복사` (`2`): 현재 창에서 선택한 탭만 복사합니다.
   - `모든 창 탭 복사` (`3`): 모든 Chrome 창의 탭을 복사합니다.
4. 선택한 형식에 맞춰 탭 목록이 클립보드에 복사됩니다.

## 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다.
자세한 내용은 [LICENSE](LICENSE)를 참고하세요.

## 기여

기여를 환영합니다. 이슈 등록 또는 Pull Request를 자유롭게 남겨주세요.
