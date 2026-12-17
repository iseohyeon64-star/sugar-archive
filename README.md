# SUGAR ARCHIVE SYSTEM

칩 22종을 장치에 꽂으면 별사탕 홀로그램과 표본 기록이 나타나는 웹 페이지입니다.
설치나 빌드가 필요 없고, `index.html`을 더블클릭하면 바로 열립니다.

## GitHub Pages로 공개하기

1. GitHub에서 새 저장소를 만듭니다. 무료 계정은 Public이어야 합니다.
2. **Add file > Upload files**를 누르고, 이 폴더 **안의 파일과 폴더를 전부** 끌어다 놓은 뒤 **Commit changes**를 누릅니다.
   `index.html`이 저장소 맨 위에 있어야 합니다.
3. **Settings > Pages**에서 Source는 `Deploy from a branch`, Branch는 `main`과 `/ (root)`로 고르고 **Save**를 누릅니다.
4. 1~2분 뒤 `https://아이디.github.io/저장소이름/`에서 열립니다.

## 고치기

| 바꿀 것 | 파일 |
|---|---|
| 글, 수치, 등급, 파형 | `data.js` |
| 외계어 시간, 번역 속도, 매번 번역할지 처음만 할지, 에너지 신호 속도, 떠다니는 폭, 치직 간격과 세기 | `app.js` 맨 위 `SET` |
| 위치, 글자 크기, 색 | `style.css` |
| 원물 이미지 | `assets/raw/번호.webp` (정사각형, 투명 배경) |
| 별사탕 이미지 | `assets/candy/번호.webp`, 떨어진 조각은 `번호-bits.webp` |

## 조작

- 표지: 아무 데나 클릭하거나 아무 키나 누르면 시작 (전체 화면 전환은 `app.js`의 `fullscreenOnStart`)

- 칩을 장치로 끌어다 놓기, 또는 칩 클릭
- 빼기: ⏏ 버튼, 꽂힌 칩 클릭, 꽂힌 칩을 밖으로 끌기, Esc
- 하단 랙: 좌우로 끌기, 휠, 화살표 버튼, 아래 눈금, 키보드 좌우 화살표

## 폰트

- Alien Script Regular: 자체 제작
- Pretendard (필요한 글자만 추림): SIL Open Font License 1.1, https://github.com/orioncactus/pretendard
